/**
 * AOEWS Import Checker
 * Walks js/ recursively, parses ES module imports/exports,
 * reports: (a) missing named exports, (b) missing files, (c) circular imports
 */

import fs from 'fs';
import path from 'path';

const ROOT = '/Users/enzoxavierlie/aoews/js';

// --- Parse ES module exports ---
function parseExports(content, filePath) {
  const exports = new Set();
  const exportDefault = { has: false, name: null };
  const exportStar = []; // export * from './x.js'

  // export function name() {}
  // export async function name() {}
  // export const name = ...
  // export let name = ...
  // export class name {}
  const declRegex = /^\s*export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/gm;
  let m;
  while ((m = declRegex.exec(content)) !== null) {
    exports.add(m[1]);
  }

  // export { a, b as c, d }
  const namedRegex = /^\s*export\s*\{([^}]+)\}/gm;
  while ((m = namedRegex.exec(content)) !== null) {
    const inside = m[1];
    // Split by comma, handle "as" aliases
    const parts = inside.split(',');
    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      // export { a as b } -> exports 'b'
      // export { a } -> exports 'a'
      const asMatch = trimmed.match(/^([a-zA-Z_$][a-zA-Z0-9_$]*)\s+as\s+([a-zA-Z_$][a-zA-Z0-9_$]*)$/);
      if (asMatch) {
        exports.add(asMatch[2]);
      } else {
        exports.add(trimmed);
      }
    }
  }

  // export default function name() {}
  // export default class name {}
  // export default something
  const defaultRegex = /^\s*export\s+default\s+(?:(?:async\s+)?(?:function|class)\s+)?([a-zA-Z_$][a-zA-Z0-9_$]*)?/gm;
  while ((m = defaultRegex.exec(content)) !== null) {
    if (m[1]) {
      exportDefault.has = true;
      exportDefault.name = m[1];
    } else {
      exportDefault.has = true;
      exportDefault.name = 'default';
    }
  }

  // export * from './x.js'
  const starRegex = /^\s*export\s*\*\s+from\s+['"]([^'"]+)['"]/gm;
  while ((m = starRegex.exec(content)) !== null) {
    exportStar.push(m[1]);
  }

  // export { a, b } from './x.js'
  const fromRegex = /^\s*export\s*\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]/gm;
  while ((m = fromRegex.exec(content)) !== null) {
    const inside = m[1];
    const fromPath = m[2];
    const parts = inside.split(',');
    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const asMatch = trimmed.match(/^([a-zA-Z_$][a-zA-Z0-9_$]*)\s+as\s+([a-zA-Z_$][a-zA-Z0-9_$]*)$/);
      if (asMatch) {
        exports.add(asMatch[2]);
      } else {
        exports.add(trimmed);
      }
    }
    // Also note the re-export source for potential circular detection
    exportStar.push(fromPath);
  }

  return { exports, exportDefault, exportStar };
}

// --- Parse ES module imports ---
function parseImports(content, filePath) {
  const imports = []; // { source, specifiers: [{ imported, local }], line }

  const lines = content.split('\n');
  let inImport = false;
  let importBuffer = '';
  let importStartLine = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Skip comments
    if (trimmed.startsWith('//') || trimmed.startsWith('/*')) continue;

    // import ... from '...'
    const singleLineImport = line.match(/^\s*import\s+(.+?)\s+from\s+['"]([^'"]+)['"]/);
    if (singleLineImport) {
      const specifiersStr = singleLineImport[1].trim();
      const source = singleLineImport[2];
      const specifiers = parseSpecifiers(specifiersStr);
      imports.push({ source, specifiers, line: i + 1 });
      continue;
    }

    // Multi-line import
    if (trimmed.startsWith('import') && !trimmed.includes('from')) {
      inImport = true;
      importBuffer = line;
      importStartLine = i + 1;
      continue;
    }

    if (inImport) {
      importBuffer += '\n' + line;
      if (line.includes('from')) {
        const match = importBuffer.match(/import\s+(.+?)\s+from\s+['"]([^'"]+)['"]/s);
        if (match) {
          const specifiersStr = match[1].trim();
          const source = match[2];
          const specifiers = parseSpecifiers(specifiersStr);
          imports.push({ source, specifiers, line: importStartLine });
        }
        inImport = false;
        importBuffer = '';
      }
    }
  }

  return imports;
}

function parseSpecifiers(specifiersStr) {
  const specifiers = [];
  // import defaultExport from '...'
  // import { a, b as c } from '...'
  // import defaultExport, { a, b } from '...'
  // import * as ns from '...'

  // Handle "import * as ns"
  const nsMatch = specifiersStr.match(/^\s*\*\s+as\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*$/);
  if (nsMatch) {
    specifiers.push({ imported: '*', local: nsMatch[1], isNamespace: true });
    return specifiers;
  }

  // Handle default import + named imports
  const parts = specifiersStr.split(',');
  let hasDefault = false;
  let defaultName = null;

  // Check if first part is a default import (no braces)
  const firstPart = parts[0].trim();
  if (!firstPart.startsWith('{')) {
    // Could be default import or just a named import without braces (invalid but handle)
    if (!firstPart.includes('}') && !firstPart.includes('as')) {
      hasDefault = true;
      defaultName = firstPart;
      parts.shift();
    }
  }

  // Now parse remaining as { ... }
  const remaining = parts.join(',').trim();
  const braceMatch = remaining.match(/^\s*\{([^}]+)\}\s*$/);
  if (braceMatch) {
    const inside = braceMatch[1];
    const namedParts = inside.split(',');
    for (const part of namedParts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const asMatch = trimmed.match(/^([a-zA-Z_$][a-zA-Z0-9_$]*)\s+as\s+([a-zA-Z_$][a-zA-Z0-9_$]*)$/);
      if (asMatch) {
        specifiers.push({ imported: asMatch[1], local: asMatch[2] });
      } else {
        specifiers.push({ imported: trimmed, local: trimmed });
      }
    }
  }

  if (hasDefault) {
    specifiers.unshift({ imported: 'default', local: defaultName, isDefault: true });
  }

  return specifiers;
}

