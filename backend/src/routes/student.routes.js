// src/routes/student.routes.js
const express = require('express');
const controller = require('../controllers/studentController');
const discoveryController = require('../controllers/discoveryController');
const documentController = require('../controllers/documentController');
const progressController = require('../controllers/progressController');
const { authenticate, requireStudent } = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { singleFile } = require('../middleware/upload');
const { idParam } = require('../validators/common');
const {
  updateProfileSchema,
  updateSkillsSchema,
  settingsSchema,
  createApplicationSchema,
  updateApplicationSchema,
  saveChecklistSchema,
  eligibilitySchema,
  applicationIdSchema,
  progressStatusSchema,
  confirmSubmissionSchema,
  documentTypeSchema,
} = require('../validators/student.validators');

const router = express.Router();

// Every route below requires a valid token AND the student role, which is
// read from the database by the auth middleware.
router.use(authenticate, requireStudent);

router.get('/profile', asyncHandler(controller.getProfile));
router.put('/profile', validate(updateProfileSchema), asyncHandler(controller.updateProfile));
router.patch('/skills', validate(updateSkillsSchema), asyncHandler(controller.updateSkills));

// Personalised discovery.
router.get('/dashboard', asyncHandler(discoveryController.dashboard));
router.get('/discovery', asyncHandler(discoveryController.dashboard));
router.get('/recommendations', asyncHandler(discoveryController.recommendations));
router.get(
  '/opportunities/:id/eligibility',
  validate(idParam),
  asyncHandler(discoveryController.eligibility),
);

// Private document vault.
router.get('/documents', asyncHandler(documentController.list));
router.post(
  '/documents',
  singleFile('file'),
  validate(documentTypeSchema),
  asyncHandler(documentController.upload),
);
router.get('/documents/:id/file', validate(idParam), asyncHandler(documentController.download));
router.delete('/documents/:id', validate(idParam), asyncHandler(documentController.remove));

// External application progress tracker.
router.get('/progress', asyncHandler(progressController.list));
router.get('/progress/:id/history', validate(idParam), asyncHandler(progressController.history));
router.get('/progress/:id', validate(idParam), asyncHandler(progressController.get));
router.post('/progress/:id/prepare', validate(idParam), asyncHandler(progressController.prepare));
router.patch(
  '/progress/:id',
  validate(idParam),
  validate(progressStatusSchema),
  asyncHandler(progressController.update),
);
router.post('/progress/:id/redirect', validate(idParam), asyncHandler(progressController.redirect));
router.post(
  '/progress/:id/confirm',
  validate(idParam),
  validate(confirmSubmissionSchema),
  asyncHandler(progressController.confirm),
);

router.get('/applications', asyncHandler(controller.getApplications));
router.post('/applications', validate(createApplicationSchema), asyncHandler(controller.createApplication));
router.get('/applications/:id/checklist', validate(applicationIdSchema), asyncHandler(controller.getChecklist));
router.post(
  '/applications/:id/checklist',
  validate(applicationIdSchema),
  validate(saveChecklistSchema),
  asyncHandler(controller.saveChecklist),
);
router.get('/applications/:id', validate(applicationIdSchema), asyncHandler(controller.getApplication));
router.patch(
  '/applications/:id',
  validate(applicationIdSchema),
  validate(updateApplicationSchema),
  asyncHandler(controller.updateApplication),
);

router.get('/saved', asyncHandler(controller.getSaved));
router.post('/saved/:id/toggle', validate(idParam), asyncHandler(controller.toggleSaved));
router.delete('/saved', asyncHandler(controller.clearSaved));

router.get('/notifications', asyncHandler(controller.getNotifications));
router.post('/notifications/read-all', asyncHandler(controller.markAllNotificationsRead));
router.patch('/notifications/:id', validate(idParam), asyncHandler(controller.markNotificationRead));

router.get('/settings', asyncHandler(controller.getSettings));
router.put('/settings', validate(settingsSchema), asyncHandler(controller.saveSettings));

router.post('/eligibility', validate(eligibilitySchema), asyncHandler(controller.submitEligibility));
router.get('/skill-gap', asyncHandler(controller.getSkillGap));

module.exports = router;
