const express = require('express');
const controller = require('../controllers/feedbackController');
const { optionalAuthenticate, authenticate, requireStudent } = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { feedbackSchema } = require('../validators/feedback.validators');

const router = express.Router();

// Signed-in students are linked to their own entries; anonymous submissions are
// accepted so participation stays voluntary.
router.post('/', optionalAuthenticate, validate(feedbackSchema), asyncHandler(controller.submit));
router.get('/my', authenticate, requireStudent, asyncHandler(controller.my));

module.exports = router;
