// src/routes/intelligence.routes.js
const express = require('express');
const controller = require('../controllers/intelligenceController');
const { authenticate, requireStudent } = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const {
  eligibilityCheckSchema,
  eligibilityBatchSchema,
  matchingSchema,
  checklistSchema,
  skillGapSchema,
} = require('../validators/intelligence.validators');

const router = express.Router();

// Browser clients never call the Python service directly. They authenticate
// here as students and Express proxies the request over the internal network.
router.use(authenticate, requireStudent);

router.post(
  '/eligibility/check',
  validate(eligibilityCheckSchema),
  asyncHandler(controller.checkEligibility),
);
router.post(
  '/eligibility/batch',
  validate(eligibilityBatchSchema),
  asyncHandler(controller.checkEligibilityBatch),
);
router.post(
  '/matching/recommend',
  validate(matchingSchema),
  asyncHandler(controller.recommend),
);
router.post(
  '/checklist/generate',
  validate(checklistSchema),
  asyncHandler(controller.generateChecklist),
);
router.post('/skills/analyze', validate(skillGapSchema), asyncHandler(controller.analyzeSkills));

module.exports = router;
