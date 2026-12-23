'use strict';

const fs = require('fs');
const path = require('path');

const CSS_DIR = path.join(__dirname, '..', 'public', 'css');
const CORE_FILES = ['tokens.css', 'base.css', 'layout.css', 'components.css'];
const EXTRA_FILES = ['home.css', 'investors.css', 'booking.css', 'admin.css'];

/**
 * Lightweight, safe CSS minifier preserving calc(), custom properties, and media queries.
 */
function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '') // strip comments
    .replace(/\r?\n/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s*([{}:;,>~])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}

const combinedCore = CORE_FILES.map((file) => {
  const full = path.join(CSS_DIR, file);
  return `/* ${file} */\n${fs.readFileSync(full, 'utf8')}`;
}).join('\n');

const coreMin = minifyCss(combinedCore);
const coreOut = path.join(CSS_DIR, 'core.min.css');
fs.writeFileSync(coreOut, coreMin, 'utf8');

const coreRawBytes = Buffer.byteLength(combinedCore, 'utf8');
const coreMinBytes = Buffer.byteLength(coreMin, 'utf8');
console.log(
  `[build-assets] core.min.css: ${coreRawBytes}B -> ${coreMinBytes}B (${Math.round((1 - coreMinBytes / coreRawBytes) * 100)}% smaller, 4 requests -> 1)`
);

for (const file of EXTRA_FILES) {
  const src = path.join(CSS_DIR, file);
  if (!fs.existsSync(src)) continue;
  const raw = fs.readFileSync(src, 'utf8');
  const min = minifyCss(raw);
  const outName = file.replace(/\.css$/, '.min.css');
  fs.writeFileSync(path.join(CSS_DIR, outName), min, 'utf8');
  console.log(
    `[build-assets] ${outName}: ${Buffer.byteLength(raw)}B -> ${Buffer.byteLength(min)}B`
  );
}
