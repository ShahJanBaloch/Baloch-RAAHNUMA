// src/controllers/adminController.js
const adminService = require('../services/adminService');
const progressService = require('../services/progressService');

async function dashboard(req, res) {
  res.json(await adminService.getDashboard());
}

async function students(req, res) {
  res.json(await adminService.getStudents(req.validatedQuery || {}));
}

async function applications(req, res) {
  res.json(await adminService.getApplications(req.validatedQuery || {}));
}

async function updateApplicationStatus(req, res) {
  res.locals.successMessage = 'Application status updated successfully.';
  res.json(await adminService.updateApplicationStatus(Number(req.params.id), req.body.status));
}

async function progress(req, res) {
  res.json(await progressService.adminList(req.validatedQuery || {}));
}

async function reviewProgress(req, res) {
  res.locals.successMessage = 'Review note added.';
  res.json(await progressService.adminReview(Number(req.params.id), req.user.id, req.body));
}

async function analytics(req, res) {
  res.json(await adminService.getOpportunityAnalytics(req.validatedQuery || {}));
}

module.exports = {
  dashboard,
  students,
  applications,
  updateApplicationStatus,
  progress,
  reviewProgress,
  analytics,
};
