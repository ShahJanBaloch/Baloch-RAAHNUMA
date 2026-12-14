// src/services/studentService.js
const { pool, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { mapProfile, mapApplication } = require('../utils/mappers');
const opportunityService = require('./opportunityService');

const DEFAULT_CHECKLIST = ['Resume', 'Transcript', 'Cover Letter', 'CNIC Copy'];
const EDUCATION_ORDER = ['Matric', 'Intermediate', 'Bachelor', 'Master'];
const APPLICATION_STATUSES = ['Draft', 'Submitted', 'Under Review', 'Shortlisted', 'Accepted', 'Rejected', 'Withdrawn'];

/* ------------------------------------------------------------------ */
/* Profile                                                            */
/* ------------------------------------------------------------------ */

async function ensureProfile(userId) {
  await pool.query('INSERT IGNORE INTO student_profiles (user_id) VALUES (?)', [userId]);
}

async function fetchSkills(userId) {
  const [rows] = await pool.query(
    `SELECT s.name FROM student_skills ss
     JOIN skills s ON s.id = ss.skill_id
     WHERE ss.student_id = ? ORDER BY s.name ASC`,
    [userId],
  );
  return rows.map(row => row.name);
}

async function fetchInterests(userId) {
  const [rows] = await pool.query(
    'SELECT interest FROM student_interests WHERE student_id = ? ORDER BY interest ASC',
    [userId],
  );
  return rows.map(row => row.interest);
}

async function getProfile(userId) {
  await ensureProfile(userId);
  const [rows] = await pool.query(
    `SELECT u.id, u.name, u.email, u.role,
            p.phone, p.city, p.province, p.district, p.education_level, p.field_of_study,
            p.degree_programme, p.semester, p.cgpa, p.cgpa_scale, p.gender, p.has_cnic,
            p.domicile_district, p.domicile_province, p.nationality, p.graduation_status,
            p.institution, p.graduation_year, p.date_of_birth, p.experience_years, p.bio
     FROM users u
     JOIN student_profiles p ON p.user_id = u.id
     WHERE u.id = ? AND u.role = 'student'
     LIMIT 1`,
    [userId],
  );
  if (!rows.length) throw ApiError.notFound('Student profile not found.', 'PROFILE_NOT_FOUND');

  const [skills, interests] = await Promise.all([fetchSkills(userId), fetchInterests(userId)]);
  return mapProfile(rows[0], skills, interests);
}

async function replaceSkills(connection, userId, skills) {
  await connection.query('DELETE FROM student_skills WHERE student_id = ?', [userId]);
  for (const name of [...new Set(skills)]) {
    await connection.query('INSERT INTO skills (name) VALUES (?) ON DUPLICATE KEY UPDATE name = VALUES(name)', [name]);
    const [rows] = await connection.query('SELECT id FROM skills WHERE name = ? LIMIT 1', [name]);
    await connection.query('INSERT IGNORE INTO student_skills (student_id, skill_id) VALUES (?, ?)', [userId, rows[0].id]);
  }
}

async function replaceInterests(connection, userId, interests) {
  await connection.query('DELETE FROM student_interests WHERE student_id = ?', [userId]);
  const unique = [...new Set(interests)];
  if (unique.length) {
    await connection.query('INSERT INTO student_interests (student_id, interest) VALUES ?', [
      unique.map(interest => [userId, interest]),
    ]);
  }
}

const PROFILE_COLUMNS = {
  phone: 'phone',
  city: 'city',
  province: 'province',
  district: 'district',
  education: 'education_level',
  fieldOfStudy: 'field_of_study',
  degreeProgramme: 'degree_programme',
  semester: 'semester',
  cgpa: 'cgpa',
  cgpaScale: 'cgpa_scale',
  gender: 'gender',
  hasCnic: 'has_cnic',
  domicileDistrict: 'domicile_district',
  domicileProvince: 'domicile_province',
  nationality: 'nationality',
  graduationStatus: 'graduation_status',
  institution: 'institution',
  graduationYear: 'graduation_year',
  dateOfBirth: 'date_of_birth',
  experienceYears: 'experience_years',
  bio: 'bio',
};

async function updateProfile(userId, data) {
  await withTransaction(async connection => {
    const [users] = await connection.query('SELECT id, name, email FROM users WHERE id = ? FOR UPDATE', [userId]);
    if (!users.length) throw ApiError.unauthorized('This account no longer exists.');

    if (data.email && data.email.toLowerCase() !== users[0].email.toLowerCase()) {
      const [duplicates] = await connection.query('SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1', [
        data.email,
        userId,
      ]);
      if (duplicates.length) throw ApiError.conflict('Another account already uses this email.', 'EMAIL_IN_USE');
    }

    if (data.name !== undefined || data.email !== undefined) {
      await connection.query('UPDATE users SET name = ?, email = ? WHERE id = ?', [
        data.name ?? users[0].name,
        data.email ?? users[0].email,
        userId,
      ]);
    }

    await connection.query('INSERT IGNORE INTO student_profiles (user_id) VALUES (?)', [userId]);

    const sets = [];
    const values = [];
    for (const [key, column] of Object.entries(PROFILE_COLUMNS)) {
      if (data[key] !== undefined) {
        sets.push(`${column} = ?`);
        if (key === 'hasCnic') values.push(data[key] === null || data[key] === '' ? null : data[key] ? 1 : 0);
        else values.push(data[key] === '' ? null : data[key]);
      }
    }
    if (sets.length) {
      await connection.query(`UPDATE student_profiles SET ${sets.join(', ')} WHERE user_id = ?`, [...values, userId]);
    }

    if (data.skills !== undefined) await replaceSkills(connection, userId, data.skills);
    if (data.interests !== undefined) await replaceInterests(connection, userId, data.interests);
  });

  return getProfile(userId);
}

async function updateSkills(userId, { skills, interests }) {
  await withTransaction(async connection => {
    if (skills !== undefined) await replaceSkills(connection, userId, skills);
    if (interests !== undefined) await replaceInterests(connection, userId, interests);
  });
  const [profileSkills, profileInterests] = await Promise.all([fetchSkills(userId), fetchInterests(userId)]);
  return { skills: profileSkills, interests: profileInterests };
}

/* ------------------------------------------------------------------ */
/* Settings                                                           */
/* ------------------------------------------------------------------ */

const SETTINGS_COLUMNS = {
  emailUpdates: 'email_updates',
  deadlineReminders: 'deadline_reminders',
  weeklyDigest: 'weekly_digest',
  smsAlerts: 'sms_alerts',
};

async function getSettings(userId) {
  await ensureProfile(userId);
  const [rows] = await pool.query(
    'SELECT email_updates, deadline_reminders, weekly_digest, sms_alerts FROM student_profiles WHERE user_id = ? LIMIT 1',
    [userId],
  );
  const row = rows[0] || {};
  return {
    emailUpdates: Boolean(row.email_updates),
    deadlineReminders: Boolean(row.deadline_reminders),
    weeklyDigest: Boolean(row.weekly_digest),
    smsAlerts: Boolean(row.sms_alerts),
  };
}

async function saveSettings(userId, data) {
  await ensureProfile(userId);
  const sets = [];
  const values = [];
  for (const [key, column] of Object.entries(SETTINGS_COLUMNS)) {
    if (data[key] !== undefined) {
      sets.push(`${column} = ?`);
      values.push(data[key] ? 1 : 0);
    }
  }
  if (sets.length) {
    await pool.query(`UPDATE student_profiles SET ${sets.join(', ')} WHERE user_id = ?`, [...values, userId]);
  }
  return getSettings(userId);
}

/* ------------------------------------------------------------------ */
/* Applications                                                       */
/* ------------------------------------------------------------------ */

async function checklistData(applicationIds) {
  if (!applicationIds.length) return new Map();
  const [rows] = await pool.query(
    `SELECT application_id, document_type, is_required, is_submitted
       FROM application_documents
      WHERE application_id IN (?)
      ORDER BY is_required DESC, document_type ASC`,
    [applicationIds],
  );
  const map = new Map();
  for (const row of rows) {
    const id = Number(row.application_id);
    if (!map.has(id)) map.set(id, { checklist: {}, documents: [] });
    const entry = map.get(id);
    entry.checklist[row.document_type] = Boolean(row.is_submitted);
    entry.documents.push({
      type: row.document_type,
      required: Boolean(row.is_required),
      completed: Boolean(row.is_submitted),
    });
  }
  return map;
}

async function getApplications(studentId) {
  const [rows] = await pool.query(
    'SELECT * FROM applications WHERE student_id = ? ORDER BY applied_at DESC, id DESC',
    [studentId],
  );
  const data = await checklistData(rows.map(row => Number(row.id)));
  return rows.map(row => {
    const entry = data.get(Number(row.id));
    return mapApplication(row, entry?.checklist || {}, entry?.documents || []);
  });
}

async function getApplication(studentId, applicationId) {
  const [rows] = await pool.query('SELECT * FROM applications WHERE id = ? AND student_id = ? LIMIT 1', [
    applicationId,
    studentId,
  ]);
  if (!rows.length) throw ApiError.notFound('Application not found.', 'APPLICATION_NOT_FOUND');

  const data = await checklistData([applicationId]);
  const entry = data.get(Number(applicationId));
  return mapApplication(rows[0], entry?.checklist || {}, entry?.documents || []);
}

async function getChecklist(studentId, applicationId) {
  const [rows] = await pool.query('SELECT id FROM applications WHERE id = ? AND student_id = ? LIMIT 1', [
    applicationId,
    studentId,
  ]);
  if (!rows.length) throw ApiError.notFound('Application not found.', 'APPLICATION_NOT_FOUND');

  const data = await checklistData([applicationId]);
  return data.get(Number(applicationId))?.checklist || {};
}

async function saveChecklist(studentId, applicationId, items) {
  await withTransaction(async connection => {
    const [rows] = await connection.query(
      'SELECT id FROM applications WHERE id = ? AND student_id = ? FOR UPDATE',
      [applicationId, studentId],
    );
    if (!rows.length) throw ApiError.notFound('Application not found.', 'APPLICATION_NOT_FOUND');

    const seen = new Set();
    const values = [];
    for (const item of items) {
      const key = item.documentType.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      values.push([applicationId, item.documentType, item.required ? 1 : 0, item.completed ? 1 : 0]);
    }

    await connection.query(
      `INSERT INTO application_documents (application_id, document_type, is_required, is_submitted)
       VALUES ?
       ON DUPLICATE KEY UPDATE is_required = VALUES(is_required), is_submitted = VALUES(is_submitted)`,
      [values],
    );
  });

  return getApplication(studentId, applicationId);
}

async function createApplication(studentId, opportunityId) {
  const outcome = await withTransaction(async connection => {
    const [opportunities] = await connection.query(
      "SELECT id, status FROM opportunities WHERE id = ? LIMIT 1",
      [opportunityId],
    );
    if (!opportunities.length) throw ApiError.notFound('This opportunity could not be found.', 'OPPORTUNITY_NOT_FOUND');
    if (opportunities[0].status !== 'published') {
      throw ApiError.unprocessable('This opportunity is not open for applications yet.', 'OPPORTUNITY_NOT_OPEN');
    }

    const [existing] = await connection.query(
      'SELECT id FROM applications WHERE student_id = ? AND opportunity_id = ? LIMIT 1',
      [studentId, opportunityId],
    );
    if (existing.length) return { id: Number(existing[0].id), alreadyApplied: true };

    const [result] = await connection.query(
      `INSERT INTO applications (student_id, opportunity_id, status, applied_at) VALUES (?, ?, 'Submitted', CURDATE())`,
      [studentId, opportunityId],
    );
    const applicationId = Number(result.insertId);

    await connection.query('INSERT INTO application_documents (application_id, document_type, is_submitted) VALUES ?', [
      DEFAULT_CHECKLIST.map(item => [applicationId, item, 0]),
    ]);

    return { id: applicationId, alreadyApplied: false };
  });

  const application = await getApplication(studentId, outcome.id);
  return outcome.alreadyApplied ? { ...application, alreadyApplied: true } : application;
}

async function updateApplication(studentId, applicationId, data) {
  await withTransaction(async connection => {
    const [rows] = await connection.query(
      'SELECT id, status FROM applications WHERE id = ? AND student_id = ? FOR UPDATE',
      [applicationId, studentId],
    );
    if (!rows.length) throw ApiError.notFound('Application not found.', 'APPLICATION_NOT_FOUND');
    const currentStatus = rows[0].status;

    if (data.status === 'Submitted') {
      if (currentStatus !== 'Draft') {
        throw ApiError.unprocessable('Only draft applications can be submitted.', 'INVALID_STATUS_TRANSITION');
      }
      await connection.query("UPDATE applications SET status = 'Submitted' WHERE id = ?", [applicationId]);
    }

    if (data.status === 'Withdrawn') {
      if (['Accepted', 'Rejected'].includes(currentStatus)) {
        throw ApiError.unprocessable(`A ${currentStatus.toLowerCase()} application cannot be withdrawn.`, 'INVALID_STATUS_TRANSITION');
      }
      if (currentStatus !== 'Withdrawn') {
        await connection.query("UPDATE applications SET status = 'Withdrawn' WHERE id = ?", [applicationId]);
      }
    }

    if (data.notes !== undefined) {
      await connection.query('UPDATE applications SET notes = ? WHERE id = ?', [data.notes, applicationId]);
    }

    if (data.checklist && Object.keys(data.checklist).length) {
      const [existingItems] = await connection.query(
        'SELECT document_type FROM application_documents WHERE application_id = ?',
        [applicationId],
      );
      const known = new Set(existingItems.map(row => row.document_type));
      const unknown = Object.keys(data.checklist).filter(item => !known.has(item));
      if (unknown.length) {
        throw ApiError.unprocessable('Unknown checklist items.', 'INVALID_CHECKLIST', unknown.map(item => ({
          field: 'checklist',
          message: `"${item}" is not part of this application checklist.`,
        })));
      }

      for (const [item, completed] of Object.entries(data.checklist)) {
        await connection.query(
          'UPDATE application_documents SET is_submitted = ? WHERE application_id = ? AND document_type = ?',
          [completed ? 1 : 0, applicationId, item],
        );
      }
    }
  });

  return getApplication(studentId, applicationId);
}

/* ------------------------------------------------------------------ */
/* Saved opportunities                                                */
/* ------------------------------------------------------------------ */

async function getSavedIds(studentId) {
  const [rows] = await pool.query(
    'SELECT opportunity_id FROM saved_opportunities WHERE student_id = ? ORDER BY saved_at DESC',
    [studentId],
  );
  return rows.map(row => Number(row.opportunity_id));
}

async function toggleSaved(studentId, opportunityId) {
  await withTransaction(async connection => {
    const [existing] = await connection.query(
      'SELECT opportunity_id FROM saved_opportunities WHERE student_id = ? AND opportunity_id = ? LIMIT 1',
      [studentId, opportunityId],
    );

    if (existing.length) {
      await connection.query('DELETE FROM saved_opportunities WHERE student_id = ? AND opportunity_id = ?', [
        studentId,
        opportunityId,
      ]);
      return;
    }

    const [opportunities] = await connection.query('SELECT id, status FROM opportunities WHERE id = ? LIMIT 1', [
      opportunityId,
    ]);
    if (!opportunities.length || opportunities[0].status !== 'published') {
      throw ApiError.notFound('This opportunity could not be found.', 'OPPORTUNITY_NOT_FOUND');
    }

    await connection.query(
      'INSERT IGNORE INTO saved_opportunities (student_id, opportunity_id) VALUES (?, ?)',
      [studentId, opportunityId],
    );
  });

  return getSavedIds(studentId);
}

async function clearSaved(studentId) {
  await pool.query('DELETE FROM saved_opportunities WHERE student_id = ?', [studentId]);
  return [];
}

/* ------------------------------------------------------------------ */
/* Notifications                                                      */
/* ------------------------------------------------------------------ */

const mapNotification = row => ({
  id: Number(row.id),
  studentId: Number(row.student_id),
  title: row.title,
  text: row.body,
  type: row.type,
  read: Boolean(row.is_read),
  date: String(row.created_at).slice(0, 10),
  link: row.link || '',
});

async function getNotifications(studentId) {
  const [rows] = await pool.query(
    'SELECT * FROM notifications WHERE student_id = ? ORDER BY created_at DESC, id DESC',
    [studentId],
  );
  return rows.map(mapNotification);
}

async function markNotificationRead(studentId, notificationId) {
  const [result] = await pool.query('UPDATE notifications SET is_read = 1 WHERE id = ? AND student_id = ?', [
    notificationId,
    studentId,
  ]);
  if (!result.affectedRows) throw ApiError.notFound('Notification not found.', 'NOTIFICATION_NOT_FOUND');
  return getNotifications(studentId);
}

async function markAllNotificationsRead(studentId) {
  await pool.query('UPDATE notifications SET is_read = 1 WHERE student_id = ?', [studentId]);
  return getNotifications(studentId);
}

/* ------------------------------------------------------------------ */
/* Eligibility & skill gap                                            */
/* ------------------------------------------------------------------ */

async function submitEligibility(studentId, { opportunityId, answers }) {
  const opportunity = await opportunityService.getById(opportunityId, { role: 'student' });
  const requiredEducation = opportunity.education || 'Any';
  const candidateEducation = answers.education;

  const educationOk =
    requiredEducation === 'Any' ||
    EDUCATION_ORDER.indexOf(candidateEducation) >= EDUCATION_ORDER.indexOf(requiredEducation);

  const candidateSkills = (answers.skills || []).map(skill => skill.toLowerCase());
  const missingSkills = (opportunity.requiredSkills || []).filter(
    skill => !candidateSkills.includes(skill.toLowerCase()),
  );

  const experienceYears = Number(answers.experienceYears || 0);
  const experienceOk = experienceYears >= Number(opportunity.minExperienceYears || 0);

  const score = Math.max(
    0,
    100 - missingSkills.length * 20 - (educationOk ? 0 : 25) - (experienceOk ? 0 : 15),
  );

  const reasons = [];
  if (!educationOk) reasons.push(`This listing asks for ${requiredEducation} education or above.`);
  if (!experienceOk) reasons.push(`At least ${opportunity.minExperienceYears} year(s) of experience is requested.`);
  if (missingSkills.length) reasons.push(`Add these skills to your profile: ${missingSkills.join(', ')}.`);

  return {
    eligible: educationOk && experienceOk && missingSkills.length === 0,
    score,
    missingSkills,
    educationOk,
    experienceOk,
    reasons,
  };
}

async function getSkillGap(userId) {
  const skills = await fetchSkills(userId);
  const profileSkills = skills.map(skill => skill.toLowerCase());

  const [rows] = await pool.query(
    `SELECT sk.skill, COUNT(*) AS count
     FROM opportunity_skills sk
     JOIN opportunities o ON o.id = sk.opportunity_id
     WHERE o.status = 'published'
     GROUP BY sk.skill
     ORDER BY count DESC, sk.skill ASC`,
  );
  const [[countRow]] = await pool.query("SELECT COUNT(*) AS total FROM opportunities WHERE status = 'published'");

  const required = rows.map(row => row.skill);
  return {
    matched: required.filter(skill => profileSkills.includes(skill.toLowerCase())),
    gaps: required.filter(skill => !profileSkills.includes(skill.toLowerCase())),
    topSkills: rows.slice(0, 8).map(row => ({ skill: row.skill, count: Number(row.count) })),
    requiredCount: required.length,
    opportunityCount: Number(countRow.total),
  };
}

/* ------------------------------------------------------------------ */
/* Student dashboard                                                  */
/* ------------------------------------------------------------------ */

async function getDashboard(userId) {
  const [profile, applications, savedCount, opportunities] = await Promise.all([
    getProfile(userId),
    getApplications(userId),
    pool.query('SELECT COUNT(*) AS total FROM saved_opportunities WHERE student_id = ?', [userId]).then(([rows]) => Number(rows[0].total)),
    opportunityService.list({ sort: 'deadline', limit: 100 }, { role: 'student' }).then(result => result.items),
  ]);

  const profileSkills = profile.skills.map(skill => skill.toLowerCase());
  const candidateLevel = EDUCATION_ORDER.indexOf(profile.education);

  const matched = opportunities.filter(opportunity => {
    const level = opportunity.education;
    const educationOk =
      level === 'Any' || candidateLevel >= EDUCATION_ORDER.indexOf(level);
    const required = opportunity.requiredSkills || [];
    const skillOk = required.length === 0 || required.some(skill => profileSkills.includes(skill.toLowerCase()));
    return educationOk && skillOk;
  });

  const statusBreakdown = APPLICATION_STATUSES.reduce((acc, status) => {
    acc[status] = applications.filter(application => application.status === status).length;
    return acc;
  }, {});

  const upcomingDeadlines = opportunities
    .filter(item => item.deadline && new Date(item.deadline) >= new Date(new Date().toDateString()))
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
    .slice(0, 5);

  return {
    matchedOpportunities: matched.length,
    savedOpportunities: savedCount,
    applications: applications.length,
    upcomingDeadlines,
    statusBreakdown,
    profileCompleteness: profileCompleteness(profile),
  };
}

function profileCompleteness(profile) {
  const fields = [profile.name, profile.email, profile.city, profile.education, profile.skills.length];
  return Math.round((fields.filter(Boolean).length / fields.length) * 100);
}

module.exports = {
  getProfile,
  updateProfile,
  updateSkills,
  getSettings,
  saveSettings,
  getApplications,
  getApplication,
  getChecklist,
  saveChecklist,
  createApplication,
  updateApplication,
  getSavedIds,
  toggleSaved,
  clearSaved,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  submitEligibility,
  getSkillGap,
  getDashboard,
  profileCompleteness,
};
