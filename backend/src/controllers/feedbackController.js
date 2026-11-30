const feedbackService = require('../services/feedbackService');
const intelligenceService = require('../services/intelligenceService');

async function submit(req, res) {
  const entry = await feedbackService.create(req.user?.id, req.body);
  res.locals.successMessage = 'Thank you — your feedback was recorded.';
  res.status(201).json(entry);
}

async function my(req, res) {
  res.json(await feedbackService.getMine(req.user.id));
}

async function adminAnalytics(req, res) {
  res.json(await feedbackService.getAnalytics());
}

async function adminAnalysis(req, res) {
  const payload = await feedbackService.getAnalysisPayload();
  const upstream = await intelligenceService.analyzeFeedback(payload);
  res.json(upstream.data);
}

module.exports = { submit, my, adminAnalytics, adminAnalysis };
