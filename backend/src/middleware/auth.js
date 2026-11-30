// src/middleware/auth.js
const { pool } = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyAccessToken } = require('../utils/jwt');

/**
 * Verifies the Bearer token, then reloads the account from MySQL.
 * The role and active flag always come from the database - never from the
 * token or the request body - so a forged role has no effect.
 */
const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');

  if (!token || scheme.toLowerCase() !== 'bearer') {
    throw ApiError.unauthorized('A Bearer token is required to access this resource.');
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw ApiError.unauthorized('Your session is invalid or has expired. Please sign in again.');
  }

  const [rows] = await pool.query(
    'SELECT id, name, email, role, is_active FROM users WHERE id = ? LIMIT 1',
    [payload.sub],
  );
  const account = rows[0];

  if (!account) throw ApiError.unauthorized('This account no longer exists.');
  if (!account.is_active) throw ApiError.forbidden('This account has been disabled.', 'ACCOUNT_DISABLED');

  req.user = {
    id: Number(account.id),
    name: account.name,
    email: account.email,
    role: account.role,
  };

  next();
});

/**
 * For public routes that behave differently for signed-in admins
 * (for example, admins can see draft opportunities). Invalid or missing
 * tokens are treated as anonymous rather than rejected.
 */
const optionalAuthenticate = asyncHandler(async (req, res, next) => {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (!token || scheme.toLowerCase() !== 'bearer') return next();

  try {
    const payload = verifyAccessToken(token);
    const [rows] = await pool.query(
      'SELECT id, name, email, role, is_active FROM users WHERE id = ? LIMIT 1',
      [payload.sub],
    );
    const account = rows[0];
    if (account && account.is_active) {
      req.user = { id: Number(account.id), name: account.name, email: account.email, role: account.role };
    }
  } catch {
    // Anonymous access is allowed on these routes.
  }
  return next();
});

const requireRole = role => (req, res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (req.user.role !== role) {
    const message = role === 'admin' ? 'Admin access is required.' : 'Student access is required.';
    return next(ApiError.forbidden(message, 'FORBIDDEN_ROLE'));
  }
  return next();
};

const requireAdmin = requireRole('admin');
const requireStudent = requireRole('student');

module.exports = { authenticate, optionalAuthenticate, requireRole, requireAdmin, requireStudent };
