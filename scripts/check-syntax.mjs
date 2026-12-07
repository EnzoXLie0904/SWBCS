/**
 * AOEWS Syntax Checker
 * Validates all JS files under js/ by copying to temp .mjs and running node --check
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const ROOT = '/Users/enzoxavierlie/aoews/js';
const TMP_DIR = '/tmp/aoews-syntax-check';

function findJsFiles(dir) {
  const files = [];
  function walk(d) {
    for (const f of fs.readdirSync(d)) {
      const full = path.join(d, f);
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        walk(full);
      } else if (f.endsWith('.js')) {
        files.push(full);
      }
    }
  }
  walk(dir);
  return files;
}

function checkSyntax(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const relPath = path.relative(ROOT, filePath);
  
  // Create temp file
  const tmpFile = path.join(TMP_DIR, relPath.replace(/\.js$/, '.mjs'));
  fs.mkdirSync(path.dirname(tmpFile), { recursive: true });
  fs.writeFileSync(tmpFile, content);
  
  // Run node --check
  try {
    execSync(`node --check "${tmpFile}"`, { encoding: 'utf-8', timeout: 5000 });
    return { ok: true, file: relPath };
  } catch (err) {
    const output = err.stdout || err.stderr || err.message;
    return { ok: false, file: relPath, error: output.toString().split('\n').slice(0, 5).join('\n') };
  }
}

function main() {
  // Clean temp dir
  if (fs.existsSync(TMP_DIR)) {
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
  
  const files = findJsFiles(ROOT);
  console.log(`Checking ${files.length} JS files...`);
  
  let hasErrors = false;
  
  for (const file of files) {
    const result = checkSyntax(file);
    if (!result.ok) {
      console.log(`\n❌ ${result.file}`);
      console.log(result.error);
      hasErrors = true;
    } else {
      process.stdout.write('.');
    }
  }
  
  console.log('\n');
  
  if (hasErrors) {
    console.log('Syntax errors found!');
    process.exit(1);
  } else {
    console.log('✓ All files pass syntax check');
    process.exit(0);
  }
}

main();
