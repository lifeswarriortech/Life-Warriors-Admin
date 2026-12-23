'use strict';

const mongoose = require('mongoose');
const { buildSitemapXml, buildRobotsTxt } = require('../services/seoService');

async function sitemapXml(req, res) {
  try {
    const xml = await buildSitemapXml();
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(xml);
  } catch {
    res.status(500).setHeader('Content-Type', 'text/plain; charset=utf-8').send('Unable to generate sitemap.');
  }
}

function robotsTxt(req, res) {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(buildRobotsTxt());
}

function healthz(req, res) {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? 'ok' : 'degraded',
    dbState: mongoose.connection.readyState,
    uptimeSeconds: Math.round(process.uptime()),
  });
}

module.exports = {
  sitemapXml,
  robotsTxt,
  healthz,
};
