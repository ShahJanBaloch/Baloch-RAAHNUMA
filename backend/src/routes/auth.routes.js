// src/routes/auth.routes.js
const express = require('express');
const controller = require('../controllers/authController');
const { authenticate, optionalAuthenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { registerSchema, loginSchema, changePasswordSchema } = require('../validators/auth.validators');

const router = express.Router();

router.post('/register', authLimiter, validate(registerSchema), asyncHandler(controller.register));
router.post('/login', authLimiter, validate(loginSchema), asyncHandler(controller.login));
router.get('/me', authenticate, asyncHandler(controller.me));
router.post(
  '/change-password',
  authLimiter,
  authenticate,
  validate(changePasswordSchema),
  asyncHandler(controller.changePassword),
);
router.post('/logout', optionalAuthenticate, asyncHandler(controller.logout));

module.exports = router;
