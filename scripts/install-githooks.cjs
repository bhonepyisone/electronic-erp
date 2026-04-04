#!/usr/bin/env node
/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = process.cwd();
const gitDir = path.join(root, '.git');
const hooksDir = path.join(root, '.githooks');

if (!fs.existsSync(gitDir) || !fs.existsSync(hooksDir)) {
  process.exit(0);
}

try {
  execFileSync('git', ['-c', `safe.directory=${root}`, 'config', 'core.hooksPath', '.githooks'], {
    cwd: root,
    stdio: 'ignore',
  });
  console.log('Configured Git hooks path to .githooks');
} catch {
  console.warn('Skipping Git hooks setup.');
}
