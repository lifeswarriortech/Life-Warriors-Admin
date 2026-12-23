'use strict';

const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const env = require('../config/env');

function buildHelmet() {
  const analyticsOrigins = [];
  if (env.ANALYTICS_SCRIPT_URL) {
    try {
      analyticsOrigins.push(new URL(env.ANALYTICS_SCRIPT_URL).origin);
    } catch {
      // Ignore malformed optional analytics URL.
    }
  }

  return helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          'https://challenges.cloudflare.com',
          ...analyticsOrigins,
        ],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'https://res.cloudinary.com'],
        frameSrc: ["'self'", 'https://challenges.cloudflare.com'],
        connectSrc: ["'self'", 'https://challenges.cloudflare.com', ...analyticsOrigins],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        upgradeInsecureRequests: env.ENABLE_HSTS ? [] : null,
      },
    },
    hsts: env.ENABLE_HSTS
      ? { maxAge: 31536000, includeSubDomains: true, preload: true }
      : false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginResourcePolicy: { policy: 'same-origin' },
    crossOriginEmbedderPolicy: false,
  });
}

function permissionsPolicy(req, res, next) {
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()'
  );
  next();
}

function makeLimiter({ windowMs, max, message }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message,
  });
}

const globalLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: 'Too many requests from this IP. Please try again shortly.',
});

const loginLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  max: 12,
  message: 'Too many login attempts. Please wait 15 minutes before trying again.',
});

const bookingLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many booking submissions. Please wait a few minutes and retry.',
});

const slotApiLimiter = makeLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: 'Slot availability rate limit exceeded.',
});

const contactLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many inquiries submitted. Please try again shortly.',
});

/**
 * Strips MongoDB operator keys ($...) and prototype-pollution keys (__proto__, constructor, prototype).
 */
function sanitizeObject(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i += 1) {
      sanitizeObject(obj[i]);
    }
    return obj;
  }

  for (const key of Object.keys(obj)) {
    if (
      key.startsWith('$') ||
      key.includes('.') ||
      key === '__proto__' ||
      key === 'constructor' ||
      key === 'prototype'
    ) {
      delete obj[key];
      continue;
    }
    sanitizeObject(obj[key]);
  }
  return obj;
}

function sanitizeInput(req, res, next) {
  if (req.body) sanitizeObject(req.body);
  if (req.query) sanitizeObject(req.query);
  if (req.params) sanitizeObject(req.params);
  next();
}

module.exports = {
  buildHelmet,
  permissionsPolicy,
  globalLimiter,
  loginLimiter,
  bookingLimiter,
  slotApiLimiter,
  contactLimiter,
  sanitizeInput,
};
