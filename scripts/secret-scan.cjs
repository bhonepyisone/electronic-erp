#!/usr/bin/env node
/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = process.cwd();

const BLOCKED_TRACKED_FILES = new Set([
  '.env',
  '.env.local',
  '.env.production',
  '.env.development.local',
  '.env.test.local',
  'serviceAccountKey.json',
]);

const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf', '.zip', '.gz',
  '.woff', '.woff2', '.ttf', '.eot', '.mp4', '.mov', '.avi', '.xlsx', '.xls',
]);

const PATTERNS = [
  { label: 'Private key block', regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { label: 'GitHub PAT (classic)', regex: /\bghp_[A-Za-z0-9]{36}\b/ },
  { label: 'GitHub PAT (fine-grained)', regex: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/ },
  { label: 'AWS access key id', regex: /\b(AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { label: 'Slack bot token', regex: /\bxoxb-[A-Za-z0-9-]{20,}\b/ },];

const PLACEHOLDER_HINTS = [
  'your_',
  'example',
  'placeholder',
  '<api-',
  '<personal-',
  'demo',
  'sample',
];

function run(command) {
  return execSync(command, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }).toString('utf8');
}

function getTrackedFiles() {
  const output = run('git ls-files -z');
  return output
    .split('\0')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function shouldSkipFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return BINARY_EXTENSIONS.has(ext);
}

function isLikelyPlaceholder(line) {
  const lower = line.toLowerCase();
  return PLACEHOLDER_HINTS.some((hint) => lower.includes(hint));
}

function main() {
  const trackedFiles = getTrackedFiles();
  const findings = [];

  for (const file of trackedFiles) {
    const normalized = file.replace(/\\/g, '/');
    if (BLOCKED_TRACKED_FILES.has(normalized)) {
      findings.push({
        file: normalized,
        line: 0,
        label: 'Blocked tracked file',
        text: 'This sensitive file must never be committed.',
      });
      continue;
    }

    if (shouldSkipFile(normalized)) {
      continue;
    }

    const absolutePath = path.join(ROOT, normalized);
    let content;
    try {
      content = fs.readFileSync(absolutePath, 'utf8');
    } catch {
      continue;
    }

    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      for (const pattern of PATTERNS) {
        if (!pattern.regex.test(line)) {
          continue;
        }

        if (isLikelyPlaceholder(line)) {
          continue;
        }

        findings.push({
          file: normalized,
          line: i + 1,
          label: pattern.label,
          text: line.trim().slice(0, 160),
        });
      }
    }
  }

  if (findings.length > 0) {
    console.error('\nSecret scan failed. Potential sensitive data found:\n');
    for (const finding of findings) {
      const location = finding.line > 0 ? `${finding.file}:${finding.line}` : finding.file;
      console.error(`- [${finding.label}] ${location}`);
      if (finding.text) {
        console.error(`  ${finding.text}`);
      }
    }
    console.error('\nPush blocked. Remove/redact sensitive values and try again.\n');
    process.exit(1);
  }

  console.log('Secret scan passed.');
}

main();

