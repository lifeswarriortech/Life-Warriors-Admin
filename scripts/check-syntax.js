'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const scanDirs = ['src', 'public/js', 'scripts'];
const jsFiles = [];
const ejsFiles = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (entry.name.endsWith('.js')) {
      jsFiles.push(full);
    } else if (entry.name.endsWith('.ejs')) {
      ejsFiles.push(full);
    }
  }
}

for (const d of scanDirs) {
  walk(path.join(root, d));
}
if (fs.existsSync(path.join(root, 'server.js'))) {
  jsFiles.push(path.join(root, 'server.js'));
}

let failures = 0;

// 1. JS syntax check + relative require resolution check
const reqRe = /require\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g;
let requiresChecked = 0;
for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    failures += 1;
    console.error(`SYNTAX ERROR: ${path.relative(root, file)}\n${err.stderr.toString()}`);
  }

  const content = fs.readFileSync(file, 'utf8');
  let m;
  while ((m = reqRe.exec(content)) !== null) {
    requiresChecked += 1;
    const base = path.resolve(path.dirname(file), m[1]);
    const exists =
      fs.existsSync(base) ||
      fs.existsSync(`${base}.js`) ||
      fs.existsSync(path.join(base, 'index.js'));
    if (!exists) {
      failures += 1;
      console.error(`MISSING REQUIRE: ${path.relative(root, file)} -> ${m[1]}`);
    }
  }
}

// 2. EJS include resolution & tag balance check
const incRe = /include\(\s*['"]([^'"]+)['"]/g;
let includesChecked = 0;
for (const file of ejsFiles) {
  const content = fs.readFileSync(file, 'utf8');
  let m;
  while ((m = incRe.exec(content)) !== null) {
    includesChecked += 1;
    const target = path.resolve(
      path.dirname(file),
      m[1].endsWith('.ejs') ? m[1] : `${m[1]}.ejs`
    );
    if (!fs.existsSync(target)) {
      failures += 1;
      console.error(`MISSING EJS INCLUDE: ${path.relative(root, file)} -> ${m[1]}`);
    }
  }

  const opens = (content.match(/<%[-_=#]?/g) || []).length;
  const closes = (content.match(/%>/g) || []).length;
  if (opens !== closes) {
    failures += 1;
    console.error(`UNBALANCED EJS TAGS: ${path.relative(root, file)} (opens=${opens}, closes=${closes})`);
  }
}

if (failures > 0) {
  console.error(`\nCheck failed with ${failures} issue(s).`);
  process.exit(1);
}

console.log(
  `Checks passed: ${jsFiles.length} JS files, ${requiresChecked} local require()s, ${ejsFiles.length} EJS templates, ${includesChecked} EJS include()s.`
);
