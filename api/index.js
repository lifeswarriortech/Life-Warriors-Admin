'use strict';

const { connectDB } = require('../src/config/db');
const { createApp } = require('../src/app');

let appPromise = null;

async function getApp() {
  if (!appPromise) {
    appPromise = connectDB()
      .then(() => createApp())
      .catch((err) => {
        // Reset on failure so subsequent invocations can retry cleanly.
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
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Internal Server Error — database initialization failed.');
  }
};
