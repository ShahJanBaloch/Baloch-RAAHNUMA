// src/controllers/documentController.js
const { pipeline } = require('node:stream/promises');
const documentService = require('../services/documentService');
const ApiError = require('../utils/ApiError');

const safeHeaderName = name => String(name || 'document').replace(/["\\\r\n]/g, '_');

async function list(req, res) {
  res.json(await documentService.list(req.user.id));
}

async function upload(req, res) {
  if (!req.file) throw ApiError.unprocessable('Choose a file to upload.', 'FILE_REQUIRED');
  const document = await documentService.save(req.user.id, {
    documentType: req.body.documentType,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    buffer: req.file.buffer,
  });
  res.locals.successMessage = 'Document saved to your private vault.';
  res.status(201).json(document);
}

async function download(req, res) {
  const file = await documentService.getFile(req.user.id, Number(req.params.id));
  res.set({
    'Content-Type': file.mimeType,
    'Content-Disposition': `attachment; filename="${safeHeaderName(file.fileName)}"`,
    'Cache-Control': 'private, no-store',
  });
  await pipeline(file.stream, res);
}

async function remove(req, res) {
  await documentService.remove(req.user.id, Number(req.params.id));
  res.locals.successMessage = 'Document removed.';
  res.json({ ok: true });
}

module.exports = { list, upload, download, remove };
