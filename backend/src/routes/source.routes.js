// src/routes/source.routes.js
const express = require('express');
const controller = require('../controllers/opportunityController');
const { authenticate, requireAdmin } = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { sourceIdSchema, sourceVerifiedSchema } = require('../validators/opportunity.validators');

const router = express.Router();

router.get('/', asyncHandler(controller.listSources));
router.patch(
  '/:id',
  authenticate,
  requireAdmin,
  validate(sourceIdSchema),
  validate(sourceVerifiedSchema),
  asyncHandler(controller.setSourceVerified),
);

module.exports = router;
