// src/controllers/discoveryController.js
const dashboardService = require('../services/dashboardService');
const recommendationService = require('../services/recommendationService');

async function dashboard(req, res) {
  res.json(await dashboardService.getDashboard(req.user.id));
}

async function recommendations(req, res) {
  res.json(await recommendationService.getRecommendations(req.user.id));
}

async function eligibility(req, res) {
  res.json(await recommendationService.checkOpportunity(req.user.id, Number(req.params.id)));
}

module.exports = { dashboard, recommendations, eligibility };
