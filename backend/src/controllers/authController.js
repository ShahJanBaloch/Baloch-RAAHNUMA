// src/controllers/authController.js
const authService = require('../services/authService');

async function register(req, res) {
  const result = await authService.register(req.body);
  res.locals.successMessage = 'Account created successfully.';
  res.status(201).json(result);
}

async function login(req, res) {
  const result = await authService.login(req.body);
  res.locals.successMessage = 'Login successful.';
  res.json(result);
}

async function me(req, res) {
  res.json(await authService.getCurrentUser(req.user.id));
}

async function changePassword(req, res) {
  await authService.changePassword(req.user.id, req.body.currentPassword, req.body.newPassword);
  res.locals.successMessage = 'Password updated successfully.';
  res.json({ ok: true });
}

// JWTs are stateless: logout is completed on the client by discarding the
// token. The endpoint exists so the frontend has a single place to call.
async function logout(req, res) {
  res.locals.successMessage = 'Signed out successfully.';
  res.json({ ok: true });
}

module.exports = { register, login, me, changePassword, logout };
