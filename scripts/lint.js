import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import esbuild from 'esbuild';

const ROOT = process.cwd();

function collectFiles(dir, exts, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.aistudio' || entry.name === 'public') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, exts, results);
    } else if (exts.some(ext => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

async function runLint() {
  // 1. Check Node ESM syntax on all backend and root JS files
  const nodeJsFiles = [
    path.join(ROOT, 'server.js'),
    path.join(ROOT, 'vite.config.js'),
    ...collectFiles(path.join(ROOT, 'server'), ['.js']),
    ...collectFiles(path.join(ROOT, 'scripts'), ['.js']),
  ].filter(f => fs.existsSync(f));

  for (const file of nodeJsFiles) {
    execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  }

  // 2. Validate client JSX/JS bundle (catches syntax errors and missing/broken imports)
  await esbuild.build({
    entryPoints: [path.join(ROOT, 'src/main.jsx')],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    jsx: 'automatic',
    packages: 'external',
    loader: { '.css': 'empty' },
    logLevel: 'error',
  });

  // 3. Validate server JS bundle (catches missing/broken imports across server/)
  await esbuild.build({
    entryPoints: [path.join(ROOT, 'server.js')],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    packages: 'external',
    logLevel: 'error',
  });

  console.log('JavaScript & JSX syntax and import validation passed.');
}

runLint().catch((err) => {
  console.error('Lint failed:', err.message || err);
  process.exit(1);
});
