'use strict';

let appPromise = null;

async function getApp() {
  if (!appPromise) {
    appPromise = Promise.resolve()
      .then(async () => {
        const { connectDB } = require('../src/config/db');
        const { createApp } = require('../src/app');
        await connectDB();
        return createApp();
      })
      .catch((err) => {
        appPromise = null;
        throw err;
      });
  }
  return appPromise;
}

module.exports = async function handler(req, res) {
  try {
    const app = await getApp();
    return app(req, res);
  } catch (err) {
    console.error('[vercel] Handler bootstrap error:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: 'Server initialization failed',
        reason: err.message || 'Unknown error',
        hint: 'Check Vercel Project -> Settings -> Environment Variables (MONGODB_URI, SESSION_SECRET, CAPTCHA_HMAC_SECRET, APP_URL, REMINDER_CRON_ENABLED=false) and Redeploy.',
      })
    );
  }
};
