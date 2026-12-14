// src/validators/student.validators.js
const {
  z,
  idParam,
  nameField,
  emailField,
  stringList,
  STUDENT_EDUCATION_LEVELS,
  APPLICATION_STATUSES,
} = require('./common');

const nullableNumber = schema =>
  z.preprocess(value => (value === '' || value === null ? null : value), schema.nullable()).optional();

const profileBody = z
  .object({
    name: nameField.optional(),
    email: emailField.optional(),
    phone: z
      .string()
      .trim()
      .max(30, 'Phone must be 30 characters or fewer.')
      .regex(/^[0-9+()\s-]*$/, 'Enter a valid phone number.')
      .optional(),
    city: z.string().trim().max(120).optional(),
    province: z.string().trim().max(120).optional(),
    district: z.string().trim().max(120).optional(),
    education: z.enum(STUDENT_EDUCATION_LEVELS, { message: 'Choose a valid education level.' }).optional(),
    fieldOfStudy: z.string().trim().max(160).optional(),
    degreeProgramme: z.string().trim().max(160).optional(),
    semester: nullableNumber(z.coerce.number().int().min(1).max(12)),
    cgpa: nullableNumber(z.coerce.number().min(0).max(10)),
    cgpaScale: z.coerce.number().min(1).max(10).optional(),
    gender: z.enum(['Male', 'Female']).nullable().optional(),
    hasCnic: z.boolean().nullable().optional(),
    domicileDistrict: z.string().trim().max(120).optional(),
    domicileProvince: z.string().trim().max(120).optional(),
    nationality: z.string().trim().max(80).optional(),
    graduationStatus: z.enum(['Studying', 'Graduated', 'Not Applicable']).nullable().optional(),
    institution: z.string().trim().max(160).optional(),
    graduationYear: z.coerce.number().int().min(1950).max(2100).nullable().optional(),
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the YYYY-MM-DD date format.')
      .nullable()
      .optional(),
    experienceYears: z.coerce.number().int().min(0).max(60).optional(),
    bio: z.string().trim().max(1000, 'Bio must be 1000 characters or fewer.').optional(),
    skills: stringList,
    interests: stringList,
  })
  .refine(body => Object.keys(body).length > 0, { message: 'Provide at least one field to update.' });

const updateProfileSchema = z.object({ body: profileBody });

const updateSkillsSchema = z.object({
  body: z
    .object({
      skills: stringList,
      interests: stringList,
    })
    .refine(body => body.skills !== undefined || body.interests !== undefined, {
      message: 'Provide skills or interests to update.',
    }),
});

const settingsSchema = z.object({
  body: z
    .object({
      emailUpdates: z.boolean().optional(),
      deadlineReminders: z.boolean().optional(),
      weeklyDigest: z.boolean().optional(),
      smsAlerts: z.boolean().optional(),
    })
    .refine(body => Object.keys(body).length > 0, { message: 'Provide at least one setting.' }),
});

const createApplicationSchema = z.object({
  body: z.object({
    opportunityId: z.coerce.number().int().positive('A valid opportunity id is required.'),
  }),
});

const checklistMap = z
  .record(z.string().trim().min(1).max(80), z.boolean())
  .refine(map => Object.keys(map).length <= 20, { message: 'A checklist can have at most 20 items.' });

const updateApplicationSchema = z.object({
  body: z
    .object({
      status: z.enum(['Submitted', 'Withdrawn'], {
        message: `Students may only set the status to Submitted or Withdrawn.`,
      }).optional(),
      notes: z.string().trim().max(2000, 'Notes must be 2000 characters or fewer.').optional(),
      checklist: checklistMap.optional(),
    })
    .refine(body => Object.keys(body).length > 0, { message: 'Provide at least one field to update.' }),
});

const saveChecklistSchema = z.object({
  body: z.object({
    items: z
      .array(
        z.object({
          documentType: z
            .string()
            .trim()
            .min(2, 'Document names must be at least 2 characters.')
            .max(80, 'Document names must be 80 characters or fewer.'),
          required: z.boolean().optional().default(true),
          completed: z.boolean().optional().default(false),
        }),
      )
      .min(1, 'Add at least one checklist item.')
      .max(30, 'A checklist can have at most 30 items.'),
  }),
});

const eligibilitySchema = z.object({
  body: z.object({
    opportunityId: z.coerce.number().int().positive('A valid opportunity id is required.'),
    answers: z.object({
      education: z.enum(STUDENT_EDUCATION_LEVELS, { message: 'Choose a valid education level.' }),
      experienceYears: z.coerce.number().min(0).max(60).default(0),
      skills: stringList,
    }),
  }),
});

const applicationIdSchema = idParam;

const PROGRESS_STATUSES = [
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
];

const progressStatusSchema = z.object({
  body: z.object({
    status: z.enum(PROGRESS_STATUSES, { message: 'Choose a valid progress status.' }),
    note: z.string().trim().max(500, 'Note must be 500 characters or fewer.').optional(),
  }),
});

const confirmSubmissionSchema = z.object({
  body: z.object({
    externalReference: z.string().trim().max(120).optional(),
    submittedOn: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the YYYY-MM-DD date format.')
      .nullable()
      .optional(),
    evidenceDocumentId: z.coerce.number().int().positive().nullable().optional(),
    notes: z.string().trim().max(2000, 'Notes must be 2000 characters or fewer.').optional(),
  }),
});

const documentTypeSchema = z.object({
  body: z.object({
    documentType: z
      .string()
      .trim()
      .min(2, 'Document type must be at least 2 characters.')
      .max(80, 'Document type must be 80 characters or fewer.'),
  }),
});

const adminReviewSchema = z.object({
  body: z.object({
    note: z.string().trim().min(3, 'Add a short review note.').max(500, 'Note must be 500 characters or fewer.'),
  }),
});

const adminApplicationStatusSchema = z.object({
  body: z.object({
    status: z.enum(APPLICATION_STATUSES, { message: 'Choose a valid application status.' }),
  }),
});

module.exports = {
  updateProfileSchema,
  updateSkillsSchema,
  settingsSchema,
  createApplicationSchema,
  updateApplicationSchema,
  saveChecklistSchema,
  eligibilitySchema,
  applicationIdSchema,
  adminApplicationStatusSchema,
  PROGRESS_STATUSES,
  progressStatusSchema,
  confirmSubmissionSchema,
  documentTypeSchema,
  adminReviewSchema,
};
