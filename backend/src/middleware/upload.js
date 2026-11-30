// src/middleware/upload.js
// Memory storage keeps the raw bytes out of the public filesystem until the
// service has validated type and size and written a private copy.
const multer = require('multer');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.DOCUMENT_MAX_BYTES, files: 1 },
});

function singleFile(field = 'file') {
  return (req, res, next) => {
    upload.single(field)(req, res, error => {
      if (!error) return next();
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(
          ApiError.unprocessable(
            `Files must be ${Math.floor(env.DOCUMENT_MAX_BYTES / 1024)} KB or smaller.`,
            'DOCUMENT_TOO_LARGE',
          ),
        );
      }
      return next(ApiError.unprocessable('The file upload could not be processed.', 'UPLOAD_FAILED'));
    });
  };
}

module.exports = { singleFile };
