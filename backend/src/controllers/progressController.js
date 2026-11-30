// src/controllers/progressController.js
const progressService = require('../services/progressService');

async function list(req, res) {
  res.json(await progressService.list(req.user.id));
}

async function get(req, res) {
  res.json(await progressService.get(req.user.id, Number(req.params.id)));
}

async function prepare(req, res) {
  const progress = await progressService.prepare(req.user.id, Number(req.params.id));
  res.locals.successMessage = 'Preparation started.';
  res.status(201).json(progress);
}

async function update(req, res) {
  const progress = await progressService.updateStatus(req.user.id, Number(req.params.id), req.body);
  res.locals.successMessage = 'Progress updated.';
  res.json(progress);
}

async function redirect(req, res) {
  const progress = await progressService.recordRedirect(req.user.id, Number(req.params.id));
  res.json(progress);
}

async function confirm(req, res) {
  const progress = await progressService.confirmSubmission(req.user.id, Number(req.params.id), req.body);
  res.locals.successMessage = 'Your external application has been recorded.';
  res.json(progress);
}

async function history(req, res) {
  res.json(await progressService.history(req.user.id, Number(req.params.id)));
}

module.exports = { list, get, prepare, update, redirect, confirm, history };
