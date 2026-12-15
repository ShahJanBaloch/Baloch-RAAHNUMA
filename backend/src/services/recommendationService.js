// src/services/recommendationService.js
// Turns the four-classification eligibility engine into the personalised
// discovery model: ELIGIBLE, POTENTIALLY_ELIGIBLE, NOT_ELIGIBLE and
// NEEDS_MORE_INFORMATION. It never derives eligibility from keyword matching;
// the Python service decides, this layer groups and explains.
const { pool } = require('../config/db');
const opportunityService = require('./opportunityService');
const studentService = require('./studentService');
const intelligenceService = require('./intelligenceService');
const { toEngineOpportunity, toEngineStudent } = require('../utils/enginePayload');

// Fields that must be present before personalised recommendations are shown.
// Missing values would otherwise become guessed or "satisfied" criteria.
const RECOMMENDATION_REQUIRED = [
  { key: 'education', label: 'Education level' },
  { key: 'fieldOfStudy', label: 'Field of study' },
  { key: 'district', label: 'District' },
  { key: 'cgpa', label: 'CGPA' },
  { key: 'nationality', label: 'Nationality' },
  { key: 'graduationStatus', label: 'Graduation status' },
];

const COMPLETENESS_FIELDS = [
  { key: 'name', label: 'Full name' },
  { key: 'email', label: 'Email' },
  { key: 'education', label: 'Education level' },
  { key: 'fieldOfStudy', label: 'Field of study' },
  { key: 'degreeProgramme', label: 'Degree programme' },
  { key: 'semester', label: 'Current semester' },
  { key: 'cgpa', label: 'CGPA' },
  { key: 'province', label: 'Province' },
  { key: 'district', label: 'District' },
  { key: 'gender', label: 'Gender' },
  { key: 'skills', label: 'Skills' },
  { key: 'nationality', label: 'Nationality' },
  { key: 'graduationStatus', label: 'Graduation status' },
];

const CACHE_TTL_MS = 60 * 1000;
const MAX_EVALUATED = 200;
const cache = new Map();

const isFilled = value => {
  if (Array.isArray(value)) return value.length > 0;
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim() !== '';
  return true;
};

function profileCompleteness(profile) {
  const fields = COMPLETENESS_FIELDS.map(field => ({ ...field, filled: isFilled(profile[field.key]) }));
  const percentage = Math.round((fields.filter(field => field.filled).length / fields.length) * 100);
  const missingRequired = RECOMMENDATION_REQUIRED.filter(field => !isFilled(profile[field.key])).map(field => ({
    key: field.key,
    label: field.label,
  }));
  return {
    percentage,
    ready: missingRequired.length === 0,
    missingRequired,
    fields: fields.map(({ key, label, filled }) => ({ key, label, filled })),
  };
}

function profileSignature(profile) {
  return JSON.stringify({
    education: profile.education,
    fieldOfStudy: profile.fieldOfStudy,
    degreeProgramme: profile.degreeProgramme,
    semester: profile.semester,
    cgpa: profile.cgpa,
    cgpaScale: profile.cgpaScale,
    district: profile.district,
    province: profile.province,
    gender: profile.gender,
    skills: profile.skills,
    interests: profile.interests,
    dateOfBirth: profile.dateOfBirth,
    nationality: profile.nationality,
    graduationStatus: profile.graduationStatus,
    hasCnic: profile.hasCnic,
    domicileDistrict: profile.domicileDistrict,
    domicileProvince: profile.domicileProvince,
  });
}

async function catalogVersion() {
  const [[row]] = await pool.query(
    "SELECT COUNT(*) AS total, COALESCE(MAX(updated_at), '1970-01-01 00:00:00') AS latest FROM opportunities WHERE status = 'published'",
  );
  return `${Number(row.total)}:${new Date(row.latest).getTime()}`;
}

async function loadPublished() {
  // Bypasses the request validator; 500 covers the full published catalog.
  const result = await opportunityService.list({ sort: 'relevance', limit: 500 }, { role: 'student' });
  return result.items;
}

function mapRule(rule) {
  return {
    rule: rule.rule,
    status: rule.status,
    reason: rule.reason,
    required: rule.required ?? null,
    studentValue: rule.student_value ?? null,
    missingField: rule.missing_field ?? null,
  };
}

function buildEntry(rec, opportunity) {
  const eligibility = rec.eligibility || {};
  return {
    opportunity,
    eligibilityStatus: rec.eligibility_status,
    relevanceScore: Number(rec.relevance_score || 0),
    explanation: rec.recommendation_explanation || eligibility.summary || '',
    eligibilitySummary: eligibility.summary || '',
    matchedFactors: (rec.matched_factors || []).map(factor => ({
      factor: factor.factor,
      weight: factor.weight,
      score: factor.score,
      reason: factor.reason,
    })),
    missingRequirements: rec.missing_requirements || [],
    criteria: (eligibility.results || []).map(mapRule),
    missingInformation: eligibility.missing_information || [],
    manualReview: eligibility.manual_review || [],
  };
}

async function score(profile, opportunities) {
  const payload = {
    student: toEngineStudent(profile),
    opportunities: opportunities.map(toEngineOpportunity),
    limit: Math.max(1, Math.min(opportunities.length, MAX_EVALUATED)),
    includeIneligible: true,
    useTextSimilarity: true,
  };
  const response = await intelligenceService.recommend(payload);
  return response.data || {};
}

