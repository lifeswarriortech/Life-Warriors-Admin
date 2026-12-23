'use strict';

const crypto = require('crypto');

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomToken(length = 4) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

function dateStamp(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function generateReferenceId(prefix = 'LW') {
  return `${prefix}-${dateStamp()}-${randomToken(4)}`;
}

function generateIcsUid(referenceId) {
  return `${referenceId.toLowerCase()}-${crypto.randomBytes(4).toString('hex')}@lifewarriorslimited.com`;
}

module.exports = {
  generateReferenceId,
  generateIcsUid,
};
