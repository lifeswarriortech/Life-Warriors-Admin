'use strict';

const crypto = require('crypto');
const env = require('../config/env');

const CHALLENGE_TTL_MS = 15 * 60 * 1000;

function signPayload(payload) {
  return crypto
    .createHmac('sha256', env.CAPTCHA_HMAC_SECRET)
    .update(payload)
    .digest('hex');
}

/**
 * Generates either Turnstile config metadata or a self-hosted HMAC-signed SVG challenge
 * so booking forms remain bot-protected even without external API keys.
 */
function createChallenge() {
  if (env.turnstileConfigured) {
    return {
      mode: 'turnstile',
      siteKey: env.TURNSTILE_SITE_KEY,
    };
  }

  const a = crypto.randomInt(2, 19);
  const b = crypto.randomInt(1, 12);
  const answer = String(a + b);
  const ts = String(Date.now());
  const nonce = crypto.randomBytes(6).toString('hex');
  const signature = signPayload(`${answer}.${ts}.${nonce}`);
  const token = Buffer.from(`${ts}.${nonce}.${signature}`).toString('base64url');

  const label = `${a} + ${b} = ?`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="44" role="img" aria-label="Verification sum">
    <rect width="160" height="44" rx="3" fill="#EBF0F6" stroke="#B7C3D4"/>
    <path d="M8 32 Q 45 10, 80 28 T 152 14" fill="none" stroke="#B8923A" stroke-opacity="0.35" stroke-width="1.5"/>
    <text x="80" y="28" text-anchor="middle" font-family="Georgia,serif" font-size="20" font-weight="700" fill="#0B1F3A" letter-spacing="2">${label}</text>
  </svg>`;

  return {
    mode: 'svg',
    token,
    svgDataUri: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`,
  };
}

async function verifyChallenge({ turnstileResponse, captchaToken, captchaAnswer, remoteIp }) {
  if (env.turnstileConfigured) {
    if (!turnstileResponse) return false;
    try {
      const form = new URLSearchParams({
        secret: env.TURNSTILE_SECRET_KEY,
        response: turnstileResponse,
      });
      if (remoteIp) form.append('remoteip', remoteIp);

      const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      return Boolean(data.success);
    } catch (err) {
      console.error('[captcha] Turnstile verify failed:', err.message);
      return false;
    }
  }

  if (!captchaToken || !captchaAnswer) return false;
  try {
    const decoded = Buffer.from(String(captchaToken), 'base64url').toString('utf8');
    const [ts, nonce, providedSig] = decoded.split('.');
    if (!ts || !nonce || !providedSig) return false;
    const age = Date.now() - Number.parseInt(ts, 10);
    if (Number.isNaN(age) || age < 0 || age > CHALLENGE_TTL_MS) return false;

    const cleanAnswer = String(captchaAnswer).trim();
    const expectedSig = signPayload(`${cleanAnswer}.${ts}.${nonce}`);
    const aBuf = Buffer.from(providedSig, 'hex');
    const bBuf = Buffer.from(expectedSig, 'hex');
    if (aBuf.length !== bBuf.length) return false;
    return crypto.timingSafeEqual(aBuf, bBuf);
  } catch {
    return false;
  }
}

module.exports = {
  createChallenge,
  verifyChallenge,
};