// --- Resolve module path ---
function resolveModule(source, fromFile) {
  if (source.startsWith('.')) {
    const dir = path.dirname(fromFile);
    let resolved = path.resolve(dir, source);
    // Try with .js extension
    if (!path.extname(resolved)) {
      resolved += '.js';
    }
    return resolved;
  }
  // External/module import - skip
  return null;
}

// --- Check file exists ---
function fileExists(filePath) {
  return fs.existsSync(filePath);
}

// --- Find all JS files ---
function findJsFiles(dir) {
  const files = [];
  function walk(d) {
    for (const f of fs.readdirSync(d)) {
      const full = path.join(d, f);
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        walk(full);
      } else if (f.endsWith('.js') || f.endsWith('.mjs')) {
        files.push(full);
      }
    }
  }
  walk(dir);
  return files;
}

// --- Build module graph ---
function buildModuleGraph(files) {
  const modules = new Map(); // filePath -> { exports, exportDefault, exportStar, imports, content }
  const fileMap = new Map(); // relative path -> absolute path

  for (const file of files) {
    const rel = path.relative(ROOT, file);
    fileMap.set(rel, file);
    fileMap.set(rel.replace(/\.js$/, ''), file);
  }

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8');
    const { exports, exportDefault, exportStar } = parseExports(content, file);
    const imports = parseImports(content, file);
    modules.set(file, { exports, exportDefault, exportStar, imports, content });
  }

  return { modules, fileMap };
}

// --- Check imports ---
function checkImports(modules, fileMap) {
  const errors = [];

  for (const [file, mod] of modules) {
    for (const imp of mod.imports) {
      const resolved = resolveModule(imp.source, file);

      // (b) Missing file
      if (resolved && !fileExists(resolved)) {
        errors.push({
          type: 'missing-file',
          file,
          line: imp.line,
          message: `Imported file does not exist: ${imp.source}`
        });
        continue;
      }

      if (!resolved) {
        // External import - skip
        continue;
      }

      const targetMod = modules.get(resolved);
      if (!targetMod) {
        errors.push({
          type: 'missing-file',
          file,
          line: imp.line,
          message: `Imported module not in graph: ${imp.source}`
        });
        continue;
      }

      // (a) Check each named import
      for (const spec of imp.specifiers) {
        if (spec.isNamespace) {
          // import * as ns - always valid if module exists
          continue;
        }
        if (spec.isDefault) {
          if (!targetMod.exportDefault.has) {
            errors.push({
              type: 'missing-export',
              file,
              line: imp.line,
              message: `Module ${imp.source} has no default export`
            });
          }
          continue;
        }

        // Named import
        const exported = targetMod.exports.has(spec.imported);
        if (!exported) {
          errors.push({
            type: 'missing-export',
            file,
            line: imp.line,
            message: `Module ${imp.source} does not export '${spec.imported}'`
          });
        }
      }
    }
  }

  return errors;
}

// --- Detect circular imports ---
function detectCycles(modules, fileMap) {
  const visited = new Set();
  const recStack = new Set();
  const parent = new Map();
  const cycles = [];

  function dfs(file) {
    visited.add(file);
    recStack.add(file);

    const mod = modules.get(file);
    if (!mod) return;

    for (const imp of mod.imports) {
      const resolved = resolveModule(imp.source, file);
      if (!resolved || !modules.has(resolved)) continue;

      if (!visited.has(resolved)) {
        parent.set(resolved, file);
        dfs(resolved);
      } else if (recStack.has(resolved)) {
        // Found a cycle
        const cycle = [resolved];
        let curr = file;
        while (curr !== resolved && curr) {
          cycle.unshift(curr);
          curr = parent.get(curr);
        }
        cycle.unshift(resolved); // Close the cycle
        const cycleStr = cycle.map(f => path.relative(ROOT, f)).join(' -> ');
        if (!cycles.some(c => c === cycleStr)) {
          cycles.push(cycleStr);
        }
      }
    }

    recStack.delete(file);
  }

  for (const file of modules.keys()) {
    if (!visited.has(file)) {
      dfs(file);
    }
  }

  return cycles;
}

// --- Main ---
async function main() {
  console.log('Scanning JS modules in', ROOT);
  const files = findJsFiles(ROOT);
  console.log(`Found ${files.length} JS files`);

  const { modules, fileMap } = buildModuleGraph(files);

  // Check imports
  const importErrors = checkImports(modules, fileMap);

  // Detect cycles
  const cycles = detectCycles(modules, fileMap);

  // Report
  let hasErrors = false;

  if (importErrors.length > 0) {
    console.log('\n=== IMPORT ERRORS ===');
    for (const err of importErrors) {
      const relFile = path.relative(ROOT, err.file);
      console.log(`${relFile}:${err.line} - ${err.message}`);
      hasErrors = true;
    }
  }

  if (cycles.length > 0) {
    console.log('\n=== CIRCULAR IMPORTS ===');
    for (const cycle of cycles) {
      console.log(`Cycle: ${cycle}`);
      hasErrors = true;
    }
  }

  if (!hasErrors) {
    console.log('\n✓ All imports valid. No circular dependencies.');
  }

  process.exit(hasErrors ? 1 : 0);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
