// Translates MySQL rows (via mappers.mapOpportunity) into the payload shape the
// Python intelligence service validates. Keeping the translation here means the
// browser never has to know the engine schema and the service never needs direct
// database credentials.

const dateOnly = value => {
  if (!value) return null;
  if (typeof value === 'string') {
    const match = value.match(/^\d{4}-\d{2}-\d{2}/);
    return match ? match[0] : null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const toEngineOpportunity = opportunity => {
  const eligibility = opportunity.eligibility || {};
  return {
    id: opportunity.id,
    title: opportunity.title,
    organization: opportunity.organization,
    category: opportunity.category,
    description: opportunity.description,
    location: opportunity.location,
    district: opportunity.district || null,
    geographicScope: opportunity.geographicScope || null,
    educationLevel: opportunity.educationLevel || opportunity.education || null,
    minCgpa: eligibility.minCgpa ?? null,
    minPercentage: eligibility.minPercentage ?? null,
    minAge: eligibility.minAge ?? null,
    maxAge: eligibility.maxAge ?? null,
    gender: eligibility.gender || 'Any',
    eligibleDistricts: eligibility.domicileDistrict ? [eligibility.domicileDistrict] : [],
    eligibleProvinces: eligibility.eligibleProvinces || [],
    requiredProgrammes: eligibility.requiredProgrammes || [],
    semesterMin: eligibility.semesterMin ?? null,
    semesterMax: eligibility.semesterMax ?? null,
    requiredSkills: opportunity.requiredSkills || [],
    skillMatch: 'all',
    requiredNationalities: [],
    requiresCnic: Boolean(eligibility.requiresCnic),
    requiresDomicile: Boolean(eligibility.requiresDomicile),
    otherRequirements: eligibility.otherRequirements || [],
    unknownCriteria: eligibility.unknownCriteria || [],
    notApplicable: eligibility.notApplicable || [],
    requiredDocuments: (opportunity.documents || []).map(document => ({
      name: document.name,
      mandatory: Boolean(document.mandatory),
    })),
    applicationProcedure: opportunity.applicationProcedure || null,
    applicationUrl: opportunity.applicationUrl || null,
    sourceUrl: opportunity.sourceUrl || null,
    sourceCheckedOn: dateOnly(opportunity.sourceCheckedOn),
    verificationStatus: opportunity.verificationStatus || null,
    isDemo: opportunity.isDemo ?? null,
    deadline: dateOnly(opportunity.deadline),
    opensAt: dateOnly(opportunity.opensAt),
    tags: opportunity.tags || [],
  };
};

const ageFromDateOfBirth = dateOfBirth => {
  if (!dateOfBirth) return null;
  const birth = new Date(dateOfBirth);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) age -= 1;
  return age >= 10 && age <= 80 ? age : null;
};

// The student profile lives in MySQL; the engine only ever sees this shaped
// object, never database credentials or unrelated account fields.
const toEngineStudent = profile => ({
  educationLevel: profile.education || profile.educationLevel || null,
  degreeProgramme: profile.degreeProgramme || profile.fieldOfStudy || null,
  fieldOfStudy: profile.fieldOfStudy || null,
  currentSemester: profile.semester ?? null,
  cgpa: profile.cgpa ?? null,
  cgpaScale: profile.cgpaScale ?? 4,
  district: profile.district || null,
  province: profile.province || null,
  age: ageFromDateOfBirth(profile.dateOfBirth),
  gender: profile.gender || null,
  skills: profile.skills || [],
  interests: profile.interests || [],
  hasCnic: profile.hasCnic === undefined ? null : profile.hasCnic,
  nationality: profile.nationality || null,
  graduationStatus: profile.graduationStatus || null,
  domicileDistrict: profile.domicileDistrict || null,
  domicileProvince: profile.domicileProvince || profile.province || null,
  experienceYears: Number(profile.experienceYears || 0),
});

module.exports = { toEngineOpportunity, toEngineStudent };
