// src/utils/jwt.js
const jwt = require('jsonwebtoken');
const env = require('../config/env');

function signAccessToken(user) {
  // Only the user id is placed in the token. Role and status are always
  // loaded from the database on each request.
  return jwt.sign({}, env.JWT_SECRET, {
    subject: String(user.id),
    expiresIn: env.JWT_EXPIRES_IN,
    issuer: 'raahnumah-api',
    audience: 'raahnumah-web',
  });
}

function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_SECRET, {
    issuer: 'raahnumah-api',
    audience: 'raahnumah-web',
  });
}

module.exports = { signAccessToken, verifyAccessToken };
