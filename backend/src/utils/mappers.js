// src/utils/mappers.js
const toBoolean = value => value === true || value === 1 || value === '1';

const localToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const splitList = value => {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  return String(value)
    .split('||')
    .map(item => item.trim())
    .filter(Boolean);
};

const parseJsonColumn = value => {
  if (value === null || value === undefined) return null;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

const mapDocuments = value => {
  const parsed = Array.isArray(value) ? value : parseJsonColumn(value) || [];
  return parsed
    .map(item => ({
      name: String(item?.name || '').trim(),
      mandatory: toBoolean(item?.mandatory),
    }))
    .filter(item => item.name);
};

const toNullableNumber = value => (value === null || value === undefined || value === '' ? null : Number(value));

const humanizeKey = key =>
  String(key)
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, char => char.toUpperCase());

const OTHER_REQUIREMENT_SKIP = new Set(['unknownCriteria', 'notApplicable', 'other_requirements', 'otherRequirements']);

// Published "other requirements" can be stored either as an explicit array of
// {label, description} or as extra key/value pairs written by the research
// import. Unknown keys are surfaced for manual review, never silently dropped.
const mapOtherRequirements = extra => {
  const items = [];
  if (Array.isArray(extra.other_requirements)) {
    for (const entry of extra.other_requirements) {
      if (typeof entry === 'string') items.push({ label: entry, description: null });
      else if (entry && entry.label) items.push({ label: String(entry.label), description: entry.description || null });
    }
  }
  for (const [key, value] of Object.entries(extra)) {
    if (OTHER_REQUIREMENT_SKIP.has(key)) continue;
    if (value === null || value === undefined || value === false || value === '') continue;
    const description = typeof value === 'boolean' ? 'Required by the provider.' : String(value);
    items.push({ label: humanizeKey(key), description });
  }
  return items;
};

const mapEligibility = row => {
  if (row.elig_opportunity_id === null || row.elig_opportunity_id === undefined) return null;
  const extra = parseJsonColumn(row.elig_extra_requirements) || {};
  const explicitOther = parseJsonColumn(row.elig_other_requirements);
  if (Array.isArray(explicitOther)) extra.other_requirements = explicitOther;
  return {
    minCgpa: row.elig_min_cgpa === null ? null : Number(row.elig_min_cgpa),
    minPercentage: row.elig_min_percentage === null ? null : Number(row.elig_min_percentage),
    minAge: row.elig_min_age === null ? null : Number(row.elig_min_age),
    maxAge: row.elig_max_age === null ? null : Number(row.elig_max_age),
    gender: row.elig_gender || 'Any',
    domicileDistrict: row.elig_domicile_district || null,
    domicileProvince: row.elig_domicile_province || null,
    eligibleProvinces: splitList(parseJsonColumn(row.elig_eligible_provinces)),
    requiredProgrammes: splitList(parseJsonColumn(row.elig_eligible_programmes)),
    semesterMin: toNullableNumber(row.elig_semester_min),
    semesterMax: toNullableNumber(row.elig_semester_max),
    requiresCnic: toBoolean(row.elig_requires_cnic),
    requiresDomicile: toBoolean(row.elig_requires_domicile),
    otherRequirements: mapOtherRequirements(extra),
    unknownCriteria: Array.isArray(extra.unknownCriteria) ? extra.unknownCriteria : [],
    notApplicable: Array.isArray(extra.notApplicable) ? extra.notApplicable : [],
  };
};

const mapUser = row => ({
  id: Number(row.id),
  name: row.name,
  email: row.email,
  role: row.role,
  createdAt: row.created_at,
});

