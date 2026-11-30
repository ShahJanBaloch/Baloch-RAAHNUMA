// src/services/adminService.js
const { pool } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { mapApplication, splitList } = require('../utils/mappers');
const opportunityService = require('./opportunityService');
const { profileCompleteness } = require('./studentService');

const CATEGORIES = ['Scholarship', 'Internship', 'Fellowship', 'Training', 'Job', 'Competition'];
const APPLICATION_STATUSES = ['Draft', 'Submitted', 'Under Review', 'Shortlisted', 'Accepted', 'Rejected', 'Withdrawn'];

function lastSixMonths() {
  const formatter = new Intl.DateTimeFormat('en', { month: 'short' });
  const months = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - offset);
    months.push({
      key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
      label: formatter.format(date),
    });
  }
  return months;
}

async function getDashboard() {
  const [[totals]] = await pool.query(
    `SELECT
       (SELECT COUNT(*) FROM users) AS totalUsers,
       (SELECT COUNT(*) FROM users WHERE role = 'student') AS totalStudents,
       (SELECT COUNT(*) FROM opportunities) AS totalOpportunities,
       (SELECT COUNT(*) FROM opportunities WHERE status = 'published') AS publishedOpportunities,
       (SELECT COUNT(*) FROM opportunities WHERE status = 'published' AND source_verified = 0) AS pendingVerification,
       (SELECT COUNT(*) FROM applications) AS applicationsSubmitted,
       (SELECT COUNT(*) FROM opportunity_sources WHERE verified = 1) AS activeSources,
       (SELECT COUNT(*) FROM opportunity_sources WHERE verified = 0) AS unverifiedSources,
       (SELECT COUNT(*) FROM opportunities WHERE featured = 1 AND status = 'published') AS featuredOpportunities,
       (SELECT COUNT(*) FROM opportunity_views) AS totalViews,
       (SELECT COUNT(*) FROM saved_opportunities) AS totalSaves,
       (SELECT COUNT(*) FROM student_opportunity_progress) AS tracked,
       (SELECT COUNT(*) FROM student_opportunity_progress
          WHERE status IN ('APPLIED_EXTERNALLY', 'UNDER_OFFICIAL_REVIEW', 'SHORTLISTED', 'SELECTED', 'WAITING_LIST', 'NOT_SELECTED')) AS reportedApplications,
       (SELECT COUNT(*) FROM opportunities
          WHERE status = 'published' AND deadline IS NOT NULL AND deadline < CURDATE()) AS expiredListings`,
  );

  const [statusRows] = await pool.query('SELECT status, COUNT(*) AS count FROM applications GROUP BY status');
  const statusBreakdown = APPLICATION_STATUSES.reduce((acc, status) => {
    acc[status] = 0;
    return acc;
  }, {});
  statusRows.forEach(row => {
    statusBreakdown[row.status] = Number(row.count);
  });

  const [categoryRows] = await pool.query(
    "SELECT category, COUNT(*) AS count FROM opportunities WHERE status = 'published' GROUP BY category",
  );
  const categoryCounts = new Map(categoryRows.map(row => [row.category, Number(row.count)]));
  const categoryBreakdown = CATEGORIES.map(category => ({
    category,
    count: categoryCounts.get(category) || 0,
  }));

  const [monthRows] = await pool.query(
    "SELECT DATE_FORMAT(applied_at, '%Y-%m') AS month, COUNT(*) AS count FROM applications GROUP BY month",
  );
  const monthCounts = new Map(monthRows.map(row => [row.month, Number(row.count)]));
  const applicationsOverTime = lastSixMonths().map(month => ({
    label: month.label,
    count: monthCounts.get(month.key) || 0,
  }));

  const { items: upcomingDeadlines } = await opportunityService.list(
    { status: 'published', deadline: 'upcoming', sort: 'deadline', limit: 5 },
    { role: 'admin' },
  );

  return {
    totalUsers: Number(totals.totalUsers),
    totalStudents: Number(totals.totalStudents),
    totalOpportunities: Number(totals.totalOpportunities),
    publishedOpportunities: Number(totals.publishedOpportunities),
    pendingVerification: Number(totals.pendingVerification),
    applicationsSubmitted: Number(totals.applicationsSubmitted),
    activeSources: Number(totals.activeSources),
    unverifiedSources: Number(totals.unverifiedSources),
    featuredOpportunities: Number(totals.featuredOpportunities),
    totalViews: Number(totals.totalViews),
    totalSaves: Number(totals.totalSaves),
    trackedProgress: Number(totals.tracked),
    reportedApplications: Number(totals.reportedApplications),
    expiredListings: Number(totals.expiredListings),
    statusBreakdown,
    categoryBreakdown,
    applicationsOverTime,
    upcomingDeadlines,
  };
}

