// src/validators/intelligence.validators.js
const { z } = require('./common');

// Nested engine payloads are validated strictly by the Python service. The
// Node boundary still checks the shape and limits it forwards, so malformed
// or oversized requests never reach the upstream service.
const engineObject = z.object({}).passthrough();

const stringList = max =>
  z.array(z.string().trim().min(1, 'List items cannot be empty.').max(160)).max(max, `Add at most ${max} items.`);

const positiveId = z.coerce.number().int().positive('A valid numeric id is required.');

const eligibilityCheckSchema = z.object({
  body: z
    .object({
      student: engineObject,
      opportunity: engineObject.optional(),
      opportunityId: positiveId.optional(),
    })
    .passthrough()
    .refine(body => body.opportunity !== undefined || body.opportunityId !== undefined, {
      message: 'Provide an opportunity object or opportunityId.',
      path: ['opportunityId'],
    }),
});

const eligibilityBatchSchema = z.object({
  body: z
    .object({
      student: engineObject,
      opportunities: z.array(engineObject).min(1, 'Provide at least one opportunity.').max(50),
    })
    .passthrough(),
});

const matchingSchema = z.object({
  body: z
    .object({
      student: engineObject,
      opportunities: z.array(engineObject).max(200).optional(),
      weights: engineObject.optional(),
      limit: z.coerce.number().int().min(1).max(200).optional(),
      includeIneligible: z.boolean().optional(),
      useTextSimilarity: z.boolean().optional(),
      loadFromBackend: z.boolean().optional(),
    })
    .passthrough()
    .refine(body => (body.opportunities && body.opportunities.length) || body.loadFromBackend, {
      message: 'Provide opportunities or set loadFromBackend to true.',
      path: ['opportunities'],
    }),
});

const checklistSchema = z.object({
  body: z
    .object({
      student: engineObject.optional(),
      opportunity: engineObject.optional(),
      opportunityId: positiveId.optional(),
      completedItems: stringList(100).optional(),
      persistApplicationId: positiveId.optional(),
    })
    .passthrough()
    .refine(body => body.opportunity !== undefined || body.opportunityId !== undefined, {
      message: 'Provide an opportunity object or opportunityId.',
      path: ['opportunityId'],
    }),
});

const skillGapSchema = z.object({
  body: z
    .object({
      studentSkills: stringList(50).optional(),
      requiredSkills: stringList(50).min(1, 'Provide at least one required skill.'),
      preferredCareerField: z.string().trim().max(120).optional(),
      opportunityTitle: z.string().trim().max(200).optional(),
    })
    .passthrough(),
});

module.exports = {
  eligibilityCheckSchema,
  eligibilityBatchSchema,
  matchingSchema,
  checklistSchema,
  skillGapSchema,
};