const mapProfile = (row, skills = [], interests = []) => ({
  id: Number(row.id),
  name: row.name,
  email: row.email,
  role: row.role,
  phone: row.phone || '',
  city: row.city || '',
  province: row.province || '',
  district: row.district || '',
  education: row.education_level || '',
  educationLevel: row.education_level || '',
  fieldOfStudy: row.field_of_study || '',
  degreeProgramme: row.degree_programme || '',
  semester: toNullableNumber(row.semester),
  institution: row.institution || '',
  graduationYear: row.graduation_year || null,
  cgpa: toNullableNumber(row.cgpa),
  cgpaScale: toNullableNumber(row.cgpa_scale) ?? 4,
  dateOfBirth: row.date_of_birth || null,
  gender: row.gender || '',
  hasCnic: row.has_cnic === null || row.has_cnic === undefined ? null : toBoolean(row.has_cnic),
  domicileDistrict: row.domicile_district || '',
  domicileProvince: row.domicile_province || '',
  nationality: row.nationality || '',
  graduationStatus: row.graduation_status || '',
  experienceYears: Number(row.experience_years || 0),
  bio: row.bio || '',
  skills,
  interests,
});

const mapOpportunity = row => {
  const documents = mapDocuments(row.documents_detail);
  return {
    id: Number(row.id),
    title: row.title,
    organization: row.organization,
    description: row.description,
    category: row.category,
    location: row.location,
    province: row.province || '',
    district: row.district || '',
    geographicScope: row.geographic_scope || '',
    education: row.education_level,
    educationLevel: row.education_level,
    minExperienceYears: Number(row.min_experience_years || 0),
    deadline: row.deadline || null,
    opensAt: row.opens_at || null,
    requiredSkills: splitList(row.skills),
    documents,
    requiredDocuments: documents.filter(item => item.mandatory).map(item => item.name),
    optionalDocuments: documents.filter(item => !item.mandatory).map(item => item.name),
    tags: splitList(row.tags),
    eligibility: mapEligibility(row),
    sourceId: row.source_id || '',
    sourceName: row.source_name || '',
    sourceUrl: row.source_url || '',
    applicationUrl: row.application_url || '',
    applicationProcedure: row.application_procedure || '',
    sourceVerified: toBoolean(row.source_verified),
    verificationStatus: row.verification_status || 'unverified',
    sourceCheckedOn: row.source_checked_on || null,
    lastVerifiedAt: row.last_verified_at || null,
    featured: toBoolean(row.featured),
    status: row.status,
    isDemo: toBoolean(row.is_demo),
    isExpired: Boolean(row.deadline && String(row.deadline).slice(0, 10) < localToday()),
    postedAt: row.posted_at,
    createdBy: row.created_by ? Number(row.created_by) : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

const mapSource = row => ({
  id: row.id,
  name: row.name,
  operator: row.operator,
  url: row.url,
  category: row.category,
  region: row.region,
  description: row.description,
  verified: toBoolean(row.verified),
  lastVerifiedAt: row.last_verified_at || null,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapApplication = (row, checklist = {}, documents = []) => ({
  id: Number(row.id),
  studentId: Number(row.student_id),
  opportunityId: Number(row.opportunity_id),
  status: row.status,
  notes: row.notes || '',
  appliedAt: row.applied_at,
  updatedAt: row.updated_at,
  checklist,
  documents,
});

const mapStudentDocument = row => ({
  id: Number(row.id),
  documentType: row.document_type,
  fileName: row.file_name,
  mimeType: row.mime_type,
  sizeBytes: Number(row.size_bytes),
  uploadedAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapProgress = row => ({
  id: Number(row.id),
  studentId: Number(row.student_id),
  opportunityId: Number(row.opportunity_id),
  status: row.status,
  isStudentReported: toBoolean(row.is_student_reported),
  externalReference: row.external_reference || '',
  submittedOn: row.submitted_on || null,
  evidenceDocumentId: row.evidence_document_id ? Number(row.evidence_document_id) : null,
  notes: row.notes || '',
  redirectCount: Number(row.redirect_count || 0),
  lastRedirectedAt: row.last_redirected_at || null,
  confirmedAt: row.confirmed_at || null,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

module.exports = {
  toBoolean,
  splitList,
  mapUser,
  mapProfile,
  mapOpportunity,
  mapSource,
  mapApplication,
  mapStudentDocument,
  mapProgress,
};
