'use strict';

const nodemailer = require('nodemailer');
const env = require('./env');

let transporterInstance = null;

function getTransporter() {
  if (transporterInstance) return transporterInstance;

  if (env.smtpConfigured) {
    transporterInstance = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER
        ? {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
          }
        : undefined,
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
    });
  } else {
    // Development / staging safe fallback: emits complete email payload to stdout without network I/O.
    transporterInstance = nodemailer.createTransport({
      jsonTransport: true,
    });
  }

  return transporterInstance;
}

async function verifyTransporter() {
  if (!env.smtpConfigured) {
    console.warn('[mailer] SMTP_HOST not set; using jsonTransport console fallback.');
    return false;
  }
  try {
    await getTransporter().verify();
    console.log(`[mailer] SMTP verified (${env.SMTP_HOST}:${env.SMTP_PORT}).`);
    return true;
  } catch (err) {
    console.error('[mailer] SMTP verification failed:', err.message);
    return false;
  }
}

module.exports = {
  getTransporter,
  verifyTransporter,
};
