const { pool } = require('../config/db');

const SELECT_COLUMNS = `id, overall_rating, finding_ease, eligibility_clarity,
  checklist_usefulness, most_useful_feature, main_difficulty, suggestions, created_at`;

// Deliberately excludes student_id: admin views and the text-analysis payload
// must not contain identifiable information.
const mapRow = row => ({
  id: Number(row.id),
  overallRating: Number(row.overall_rating),
  findingEase: Number(row.finding_ease),
  eligibilityClarity: Number(row.eligibility_clarity),
  checklistUsefulness: Number(row.checklist_usefulness),
  mostUsefulFeature: row.most_useful_feature,
  mainDifficulty: row.main_difficulty || '',
  suggestions: row.suggestions || '',
  createdAt: row.created_at,
});

async function create(studentId, input) {
  const [result] = await pool.query(
    `INSERT INTO feedback_submissions
       (student_id, overall_rating, finding_ease, eligibility_clarity,
        checklist_usefulness, most_useful_feature, main_difficulty, suggestions)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      studentId || null,
      input.overallRating,
      input.findingEase,
      input.eligibilityClarity,
      input.checklistUsefulness,
      input.mostUsefulFeature,
      input.mainDifficulty || null,
      input.suggestions || null,
    ],
  );
  const [rows] = await pool.query(`SELECT ${SELECT_COLUMNS} FROM feedback_submissions WHERE id = ?`, [result.insertId]);
  return mapRow(rows[0]);
}

async function getMine(studentId) {
  const [rows] = await pool.query(
    `SELECT ${SELECT_COLUMNS} FROM feedback_submissions WHERE student_id = ? ORDER BY created_at DESC, id DESC`,
    [studentId],
  );
  return rows.map(mapRow);
}

async function listAll() {
  const [rows] = await pool.query(
    `SELECT ${SELECT_COLUMNS} FROM feedback_submissions ORDER BY created_at DESC, id DESC`,
  );
  return rows.map(mapRow);
}

const average = values => {
  if (!values.length) return null;
  return Math.round((values.reduce((total, value) => total + value, 0) / values.length) * 10) / 10;
};

const countValues = values => {
  const map = new Map();
  values.forEach(value => {
    const key = String(value || '').trim();
    if (!key) return;
    map.set(key, (map.get(key) || 0) + 1);
  });
  return [...map.entries()]
    .map(([text, count]) => ({ text, count }))
    .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text));
};

function summarize(rows) {
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  rows.forEach(row => {
    distribution[row.overallRating] += 1;
  });
  const featureCounts = countValues(rows.map(row => row.mostUsefulFeature));
  return {
    total: rows.length,
    averageSatisfaction: average(rows.map(row => row.overallRating)),
    averages: {
      findingEase: average(rows.map(row => row.findingEase)),
      eligibilityClarity: average(rows.map(row => row.eligibilityClarity)),
      checklistUsefulness: average(rows.map(row => row.checklistUsefulness)),
    },
    satisfactionDistribution: distribution,
    mostUsefulFeature: featureCounts[0]?.text || null,
    featureCounts,
    commonDifficulties: countValues(rows.map(row => row.mainDifficulty)).slice(0, 10),
    suggestions: rows
      .filter(row => row.suggestions)
      .slice(0, 20)
      .map(row => ({ text: row.suggestions, createdAt: row.createdAt })),
    recent: rows.slice(0, 20).map(row => ({
      id: row.id,
      overallRating: row.overallRating,
      mostUsefulFeature: row.mostUsefulFeature,
      mainDifficulty: row.mainDifficulty,
      suggestions: row.suggestions,
      createdAt: row.createdAt,
    })),
    analysisReady: rows.length >= 5,
  };
}

async function getAnalytics() {
  return summarize(await listAll());
}

// The Python service receives only the text fields, never ids or timestamps
// that could be tied back to a student.
async function getAnalysisPayload() {
  const rows = await listAll();
  return {
    feedback: rows.map(row => ({
      overallRating: row.overallRating,
      mostUsefulFeature: row.mostUsefulFeature,
      mainDifficulty: row.mainDifficulty,
      suggestions: row.suggestions,
      createdAt: String(row.createdAt).slice(0, 10),
    })),
  };
}

module.exports = { create, getMine, getAnalytics, getAnalysisPayload };
