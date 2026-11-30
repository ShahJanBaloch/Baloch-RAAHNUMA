const intelligenceService = require('../services/intelligenceService');
const opportunityService = require('../services/opportunityService');
const { toEngineOpportunity } = require('../utils/enginePayload');

// The browser sends only an opportunity id. Express loads the row (students may
// only see published listings) and forwards the engine-shaped object so the
// Python service stays independent of MySQL and of service credentials.
async function withOpportunity(body) {
  if (body.opportunity || !body.opportunityId) return body;
  const opportunity = await opportunityService.getById(body.opportunityId, { role: 'student' });
  return { ...body, opportunity: toEngineOpportunity(opportunity) };
}

async function checkEligibility(req, res) {
  res.json(await intelligenceService.checkEligibility(await withOpportunity(req.body)));
}

async function checkEligibilityBatch(req, res) {
  res.json(await intelligenceService.checkEligibilityBatch(req.body));
}

async function recommend(req, res) {
  let body = req.body;
  if (!body.opportunities?.length) {
    const { items } = await opportunityService.list(
      { status: 'published', sort: 'newest', limit: 100 },
      { role: 'student' },
    );
    body = { ...body, opportunities: items.map(toEngineOpportunity), loadFromBackend: false };
  }
  res.json(await intelligenceService.recommend(body));
}

async function analyzeSkills(req, res) {
  res.json(await intelligenceService.analyzeSkills(req.body));
}

async function generateChecklist(req, res) {
  // The student's own token is forwarded only for optional checklist
  // persistence; ownership is enforced by the Express checklist endpoint.
  const body = await withOpportunity(req.body);
  res.json(await intelligenceService.generateChecklist(body, req.get('authorization')));
}

module.exports = {
  checkEligibility,
  checkEligibilityBatch,
  recommend,
  analyzeSkills,
  generateChecklist,
};
