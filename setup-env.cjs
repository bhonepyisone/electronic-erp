#!/usr/bin/env node

// Script to help set up the .env.local file
const fs = require('fs');
const path = require('path');

console.log('Setting up environment variables...');

// Check if .env.local already exists
const envLocalPath = path.join(__dirname, '.env.local');
if (fs.existsSync(envLocalPath)) {
  console.log('.env.local file already exists. Skipping creation.');
  process.exit(0);
}

// Read .env.example
const envExamplePath = path.join(__dirname, '.env.example');
if (!fs.existsSync(envExamplePath)) {
  console.error('.env.example file not found. Please create it first.');
  process.exit(1);
}

const envExampleContent = fs.readFileSync(envExamplePath, 'utf8');

// Write to .env.local
fs.writeFileSync(envLocalPath, envExampleContent);
console.log('.env.local file created successfully!');
console.log('Please update the values in .env.local with your actual credentials.');

// Instructions
console.log('\nNext steps:');
console.log('1. Open .env.local in a text editor');
console.log('2. Replace the placeholder values with your actual credentials:');
console.log('   - Firebase configuration values');
console.log('   - GitHub personal access token');
console.log('   - GitHub username and repository name');
console.log('3. Save the file');
console.log('4. Run `npm run dev` to start the development server');