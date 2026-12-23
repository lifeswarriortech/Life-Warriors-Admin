'use strict';

/**
 * Offline unit & structural regression test suite (zero external network/DB required).
 * Run with: npm test
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
let passed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name} -> ${err.message}`);
    process.exitCode = 1;
  }
}

test('CSS bundles exist and are smaller than unminified sources', () => {
  const coreRaw = ['tokens.css', 'base.css', 'layout.css', 'components.css']
    .map((f) => fs.readFileSync(path.join(ROOT, 'public/css', f), 'utf8'))
    .join('\n');
  const coreMin = fs.readFileSync(path.join(ROOT, 'public/css/core.min.css'), 'utf8');
  assert.ok(coreMin.length > 5000, 'core.min.css looks unexpectedly small');
  assert.ok(coreMin.length < coreRaw.length, 'core.min.css should be smaller than raw combined CSS');
});

test('All CSS files have balanced braces', () => {
  const dir = path.join(ROOT, 'public/css');
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.css'))) {
    const css = fs.readFileSync(path.join(dir, file), 'utf8');
    const opens = (css.match(/\{/g) || []).length;
    const closes = (css.match(/\}/g) || []).length;
    assert.strictEqual(opens, closes, `${file} has unbalanced braces (${opens} vs ${closes})`);
  }
});

test('Header logo asset is optimized (< 20 KB)', () => {
  const sizeKb = fs.statSync(path.join(ROOT, 'public/img/logo-mark.png')).size / 1024;
  assert.ok(sizeKb < 20, `logo-mark.png is ${sizeKb.toFixed(1)} KB (expected < 20 KB)`);
});

test('.env.example exists and contains no real secrets', () => {
  const tpl = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8');
  assert.ok(tpl.includes('APP_URL=https://lifewarriorslimited.com'));
  assert.ok(tpl.includes('GOOGLE_SITE_VERIFICATION='));
  assert.ok(!tpl.includes('mongodb+srv://lifeswarrior'), '.env.example must not leak real DB credentials');
});

test('Production localhost APP_URL guard resolves to canonical apex domain', () => {
  const savedEnv = { ...process.env };
  try {
    process.env.NODE_ENV = 'production';
    process.env.APP_URL = 'http://localhost:3003';
    process.env.SESSION_SECRET = 'unit-test-session-secret-0123456789';
    process.env.CAPTCHA_HMAC_SECRET = 'unit-test-captcha-secret-0123456789';
    delete require.cache[require.resolve(path.join(ROOT, 'src/config/env'))];
    const prodEnv = require(path.join(ROOT, 'src/config/env'));
    assert.strictEqual(prodEnv.appOrigin, 'https://lifewarriorslimited.com');
  } finally {
    process.env = savedEnv;
    delete require.cache[require.resolve(path.join(ROOT, 'src/config/env'))];
  }
});

test('Anti-spam form token rejects instant, tampered, and missing tokens', () => {
  const { issueFormToken, verifyFormToken } = require(path.join(ROOT, 'src/middleware/antiSpam'));
  const env = require(path.join(ROOT, 'src/config/env'));

  assert.strictEqual(verifyFormToken('').ok, false);
  assert.strictEqual(verifyFormToken('12345.bad').ok, false);
  assert.strictEqual(verifyFormToken(issueFormToken()).reason, 'too_fast');

  const agedTs = String(Date.now() - 4000);
  const sig = crypto
    .createHmac('sha256', env.CAPTCHA_HMAC_SECRET)
    .update(`form.${agedTs}`)
    .digest('hex')
    .slice(0, 32);
  assert.strictEqual(verifyFormToken(`${agedTs}.${sig}`).ok, true);
});

test('SEO helpers emit valid Organization, WebSite, BreadcrumbList, FAQPage, and robots.txt', () => {
  const seo = require(path.join(ROOT, 'src/services/seoService'));
  const org = seo.buildOrganizationJsonLd({});
  const site = seo.buildWebSiteJsonLd();
  const bc = seo.buildBreadcrumbJsonLd([{ label: 'Home', href: '/' }, { label: 'About', href: '/about' }]);
  const faq = seo.buildFaqPageJsonLd([{ question: 'Q1?', answer: 'A1.' }]);
  const robots = seo.buildRobotsTxt();

  assert.strictEqual(org['@type'], 'Organization');
  assert.strictEqual(site['@type'], 'WebSite');
  assert.strictEqual(bc['@type'], 'BreadcrumbList');
  assert.strictEqual(faq['@type'], 'FAQPage');
  assert.ok(robots.includes('Disallow: /admin'));
  assert.ok(robots.includes('Disallow: /api/'));
});

test('Public views contain no blank listed-company labels', () => {
  const stockView = fs.readFileSync(
    path.join(ROOT, 'src/views/pages/investors/stock-shareholding.ejs'),
    'utf8'
  );
  assert.ok(!stockView.includes('Indicative Quote Feed'));
  assert.ok(!stockView.includes('BSE Scrip Code'));
  const noticesView = fs.readFileSync(
    path.join(ROOT, 'src/views/pages/investors/notices.ejs'),
    'utf8'
  );
  assert.ok(!noticesView.includes('Exchange Filings'));
});

test('api/index.js reuses canonical src/app.js handler', () => {
  const apiEntry = fs.readFileSync(path.join(ROOT, 'api/index.js'), 'utf8');
  assert.ok(apiEntry.includes("require('../src/app')"));
});

if (process.exitCode && process.exitCode !== 0) {
  console.error(`\nUnit suite finished with failures (${passed} passed).`);
  process.exit(1);
}
console.log(`\nUnit suite passed: ${passed} checks.`);
