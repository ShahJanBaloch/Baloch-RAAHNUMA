// src/routes/index.js
const express = require('express');
const authRoutes = require('./auth.routes');
const studentRoutes = require('./student.routes');
const opportunityRoutes = require('./opportunity.routes');
const sourceRoutes = require('./source.routes');
const adminRoutes = require('./admin.routes');
const intelligenceRoutes = require('./intelligence.routes');
const feedbackRoutes = require('./feedback.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/student', studentRoutes);
router.use('/opportunities', opportunityRoutes);
router.use('/sources', sourceRoutes);
router.use('/admin', adminRoutes);
router.use('/intelligence', intelligenceRoutes);
router.use('/feedback', feedbackRoutes);

module.exports = router;
