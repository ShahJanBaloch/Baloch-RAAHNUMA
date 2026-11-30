// src/validators/opportunity.validators.js
const {
  z,
  CATEGORIES,
  EDUCATION_LEVELS,
  OPPORTUNITY_STATUSES,
  idParam,
  optionalDate,
  optionalUrl,
  stringList,
  booleanQuery,
} = require('./common');

const emptyToUndefined = schema => z.preprocess(value => (value === '' || value === null ? undefined : value), schema);

const optionalText = max =>
  z.union([z.literal(''), z.null(), z.string().trim().max(max)]).transform(value => (value ? value : null)).optional();

const optionalNumber = (min, max) =>
  z
    .union([z.literal(''), z.null(), z.coerce.number().min(min).max(max)])
    .transform(value => (value === '' || value === null || value === undefined ? null : Number(value)))
    .optional();

const eligibilityBody = z.object({
  minCgpa: optionalNumber(0, 4),
  minPercentage: optionalNumber(0, 100),
  minAge: optionalNumber(10, 80),
  maxAge: optionalNumber(14, 80),
  gender: z.enum(['Any', 'Male', 'Female']).optional(),
  domicileDistrict: optionalText(120),
  domicileProvince: optionalText(120),
  eligibleProvinces: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  requiredProgrammes: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
  semesterMin: optionalNumber(1, 12),
  semesterMax: optionalNumber(1, 12),
  requiresCnic: z.boolean().optional(),
  requiresDomicile: z.boolean().optional(),
  otherRequirements: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(160),
        description: optionalText(500),
      }),
    )
    .max(30)
    .optional(),
});

const documentsBody = z
  .array(
    z.object({
      name: z.string().trim().min(1, 'Document name is required.').max(150),
      mandatory: z.boolean().optional(),
      notes: optionalText(255),
    }),
  )
  .max(30)
  .optional();

const opportunityBody = {
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(200, 'Title must be 200 characters or fewer.'),
  organization: z
    .string()
    .trim()
    .min(2, 'Organization must be at least 2 characters.')
    .max(200, 'Organization must be 200 characters or fewer.'),
  description: z
    .string()
    .trim()
    .min(20, 'Description must be at least 20 characters.')
    .max(5000, 'Description must be 5000 characters or fewer.'),
  category: z.enum(CATEGORIES),
  location: z.string().trim().min(2, 'Location is required.').max(200, 'Location must be 200 characters or fewer.'),
  province: optionalText(120),
  district: z.string().trim().max(120, 'District must be 120 characters or fewer.').optional(),
  deadline: optionalDate,
  opensAt: optionalDate,
  requiredSkills: stringList,
  tags: stringList,
  education: z.enum(EDUCATION_LEVELS).optional(),
  minExperienceYears: z.coerce.number().int().min(0).max(40).optional(),
  sourceId: z.string().trim().max(40).optional(),
  sourceUrl: optionalUrl,
  applicationUrl: optionalUrl,
  applicationProcedure: optionalText(5000),
  sourceVerified: z.boolean().optional(),
  featured: z.boolean().optional(),
  status: z.enum(OPPORTUNITY_STATUSES).optional(),
  postedAt: optionalDate,
  eligibility: eligibilityBody.optional(),
  documents: documentsBody,
};

const createOpportunitySchema = z.object({
  body: z.object(opportunityBody),
});

const updateOpportunitySchema = z.object({
  body: z
    .object({
      ...opportunityBody,
      title: opportunityBody.title.optional(),
      organization: opportunityBody.organization.optional(),
      description: opportunityBody.description.optional(),
      category: opportunityBody.category.optional(),
      location: opportunityBody.location.optional(),
    })
    .refine(body => Object.keys(body).length > 0, { message: 'Provide at least one field to update.' }),
});

const statusSchema = z.object({
  body: z.object({
    status: z.enum(OPPORTUNITY_STATUSES),
  }),
});

const VERIFICATION_STATUSES = ['unverified', 'pending_review', 'verified', 'rejected', 'expired'];

const verificationSchema = z.object({
  body: z.object({
    status: z.enum(VERIFICATION_STATUSES),
    sourceUrl: optionalUrl,
    sourceCheckedOn: optionalDate,
    note: z.string().trim().max(500, 'Note must be 500 characters or fewer.').optional(),
  }),
});

const listQuerySchema = z.object({
  query: z.object({
    search: z.string().trim().max(100).optional(),
    category: emptyToUndefined(z.enum(CATEGORIES).optional()),
    province: z.string().trim().max(120).optional(),
    district: z.string().trim().max(120).optional(),
    organization: z.string().trim().max(200).optional(),
    programme: z.string().trim().max(120).optional(),
    education: emptyToUndefined(z.enum(EDUCATION_LEVELS).optional()),
    verificationStatus: emptyToUndefined(
      z.enum(['unverified', 'pending_review', 'verified', 'rejected', 'expired']).optional(),
    ),
    deadline: emptyToUndefined(z.enum(['upcoming', 'expired', 'none', 'open', 'closed']).optional()),
    deadlineBefore: emptyToUndefined(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD.').optional()),
    deadlineAfter: emptyToUndefined(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD.').optional()),
    featured: booleanQuery,
    status: emptyToUndefined(z.enum(['published', 'draft', 'archived', 'all']).optional()),
    sort: emptyToUndefined(z.enum(['relevance', 'deadline', 'newest', 'title', 'category']).optional()),
    recentlyAdded: booleanQuery,
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(100),
  }),
});

const opportunityIdSchema = idParam;

const sourceIdSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1).max(40),
  }),
});

const sourceVerifiedSchema = z.object({
  body: z.object({ verified: z.boolean() }),
});

module.exports = {
  createOpportunitySchema,
  updateOpportunitySchema,
  statusSchema,
  verificationSchema,
  listQuerySchema,
  opportunityIdSchema,
  sourceIdSchema,
  sourceVerifiedSchema,
};
