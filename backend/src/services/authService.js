// src/services/authService.js
const { pool, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { signAccessToken } = require('../utils/jwt');
const { hashPassword, verifyPassword, getDummyHash } = require('../utils/password');
const { mapUser } = require('../utils/mappers');

const publicUser = row => ({
  id: Number(row.id),
  name: row.name,
  email: row.email,
  role: row.role,
});

async function register({ name, email, password }) {
  try {
    const user = await withTransaction(async connection => {
      const [existing] = await connection.query('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
      if (existing.length) {
        throw ApiError.conflict('An account with this email already exists.', 'EMAIL_IN_USE');
      }

      const passwordHash = await hashPassword(password);
      // The role is always "student"; it is never taken from the request body.
      const [result] = await connection.query(
        `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'student')`,
        [name, email, passwordHash],
      );
      const userId = Number(result.insertId);

      await connection.query(
        `INSERT INTO student_profiles (user_id, city, district, education_level) VALUES (?, ?, ?, ?)`,
        [userId, 'Quetta', 'Quetta', 'Intermediate'],
      );

      await connection.query(
        `INSERT INTO notifications (student_id, title, body, type, link)
         VALUES (?, ?, ?, 'info', ?)`,
        [
          userId,
          'Welcome to Raah-E-Youth Portal',
          'Add your education and skills to unlock eligibility checks and better matches.',
          '/student/profile',
        ],
      );

      return { id: userId, name, email, role: 'student' };
    });

    return { token: signAccessToken(user), user };
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw ApiError.conflict('An account with this email already exists.', 'EMAIL_IN_USE');
    }
    throw error;
  }
}

async function login({ email, password }) {
  const [rows] = await pool.query(
    'SELECT id, name, email, password_hash, role, is_active FROM users WHERE email = ? LIMIT 1',
    [email],
  );
  const account = rows[0];

  if (!account) {
    // Burn the same amount of time as a real comparison so response timing does
    // not reveal whether the email exists.
    await verifyPassword(password, await getDummyHash());
    throw ApiError.unauthorized('Email or password is incorrect.', 'INVALID_CREDENTIALS');
  }

  if (!account.is_active) {
    throw ApiError.forbidden('This account has been disabled.', 'ACCOUNT_DISABLED');
  }

  const passwordMatches = await verifyPassword(password, account.password_hash);
  if (!passwordMatches) {
    throw ApiError.unauthorized('Email or password is incorrect.', 'INVALID_CREDENTIALS');
  }

  await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [account.id]);

  const user = publicUser(account);
  return { token: signAccessToken(user), user };
}

async function getCurrentUser(userId) {
  const [rows] = await pool.query(
    'SELECT id, name, email, role, created_at, last_login_at FROM users WHERE id = ? LIMIT 1',
    [userId],
  );
  if (!rows.length) throw ApiError.unauthorized('This account no longer exists.');

  const user = mapUser(rows[0]);
  user.lastLoginAt = rows[0].last_login_at || null;
  return user;
}

async function changePassword(userId, currentPassword, newPassword) {
  const [rows] = await pool.query('SELECT password_hash FROM users WHERE id = ? LIMIT 1', [userId]);
  if (!rows.length) throw ApiError.unauthorized('This account no longer exists.');

  const matches = await verifyPassword(currentPassword, rows[0].password_hash);
  if (!matches) throw ApiError.badRequest('Current password is incorrect.', 'INVALID_PASSWORD');

  const passwordHash = await hashPassword(newPassword);
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, userId]);
}

module.exports = { register, login, getCurrentUser, changePassword };
