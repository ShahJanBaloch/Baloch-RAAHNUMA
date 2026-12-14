// src/controllers/opportunityController.js
const opportunityService = require('../services/opportunityService');
const recommendationService = require('../services/recommendationService');

async function list(req, res) {
  const { items, total, page, limit } = await opportunityService.list(
    req.validatedQuery || {},
    req.user,
  );
  let decorated = items;
  if (req.user?.role === 'student') {
    try {
      decorated = await recommendationService.labelItems(req.user.id, items);
    } catch (error) {
      if (!(error.statusCode >= 502 && String(error.code || '').startsWith('INTELLIGENCE_'))) throw error;
      console.warn('[opportunities] intelligence labels unavailable; returning listings:', error.code);
    }
  }
  res.set('X-Total-Count', String(total));
  res.set('X-Page', String(page));
  res.set('X-Page-Size', String(limit));
  res.json(decorated);
}

async function getById(req, res) {
  const opportunity = await opportunityService.getById(Number(req.params.id), req.user);
  await opportunityService.recordView(opportunity.id, req.user?.id, req.user?.role || 'public');
  if (req.user?.role === 'student') {
    const labels = await recommendationService.labels(req.user.id);
    const eligibilityLabel = recommendationService.labelFor(labels.map.get(opportunity.id), labels.ready);
    return res.json({ ...opportunity, eligibilityLabel });
  }
  res.json(opportunity);
}

async function create(req, res) {
  const opportunity = await opportunityService.create(req.body, req.user.id);
  res.locals.successMessage = 'Opportunity created successfully.';
  res.status(201).json(opportunity);
}

async function update(req, res) {
  res.locals.successMessage = 'Opportunity updated successfully.';
  res.json(await opportunityService.update(Number(req.params.id), req.body, req.user.id));
}

async function setStatus(req, res) {
  res.locals.successMessage = `Opportunity status changed to ${req.body.status}.`;
  res.json(await opportunityService.setStatus(Number(req.params.id), req.body.status));
}

async function setVerification(req, res) {
  res.locals.successMessage = `Verification status changed to ${req.body.status}.`;
  res.json(await opportunityService.setVerification(Number(req.params.id), req.body, req.user.id));
}

async function remove(req, res) {
  await opportunityService.remove(Number(req.params.id));
  res.locals.successMessage = 'Opportunity deleted successfully.';
  res.json({ ok: true });
}

async function listSources(req, res) {
  res.json(await opportunityService.listSources());
}

async function setSourceVerified(req, res) {
  res.locals.successMessage = req.body.verified ? 'Source marked as verified.' : 'Source marked as unverified.';
  res.json(await opportunityService.setSourceVerified(req.params.id, req.body.verified, req.user.id));
}

module.exports = {
  list,
  getById,
  create,
  update,
  setStatus,
  setVerification,
  remove,
  listSources,
  setSourceVerified,
};
