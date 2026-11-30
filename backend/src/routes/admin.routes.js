// src/routes/admin.routes.js
const express = require('express');
const controller = require('../controllers/adminController');
const feedbackController = require('../controllers/feedbackController');
const { authenticate, requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { applicationIdSchema, adminApplicationStatusSchema, adminReviewSchema } = require('../validators/student.validators');
const {
  studentsQuerySchema,
  applicationsQuerySchema,
  progressQuerySchema,
  analyticsQuerySchema,
} = require('../validators/admin.validators');

const router = express.Router();

// Admin APIs are mounted behind a database-backed role check.
router.use(authenticate, requireAdmin);

router.get('/dashboard', asyncHandler(controller.dashboard));
router.get('/students', validate(studentsQuerySchema), asyncHandler(controller.students));
router.get('/applications', validate(applicationsQuerySchema), asyncHandler(controller.applications));
router.patch(
  '/applications/:id',
  validate(applicationIdSchema),
  validate(adminApplicationStatusSchema),
  asyncHandler(controller.updateApplicationStatus),
);

// Module 5B: opportunity analytics and student-reported progress review.
router.get('/analytics/opportunities', validate(analyticsQuerySchema), asyncHandler(controller.analytics));
router.get('/progress', validate(progressQuerySchema), asyncHandler(controller.progress));
router.post(
  '/progress/:id/review',
  validate(applicationIdSchema),
  validate(adminReviewSchema),
  asyncHandler(controller.reviewProgress),
);

// Module 7A/8A: feedback analytics and the optional Python text analysis.
router.get('/feedback', asyncHandler(feedbackController.adminAnalytics));
router.get('/feedback/analysis', asyncHandler(feedbackController.adminAnalysis));

module.exports = router;
