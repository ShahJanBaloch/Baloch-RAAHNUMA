// src/controllers/studentController.js
const studentService = require('../services/studentService');

async function getProfile(req, res) {
  res.json(await studentService.getProfile(req.user.id));
}

async function updateProfile(req, res) {
  res.locals.successMessage = 'Profile updated successfully.';
  res.json(await studentService.updateProfile(req.user.id, req.body));
}

async function updateSkills(req, res) {
  res.locals.successMessage = 'Skills and interests updated successfully.';
  res.json(await studentService.updateSkills(req.user.id, req.body));
}

async function getDashboard(req, res) {
  res.json(await studentService.getDashboard(req.user.id));
}

async function getApplications(req, res) {
  res.json(await studentService.getApplications(req.user.id));
}

async function getApplication(req, res) {
  res.json(await studentService.getApplication(req.user.id, Number(req.params.id)));
}

async function createApplication(req, res) {
  const application = await studentService.createApplication(req.user.id, req.body.opportunityId);
  res.locals.successMessage = application.alreadyApplied
    ? 'This application is already being tracked.'
    : 'Application tracking started.';
  res.status(application.alreadyApplied ? 200 : 201).json(application);
}

async function updateApplication(req, res) {
  res.locals.successMessage = 'Application updated successfully.';
  res.json(await studentService.updateApplication(req.user.id, Number(req.params.id), req.body));
}

async function getChecklist(req, res) {
  res.json(await studentService.getChecklist(req.user.id, Number(req.params.id)));
}

async function saveChecklist(req, res) {
  const application = await studentService.saveChecklist(req.user.id, Number(req.params.id), req.body.items);
  res.locals.successMessage = 'Checklist saved.';
  res.json(application);
}

async function getSaved(req, res) {
  res.json(await studentService.getSavedIds(req.user.id));
}

async function toggleSaved(req, res) {
  res.locals.successMessage = 'Saved opportunities updated.';
  res.json(await studentService.toggleSaved(req.user.id, Number(req.params.id)));
}

async function clearSaved(req, res) {
  res.locals.successMessage = 'Saved opportunities cleared.';
  res.json(await studentService.clearSaved(req.user.id));
}

async function getNotifications(req, res) {
  res.json(await studentService.getNotifications(req.user.id));
}

async function markNotificationRead(req, res) {
  res.locals.successMessage = 'Notification marked as read.';
  res.json(await studentService.markNotificationRead(req.user.id, Number(req.params.id)));
}

async function markAllNotificationsRead(req, res) {
  res.locals.successMessage = 'All notifications marked as read.';
  res.json(await studentService.markAllNotificationsRead(req.user.id));
}

async function getSettings(req, res) {
  res.json(await studentService.getSettings(req.user.id));
}

async function saveSettings(req, res) {
  res.locals.successMessage = 'Notification settings saved.';
  res.json(await studentService.saveSettings(req.user.id, req.body));
}

async function submitEligibility(req, res) {
  res.json(await studentService.submitEligibility(req.user.id, req.body));
}

async function getSkillGap(req, res) {
  res.json(await studentService.getSkillGap(req.user.id));
}

module.exports = {
  getProfile,
  updateProfile,
  updateSkills,
  getDashboard,
  getApplications,
  getApplication,
  createApplication,
  updateApplication,
  getChecklist,
  saveChecklist,
  getSaved,
  toggleSaved,
  clearSaved,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getSettings,
  saveSettings,
  submitEligibility,
  getSkillGap,
};
