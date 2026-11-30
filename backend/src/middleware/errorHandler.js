// src/middleware/errorHandler.js
const ApiError = require('../utils/ApiError');
const env = require('../config/env');

const notFound = (req, res, next) => {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} does not exist.`, 'ROUTE_NOT_FOUND'));
};

const errorHandler = (error, req, res, next) => { // eslint-disable-line no-unused-vars
  let statusCode = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong. Please try again later.';
  let details;

  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    code = error.code;
    message = error.message;
    details = error.details;
  } else if (error.type === 'entity.parse.failed') {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'The request body contains invalid JSON.';
  } else if (error.type === 'entity.too.large') {
    statusCode = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'The request body is too large.';
  } else if (error.code === 'ER_DUP_ENTRY') {
    statusCode = 409;
    code = 'DUPLICATE_RESOURCE';
    message = 'This record already exists.';
  }

  // Log the real cause server-side only. Database errors and stack traces are
  // never sent to the client.
  if (statusCode >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl}`, error);
  }

  const body = { success: false, message, error: { code, message } };
  if (details) body.error.details = details;
  if (!env.IS_PRODUCTION && statusCode >= 500) body.error.stack = error.stack;

  res.status(statusCode).json(body);
};

module.exports = { notFound, errorHandler };
