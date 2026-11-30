// src/validators/common.js
const { z } = require('zod');

const CATEGORIES = ['Scholarship', 'Internship', 'Fellowship', 'Training', 'Job', 'Competition'];
const EDUCATION_LEVELS = ['Matric', 'Intermediate', 'Bachelor', 'Master', 'Any'];
const STUDENT_EDUCATION_LEVELS = ['Matric', 'Intermediate', 'Bachelor', 'Master'];
const APPLICATION_STATUSES = ['Draft', 'Submitted', 'Under Review', 'Shortlisted', 'Accepted', 'Rejected', 'Withdrawn'];
const OPPORTUNITY_STATUSES = ['draft', 'published', 'archived'];

const idParam = z.object({
  params: z.object({
    id: z.coerce.number().int().positive('A valid numeric id is required.'),
  }),
});

const nameField = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters.')
  .max(120, 'Name must be 120 characters or fewer.');

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Email is required.')
  .max(191, 'Email must be 191 characters or fewer.')
  .email('Enter a valid email address.');

const passwordField = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password must be 72 characters or fewer.');

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the YYYY-MM-DD date format.')
  .refine(value => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'Enter a valid calendar date.');

const optionalDate = z
  .union([z.literal(''), z.null(), dateOnly])
  .transform(value => (value ? value : null))
  .optional();

const optionalUrl = z
  .union([z.literal(''), z.null(), z.string().trim().url('Enter a valid URL including http:// or https://.')])
  .transform(value => (value ? value : null))
  .optional();

const stringList = z
  .union([
    z.array(z.string().trim().min(1, 'List items cannot be empty.').max(80)).max(50, 'Add at most 50 items.'),
    z.string(),
  ])
  .transform(value => {
    if (Array.isArray(value)) return value.map(item => item.trim()).filter(Boolean);
    return String(value)
      .split(',')
      .map(item => item.trim())
      .filter(Boolean)
      .slice(0, 50);
  })
  .optional();

const booleanQuery = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform(value => value === true || value === 'true')
  .optional();

const shortText = (max, label) => z.string().trim().max(max, `${label} must be ${max} characters or fewer.`);

module.exports = {
  z,
  CATEGORIES,
  EDUCATION_LEVELS,
  STUDENT_EDUCATION_LEVELS,
  APPLICATION_STATUSES,
  OPPORTUNITY_STATUSES,
  idParam,
  nameField,
  emailField,
  passwordField,
  dateOnly,
  optionalDate,
  optionalUrl,
  stringList,
  booleanQuery,
  shortText,
};
