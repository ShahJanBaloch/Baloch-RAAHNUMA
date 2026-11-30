// src/validators/admin.validators.js
const { z, APPLICATION_STATUSES, STUDENT_EDUCATION_LEVELS } = require('./common');

const emptyToUndefined = schema => z.preprocess(value => (value === '' || value === null ? undefined : value), schema);

const studentsQuerySchema = z.object({
  query: z.object({
    search: z.string().trim().max(100).optional(),
    district: z.string().trim().max(120).optional(),
    education: emptyToUndefined(z.enum(STUDENT_EDUCATION_LEVELS).optional()),
  }),
});

const applicationsQuerySchema = z.object({
  query: z.object({
    search: z.string().trim().max(100).optional(),
    status: emptyToUndefined(z.enum(APPLICATION_STATUSES).optional()),
  }),
});

const progressQuerySchema = z.object({
  query: z.object({
    status: emptyToUndefined(
      z
        .enum([
          'NOT_STARTED',
          'PREPARING_DOCUMENTS',
          'READY_TO_APPLY',
          'APPLYING_ON_OFFICIAL_PORTAL',
          'APPLIED_EXTERNALLY',
          'UNDER_OFFICIAL_REVIEW',
          'SHORTLISTED',
          'SELECTED',
          'NOT_SELECTED',
          'WAITING_LIST',
          'WITHDRAWN',
        ])
        .optional(),
    ),
    opportunityId: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(200).default(100),
  }),
});

const analyticsQuerySchema = z.object({
  query: z.object({
    status: emptyToUndefined(z.enum(['draft', 'published', 'archived']).optional()),
    limit: z.coerce.number().int().min(1).max(200).default(50),
  }),
});

module.exports = { studentsQuerySchema, applicationsQuerySchema, progressQuerySchema, analyticsQuerySchema };
