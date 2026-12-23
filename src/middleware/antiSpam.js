'use strict';

const crypto = require('crypto');
const env = require('../config/env');
const { verifyChallenge } = require('../services/captchaService');
const { addFlash } = require('../utils/flash');

const MIN_FILL_MS = 2000;
const MAX_FORM_AGE_MS = 2 * 60 * 60 * 1000; // 2 hours

function hashIp(ip = '') {
  return crypto
    .createHmac('sha256', env.CAPTCHA_HMAC_SECRET)
    .update(String(ip || 'unknown'))
    .digest('hex')
    .slice(0, 32);
}

/**
 * Generates an HMAC-signed timestamp token embedded in public forms.
 * Prevents headless bots from instant-POSTing without loading the form first.
 */
function issueFormToken() {
  const ts = String(Date.now());
  const sig = crypto
    .createHmac('sha256', env.CAPTCHA_HMAC_SECRET)
    .update(`form.${ts}`)
    .digest('hex')
    .slice(0, 32);
  return `${ts}.${sig}`;
}

function verifyFormToken(token) {
  if (!token || typeof token !== 'string') return { ok: false, reason: 'missing_token' };
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false, reason: 'invalid_token' };
  const [tsRaw, sig] = parts;
  const ts = Number.parseInt(tsRaw, 10);
  if (Number.isNaN(ts)) return { ok: false, reason: 'invalid_timestamp' };

  const expected = crypto
    .createHmac('sha256', env.CAPTCHA_HMAC_SECRET)
    .update(`form.${tsRaw}`)
    .digest('hex')
    .slice(0, 32);

  const aBuf = Buffer.from(sig, 'utf8');
  const bBuf = Buffer.from(expected, 'utf8');
  if (aBuf.length !== bBuf.length || !crypto.timingSafeEqual(aBuf, bBuf)) {
    return { ok: false, reason: 'bad_signature' };
  }

  const elapsed = Date.now() - ts;
  if (elapsed < MIN_FILL_MS) return { ok: false, reason: 'too_fast' };
  if (elapsed > MAX_FORM_AGE_MS) return { ok: false, reason: 'expired' };
  return { ok: true };
}

/**
 * Lightweight content/spam pattern filter targeting automated SEO/domain solicitation bots.
 */
function looksLikeKnownSpam(body = {}) {
  const combined = `${body.subject || ''} ${body.message || ''} ${body.email || ''} ${body.organization || ''} ${body.organisation || ''}`.toLowerCase();
  const blockedMarkers = [
    'domainindex.live',
    'search-lifewarriorslimited',
    'domains@search-',
    'viagra',
    'casino bonus',
    'crypto airdrop',
    'seo backlinks guaranteed',
  ];
  return blockedMarkers.some((marker) => combined.includes(marker));
}

function respondBlocked(req, res, { redirectTo, message, status = 400, jsonMode = false }) {
  if (jsonMode || req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
    return res.status(status).json({ ok: false, error: message });
  }
  addFlash(req, 'error', message);
  return res.redirect(redirectTo || req.get('referer') || '/');
}

/**
 * Reusable anti-spam guard for public submission endpoints.
 * Checks:
 *  1) Honeypot (`company_website`) — silent drop / fake success to waste bots' time
 *  2) HMAC-signed form fill-time token (`_formToken`)
 *  3) Known bot/domain-solicitation signatures
 *  4) Optional Cloudflare Turnstile when TURNSTILE_SITE_KEY/SECRET_KEY are set
 *  5) Rolling MongoDB-backed IP throttle & duplicate-email/message window (serverless-safe!)
 */
function createAntiSpamGuard({
  model,
  redirectTo = '/contact',
  maxPerWindow = 5,
  windowMinutes = 15,
  dedupMinutes = 10,
  requireTurnstileIfConfigured = true,
  isJson = false,
} = {}) {
  return async function antiSpamGuard(req, res, next) {
    try {
      const jsonMode =
        isJson ||
        Boolean(req.xhr) ||
        String(req.headers.accept || '').includes('application/json') ||
        String(req.headers['content-type'] || '').includes('application/json');

      // 1) Honeypot trap: real humans leave this hidden field empty.
      const honeypot = String(req.body?.company_website || '').trim();
      if (honeypot) {
        if (jsonMode) {
          return res.status(200).json({ ok: true, message: 'Thank you. Your submission has been received.' });
        }
        addFlash(req, 'success', 'Thank you. Your submission has been received.');
        return res.redirect(redirectTo);
      }

      // 2) Signed fill-time check (prevents sub-2s headless bot submissions).
      const tokenCheck = verifyFormToken(req.body?._formToken);
      if (!tokenCheck.ok) {
        const msg =
          tokenCheck.reason === 'expired'
            ? 'Your form session expired. Please refresh the page and submit again.'
            : 'Submission rejected by automated spam protection. Please wait a moment and submit again.';
        return respondBlocked(req, res, { redirectTo, message: msg, status: 400, jsonMode });
      }

      // 3) Known bot solicitation signatures.
      if (looksLikeKnownSpam(req.body)) {
        if (jsonMode) {
          return res.status(400).json({ ok: false, error: 'Message rejected by spam filter.' });
        }
        return respondBlocked(req, res, {
          redirectTo,
          message: 'Your message was flagged by our automated spam filter. If this is a genuine inquiry, email us directly.',
          status: 400,
          jsonMode: false,
        });
      }

      // 4) Optional Cloudflare Turnstile verification if keys are configured.
      if (requireTurnstileIfConfigured && env.turnstileConfigured) {
        const valid = await verifyChallenge({
          turnstileResponse: req.body?.['cf-turnstile-response'],
          remoteIp: req.ip,
        });
        if (!valid) {
          return respondBlocked(req, res, {
            redirectTo,
            message: 'Please complete the human verification check and try again.',
            status: 400,
            jsonMode,
          });
        }
      }

      // 5) Serverless-safe MongoDB rolling IP throttle + duplicate check.
      if (model) {
        const clientIp = String(req.ip || '');
        const ipHash = hashIp(clientIp);
        const sinceWindow = new Date(Date.now() - windowMinutes * 60 * 1000);
        const sinceDedup = new Date(Date.now() - dedupMinutes * 60 * 1000);

        const ipOrFilter = [{ createdFromIp: clientIp }];
        if (model.schema.path('ipHash')) {
          ipOrFilter.push({ ipHash });
        }

        const recentFromIp = clientIp
          ? await model.countDocuments({
              createdAt: { $gte: sinceWindow },
              $or: ipOrFilter,
            })
          : 0;

        if (recentFromIp >= maxPerWindow) {
          return respondBlocked(req, res, {
            redirectTo,
            message: `Too many submissions received from your network. Please wait ${windowMinutes} minutes before trying again.`,
            status: 429,
            jsonMode,
          });
        }

        const email = String(req.body?.email || '').trim().toLowerCase();
        const messageText = String(req.body?.message || req.body?.coverNote || '').trim();
        if (email && messageText) {
          const dupQuery = {
            email,
            createdAt: { $gte: sinceDedup },
          };
          if (model.schema.path('message')) dupQuery.message = messageText;
          if (model.schema.path('coverNote')) dupQuery.coverNote = messageText;
          const duplicate = await model.exists(dupQuery);
          if (duplicate) {
            return respondBlocked(req, res, {
              redirectTo,
              message: 'We have already received this exact submission recently. Our team will respond shortly.',
              status: 409,
              jsonMode,
            });
          }
        }
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

module.exports = {
  hashIp,
  issueFormToken,
  verifyFormToken,
  createAntiSpamGuard,
};