// Shared computation with a short-lived cache. The key mixes the student's
// relevant profile fields with the published catalog version, so a profile or
// catalog change recalculates immediately while repeat dashboard loads do not.
async function compute(studentId, { force = false } = {}) {
  const profile = await studentService.getProfile(studentId);
  const completeness = profileCompleteness(profile);
  const opportunities = await loadPublished();
  const opportunityMap = new Map(opportunities.map(opportunity => [opportunity.id, opportunity]));
  const base = {
    profile,
    profileCompleteness: completeness,
    opportunities,
    opportunityMap,
    scored: null,
    missingProfileInformation: [],
    disclaimer: '',
    generatedAt: new Date().toISOString(),
  };

  if (!completeness.ready || !opportunities.length) return base;

  const version = await catalogVersion();
  const key = `${profileSignature(profile)}|${version}`;
  const cached = cache.get(studentId);
  if (!force && cached && cached.key === key && cached.expires > Date.now()) {
    return { ...base, ...cached.value };
  }

  const data = await score(profile, opportunities);
  const value = {
    scored: (data.recommendations || [])
      .map(rec => {
        const opportunity = opportunityMap.get(Number(rec.opportunity_id));
        return opportunity ? buildEntry(rec, opportunity) : null;
      })
      .filter(Boolean),
    missingProfileInformation: data.missing_profile_information || [],
    disclaimer: data.disclaimer || '',
    generatedAt: data.generated_at || new Date().toISOString(),
  };
  cache.set(studentId, { key, value, expires: Date.now() + CACHE_TTL_MS });
  return { ...base, ...value };
}

const byStatus = (entries, statuses) => entries.filter(entry => statuses.includes(entry.eligibilityStatus));

async function getRecommendations(studentId, options = {}) {
  const data = await compute(studentId, options);
  if (!data.scored) {
    return {
      ready: false,
      profileCompleteness: data.profileCompleteness,
      eligible: [],
      explore: [],
      notEligibleCount: 0,
      missingProfileInformation: [],
      generatedAt: data.generatedAt,
      disclaimer: '',
      message: 'Complete the highlighted profile fields to unlock personalised recommendations.',
    };
  }

  const eligible = byStatus(data.scored, ['ELIGIBLE']);
  const explore = byStatus(data.scored, ['POTENTIALLY_ELIGIBLE', 'NEEDS_MORE_INFORMATION']);
  const notEligible = byStatus(data.scored, ['NOT_ELIGIBLE']);
  return {
    ready: true,
    profileCompleteness: data.profileCompleteness,
    eligible,
    explore,
    notEligibleCount: notEligible.length,
    missingProfileInformation: data.missingProfileInformation,
    generatedAt: data.generatedAt,
    disclaimer: data.disclaimer,
  };
}

// Eligibility badges for the Explore catalog. Explore is never restricted by
// eligibility; when the profile is incomplete every listing is shown with a
// "profile required" signal instead of a guessed label.
async function labels(studentId) {
  const data = await compute(studentId);
  const map = new Map();
  if (data.scored) for (const entry of data.scored) map.set(entry.opportunity.id, entry);
  return {
    ready: Boolean(data.scored),
    profileCompleteness: data.profileCompleteness,
    map,
    missingProfileInformation: data.missingProfileInformation,
    disclaimer: data.disclaimer,
  };
}

// Full per-criterion assessment used by the "Prepare My Application" flow.
async function checkOpportunity(studentId, opportunityId) {
  const profile = await studentService.getProfile(studentId);
  const opportunity = await opportunityService.getById(opportunityId, { role: 'student' });
  const response = await intelligenceService.checkEligibility({
    student: toEngineStudent(profile),
    opportunity: toEngineOpportunity(opportunity),
  });
  const data = response.data || {};
  return {
    profileCompleteness: profileCompleteness(profile),
    opportunity,
    status: data.status,
    summary: data.summary,
    criteria: (data.results || []).map(mapRule),
    missingInformation: data.missing_information || [],
    manualReview: data.manual_review || [],
    counts: data.counts || {},
    disclaimer: data.disclaimer || '',
    checkedAt: data.checked_at || new Date().toISOString(),
  };
}

const LABELS = {
  ELIGIBLE: 'Eligible',
  POTENTIALLY_ELIGIBLE: 'Potentially Eligible',
  NOT_ELIGIBLE: 'Not Eligible',
  NEEDS_MORE_INFORMATION: 'Eligibility Unknown',
};

function labelFor(entry, ready) {
  if (!ready) {
    return {
      code: 'PROFILE_REQUIRED',
      label: 'Profile Required',
      explanation: 'Complete the highlighted profile fields to see your eligibility for this opportunity.',
      relevanceScore: null,
      missingRequirements: [],
      criteria: [],
    };
  }
  if (!entry) {
    return {
      code: 'UNKNOWN',
      label: 'Eligibility Unknown',
      explanation: 'Eligibility has not been assessed for this listing yet.',
      relevanceScore: null,
      missingRequirements: [],
      criteria: [],
    };
  }
  return {
    code: entry.eligibilityStatus,
    label: LABELS[entry.eligibilityStatus] || 'Eligibility Unknown',
    explanation: entry.explanation,
    relevanceScore: entry.relevanceScore,
    missingRequirements: entry.missingRequirements,
    criteria: entry.criteria,
  };
}

// Adds a five-way eligibility label to each listing for Explore. Explore is
// never filtered by eligibility; uncertain listings are labelled, not hidden.
async function labelItems(studentId, items) {
  const state = await labels(studentId);
  return items.map(item => ({ ...item, eligibilityLabel: labelFor(state.map.get(item.id), state.ready) }));
}

module.exports = {
  getRecommendations,
  labels,
  labelItems,
  labelFor,
  checkOpportunity,
  profileCompleteness,
  compute,
  RECOMMENDATION_REQUIRED,
};
