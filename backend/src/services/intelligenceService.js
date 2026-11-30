// src/services/intelligenceService.js
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const BASE_URL = env.INTELLIGENCE_URL.replace(/\/+$/, '');

async function request(path, { body, authorization } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (env.INTELLIGENCE_API_KEY) headers['X-Service-Key'] = env.INTELLIGENCE_API_KEY;
  if (authorization) headers.Authorization = authorization;

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(env.INTELLIGENCE_TIMEOUT_MS),
    });
  } catch (error) {
    // Never surface the internal host, timeout value or fetch internals.
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      throw new ApiError(503, 'The intelligence service did not respond in time.', 'INTELLIGENCE_TIMEOUT');
    }
    console.error('[intelligence] request failed:', error.code || error.message);
    throw new ApiError(503, 'The intelligence service is currently unavailable.', 'INTELLIGENCE_UNAVAILABLE');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError(502, 'The intelligence service returned an unreadable response.', 'INTELLIGENCE_INVALID_RESPONSE');
  }

  if (!response.ok || payload.success === false) {
    // 401/403 from the service mean the service key is misconfigured. That is
    // a server problem, so students must not see a "please sign in" message.
    const clientError = response.status >= 400 && response.status < 500 && ![401, 403].includes(response.status);
    const error = payload.error || {};
    throw new ApiError(
      clientError ? response.status : 502,
      error.message || 'The intelligence service could not process the request.',
      error.code || 'INTELLIGENCE_ERROR',
      error.details,
    );
  }

  return payload;
}

const checkEligibility = body => request('/api/v1/eligibility/check', { body });
const checkEligibilityBatch = body => request('/api/v1/eligibility/batch', { body });
const recommend = body => request('/api/v1/matching/recommend', { body });
const analyzeSkills = body => request('/api/v1/skills/analyze', { body });
const generateChecklist = (body, authorization) =>
  request('/api/v1/checklist/generate', { body, authorization });
const analyzeFeedback = body => request('/api/v1/feedback/analyze', { body });

module.exports = {
  checkEligibility,
  checkEligibilityBatch,
  recommend,
  analyzeSkills,
  generateChecklist,
  analyzeFeedback,
};