async function getStudents(filters = {}) {
  const where = ["u.role = 'student'"];
  const params = [];

  if (filters.search) {
    where.push('(u.name LIKE ? OR u.email LIKE ? OR p.city LIKE ?)');
    const like = `%${filters.search.replace(/[\\%_]/g, char => `\\${char}`)}%`;
    params.push(like, like, like);
  }
  if (filters.district) {
    where.push('p.district = ?');
    params.push(filters.district);
  }
  if (filters.education) {
    where.push('p.education_level = ?');
    params.push(filters.education);
  }

  const [rows] = await pool.query(
    `SELECT u.id, u.name, u.email, u.role, u.created_at,
            p.city, p.district, p.education_level,
            (SELECT GROUP_CONCAT(s.name ORDER BY s.name SEPARATOR '||')
               FROM student_skills ss JOIN skills s ON s.id = ss.skill_id
               WHERE ss.student_id = u.id) AS skills,
            (SELECT COUNT(*) FROM applications a WHERE a.student_id = u.id) AS applications,
            (SELECT COUNT(*) FROM saved_opportunities so WHERE so.student_id = u.id) AS saved
     FROM users u
     LEFT JOIN student_profiles p ON p.user_id = u.id
     WHERE ${where.join(' AND ')}
     ORDER BY u.name ASC`,
    params,
  );

  return rows.map(row => {
    const student = {
      id: Number(row.id),
      name: row.name,
      email: row.email,
      role: row.role,
      city: row.city || '—',
      education: row.education_level || '—',
      skills: splitList(row.skills),
      applications: Number(row.applications),
      saved: Number(row.saved),
      createdAt: row.created_at,
    };
    student.completeness = profileCompleteness(student);
    return student;
  });
}

async function fetchAdminApplications(where, params) {
  const [rows] = await pool.query(
    `SELECT a.*, u.name AS student_name, u.email AS student_email,
            o.title AS opportunity_title, o.organization AS opportunity_organization,
            o.category AS opportunity_category, o.location AS opportunity_location,
            o.deadline AS opportunity_deadline, o.status AS opportunity_status
     FROM applications a
     JOIN users u ON u.id = a.student_id
     JOIN opportunities o ON o.id = a.opportunity_id
     WHERE ${where}
     ORDER BY a.applied_at DESC, a.id DESC`,
    params,
  );

  const ids = rows.map(row => Number(row.id));
  const checklists = new Map();
  if (ids.length) {
    const [items] = await pool.query(
      'SELECT application_id, document_type, is_submitted FROM application_documents WHERE application_id IN (?)',
      [ids],
    );
    for (const item of items) {
      const id = Number(item.application_id);
      if (!checklists.has(id)) checklists.set(id, {});
      checklists.get(id)[item.document_type] = Boolean(item.is_submitted);
    }
  }

  return rows.map(row => {
    const application = mapApplication(row, checklists.get(Number(row.id)) || {});
    application.student = {
      id: Number(row.student_id),
      name: row.student_name,
      email: row.student_email,
    };
    application.opportunity = {
      id: Number(row.opportunity_id),
      title: row.opportunity_title,
      organization: row.opportunity_organization,
      category: row.opportunity_category,
      location: row.opportunity_location,
      deadline: row.opportunity_deadline,
      status: row.opportunity_status,
    };
    return application;
  });
}

async function getApplications(filters = {}) {
  const where = ['1 = 1'];
  const params = [];

  if (filters.status) {
    where.push('a.status = ?');
    params.push(filters.status);
  }
  if (filters.search) {
    const like = `%${filters.search.replace(/[\\%_]/g, char => `\\${char}`)}%`;
    where.push('(u.name LIKE ? OR u.email LIKE ? OR o.title LIKE ?)');
    params.push(like, like, like);
  }

  return fetchAdminApplications(where.join(' AND '), params);
}

async function updateApplicationStatus(applicationId, status) {
  const [result] = await pool.query('UPDATE applications SET status = ? WHERE id = ?', [status, applicationId]);
  if (!result.affectedRows) throw ApiError.notFound('Application not found.', 'APPLICATION_NOT_FOUND');

  const [application] = await fetchAdminApplications('a.id = ?', [applicationId]);
  return application;
}

// Per-opportunity discovery analytics: views, saves and reported applications.
async function getOpportunityAnalytics({ limit = 50, status } = {}) {
  const where = [];
  const params = [];
  if (status && ['draft', 'published', 'archived'].includes(status)) {
    where.push('o.status = ?');
    params.push(status);
  }
  const size = Math.min(Math.max(Number(limit) || 50, 1), 200);
  const [rows] = await pool.query(
    `SELECT o.id, o.title, o.organization, o.category, o.status, o.deadline, o.verification_status,
            o.last_verified_at,
            (SELECT COUNT(*) FROM opportunity_views v WHERE v.opportunity_id = o.id) AS views,
            (SELECT COUNT(*) FROM saved_opportunities s WHERE s.opportunity_id = o.id) AS saves,
            (SELECT COUNT(*) FROM student_opportunity_progress p
               WHERE p.opportunity_id = o.id
                 AND p.status IN ('APPLIED_EXTERNALLY', 'UNDER_OFFICIAL_REVIEW', 'SHORTLISTED', 'SELECTED', 'WAITING_LIST', 'NOT_SELECTED')) AS applications
       FROM opportunities o
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY views DESC, saves DESC, o.id DESC
      LIMIT ?`,
    [...params, size],
  );
  return rows.map(row => ({
    id: Number(row.id),
    title: row.title,
    organization: row.organization,
    category: row.category,
    status: row.status,
    deadline: row.deadline || null,
    verificationStatus: row.verification_status,
    lastVerifiedAt: row.last_verified_at || null,
    views: Number(row.views),
    saves: Number(row.saves),
    applications: Number(row.applications),
    isExpired: Boolean(row.deadline && String(row.deadline).slice(0, 10) < new Date().toISOString().slice(0, 10)),
  }));
}

module.exports = {
  getDashboard,
  getStudents,
  getApplications,
  updateApplicationStatus,
  getOpportunityAnalytics,
};
