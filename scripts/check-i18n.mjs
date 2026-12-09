import fs from 'fs';
import path from 'path';

// Read i18n.js and extract the id and en translation objects
const i18nContent = fs.readFileSync('js/i18n.js', 'utf-8');

// Extract the translation objects using regex
function extractTranslations(content, lang) {
  const regex = new RegExp(`${lang}:\\s*\\{([\\s\\S]*?)\\n\\s*\\}(?=\\s*[a-z]{2}:|\\s*\\})`);
  const match = content.match(regex);
  if (!match) return {};

  const objContent = match[1];
  const keys = {};

  // Match key: 'value' or key: "value" patterns
  const keyRegex = /(\w+)\s*:\s*(['"])(.*?)\2/g;
  let m;
  while ((m = keyRegex.exec(objContent)) !== null) {
    keys[m[1]] = m[3];
  }
  return keys;
}

const idKeys = extractTranslations(i18nContent, 'id');
const enKeys = extractTranslations(i18nContent, 'en');

console.log(`Found ${Object.keys(idKeys).length} Indonesian keys`);
console.log(`Found ${Object.keys(enKeys).length} English keys`);

// Find duplicates within each dictionary
const idCounts = {};
Object.keys(idKeys).forEach(k => { idCounts[k] = (idCounts[k] || 0) + 1; });
const enCounts = {};
Object.keys(enKeys).forEach(k => { enCounts[k] = (enCounts[k] || 0) + 1; });

const idDuplicates = Object.entries(idCounts).filter(([_, c]) => c > 1).map(([k]) => k);
const enDuplicates = Object.entries(enCounts).filter(([_, c]) => c > 1).map(([k]) => k);

if (idDuplicates.length) console.log('Duplicate ID keys:', idDuplicates.join(', '));
if (enDuplicates.length) console.log('Duplicate EN keys:', enDuplicates.join(', '));

// Scan all JS files for t('key') usage - improved regex
function scanForKeys(dir) {
  const keys = new Set();
  function walk(d) {
    for (const f of fs.readdirSync(d)) {
      const full = path.join(d, f);
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        walk(full);
      } else if (f.endsWith('.js') || f.endsWith('.html')) {
        const content = fs.readFileSync(full, 'utf-8');
        // Match t('key') or t("key") where key is alphanumeric + dots/underscores
        // Exclude false positives like import paths, CSS selectors
        const regex = /(?<![.\w$])t\(['"]([a-zA-Z][a-zA-Z0-9_.]*)['"]\)/g;
        let m;
        while ((m = regex.exec(content)) !== null) {
          const key = m[1];
          // Filter out obvious false positives
          if (!key.includes('/') && !key.includes('[') && !key.includes('?') &&
              !key.startsWith('.') && !key.startsWith('@') && key.length > 1 &&
              !/^\d+$/.test(key)) {
            keys.add(key);
          }
        }
      }
    }
  }
  walk(dir);
  return keys;
}

const usedKeys = scanForKeys('js');
console.log(`\nFound ${usedKeys.size} unique keys used in code`);

// Check missing keys
const missingInId = [...usedKeys].filter(k => !idKeys[k]).sort();
const missingInEn = [...usedKeys].filter(k => !enKeys[k]).sort();

console.log('\n=== Missing in Indonesian ===');
missingInId.forEach(k => console.log(`  ${k}`));

console.log('\n=== Missing in English ===');
missingInEn.forEach(k => console.log(`  ${k}`));

// Check for keys in translations but not used (optional)
const unusedInId = Object.keys(idKeys).filter(k => !usedKeys.has(k)).sort();
const unusedInEn = Object.keys(enKeys).filter(k => !usedKeys.has(k)).sort();

console.log(`\nUnused in Indonesian: ${unusedInId.length}`);
console.log(`Unused in English: ${unusedInEn.length}`);

// Exit with error if missing keys
if (missingInId.length || missingInEn.length) {
  process.exit(1);
}