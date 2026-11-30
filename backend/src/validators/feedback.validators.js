const { z } = require('./common');

const rating = field =>
  z.coerce
    .number()
    .int(`${field} must be a whole number.`)
    .min(1, `${field} must be between 1 and 5.`)
    .max(5, `${field} must be between 1 and 5.`);

const feedbackSchema = z.object({
  body: z.object({
    overallRating: rating('Overall rating'),
    findingEase: rating('Ease of finding opportunities'),
    eligibilityClarity: rating('Ease of understanding eligibility'),
    checklistUsefulness: rating('Checklist usefulness'),
    mostUsefulFeature: z.string().trim().min(2, 'Choose the most useful feature.').max(120),
    mainDifficulty: z.string().trim().max(1000, 'Keep this under 1000 characters.').optional().default(''),
    suggestions: z.string().trim().max(1000, 'Keep this under 1000 characters.').optional().default(''),
  }),
});

module.exports = { feedbackSchema };
