// src/middleware/validate.js
const { ZodError } = require('zod');
const ApiError = require('../utils/ApiError');

/**
 * Validates { body, params, query } against a Zod schema.
 * Parsed values replace req.body and req.validatedQuery so controllers always
 * receive trimmed/coerced data. Express 5 makes req.query read-only, so the
 * validated query is exposed separately.
 */
const validate = schema => (req, res, next) => {
  try {
    const parsed = schema.parse({
      body: req.body,
      params: req.params,
      query: req.query,
    });

    if (parsed.body !== undefined) req.body = parsed.body;
    if (parsed.query !== undefined) req.validatedQuery = parsed.query;

    next();
  } catch (error) {
    if (error instanceof ZodError) {
      const details = error.issues.map(issue => ({
        field: issue.path.filter(part => part !== 'body' && part !== 'query' && part !== 'params').join('.') || 'request',
        message: issue.message,
      }));
      return next(ApiError.unprocessable('Some fields are invalid. Please check the highlighted values.', 'VALIDATION_ERROR', details));
    }
    return next(error);
  }
};

module.exports = validate;
