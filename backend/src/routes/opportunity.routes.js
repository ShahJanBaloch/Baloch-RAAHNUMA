// src/routes/opportunity.routes.js
const express = require('express');
const controller = require('../controllers/opportunityController');
const { authenticate, optionalAuthenticate, requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const {
  createOpportunitySchema,
  updateOpportunitySchema,
  statusSchema,
  verificationSchema,
  listQuerySchema,
  opportunityIdSchema,
} = require('../validators/opportunity.validators');

const router = express.Router();

// Public. Signed-in admins see drafts as well as published listings.
router.get('/', optionalAuthenticate, validate(listQuerySchema), asyncHandler(controller.list));
router.get('/:id', optionalAuthenticate, validate(opportunityIdSchema), asyncHandler(controller.getById));

// Admin only.
router.post('/', authenticate, requireAdmin, validate(createOpportunitySchema), asyncHandler(controller.create));
router.put(
  '/:id',
  authenticate,
  requireAdmin,
  validate(opportunityIdSchema),
  validate(updateOpportunitySchema),
  asyncHandler(controller.update),
);
router.patch(
  '/:id/status',
  authenticate,
  requireAdmin,
  validate(opportunityIdSchema),
  validate(statusSchema),
  asyncHandler(controller.setStatus),
);
// Admin review workflow: pending_review -> verified | rejected | expired.
// Marking `verified` requires the original source URL and the date it was checked.
router.patch(
  '/:id/verification',
  authenticate,
  requireAdmin,
  validate(opportunityIdSchema),
  validate(verificationSchema),
  asyncHandler(controller.setVerification),
);
router.delete('/:id', authenticate, requireAdmin, validate(opportunityIdSchema), asyncHandler(controller.remove));

module.exports = router;
