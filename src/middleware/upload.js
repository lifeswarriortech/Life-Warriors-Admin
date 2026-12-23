'use strict';

const multer = require('multer');
const { ALLOWED_UPLOAD_MIME, UPLOAD_LIMITS } = require('../config/constants');

function hasPdfMagicBytes(buffer) {
  if (!buffer || buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

function hasImageMagicBytes(buffer) {
  if (!buffer || buffer.length < 12) return false;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return true;
  // PNG: 89 50 4E 47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return true;
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return true;
  }
  return false;
}

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: UPLOAD_LIMITS.pdfMaxBytes },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_UPLOAD_MIME.pdf.includes(file.mimetype)) {
      return cb(new Error('Only PDF files (.pdf) are permitted for regulatory documents.'));
    }
    return cb(null, true);
  },
});

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: UPLOAD_LIMITS.imageMaxBytes },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_UPLOAD_MIME.image.includes(file.mimetype)) {
      return cb(new Error('Only JPEG, PNG, or WebP images are permitted.'));
    }
    return cb(null, true);
  },
});

function verifyPdfBuffer(req, res, next) {
  if (!req.file) return next();
  if (!hasPdfMagicBytes(req.file.buffer)) {
    const err = new Error('Uploaded file failed PDF signature verification.');
    err.statusCode = 400;
    return next(err);
  }
  return next();
}

function verifyImageBuffer(req, res, next) {
  if (!req.file) return next();
  if (!hasImageMagicBytes(req.file.buffer)) {
    const err = new Error('Uploaded file failed image signature verification.');
    err.statusCode = 400;
    return next(err);
  }
  return next();
}

const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_UPLOAD_MIME.pdf.includes(file.mimetype)) {
      return cb(new Error('Only PDF resumes (.pdf, max 5 MB) are accepted.'));
    }
    return cb(null, true);
  },
});

module.exports = {
  pdfUpload,
  resumeUpload,
  imageUpload,
  verifyPdfBuffer,
  verifyImageBuffer,
};
