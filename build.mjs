// Production build: bundles src/main.js and inlines it into src/template.html
// -> dist/index.html (one self-contained file that also works by double-click).
import { build } from 'esbuild';
import fs from 'node:fs';

export async function bundle({ minify = true, inject = '' } = {}) {
  const r = await build({
    entryPoints: ['src/main.js'], bundle: true, minify, sourcemap: minify ? false : 'inline',
    format: 'iife', write: false, target: 'es2020', logLevel: 'warning',
  });
  const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const html = fs.readFileSync('src/template.html', 'utf8')
    .replace('/*__BUNDLE__*/', () => js)
    .replace('</body>', () => inject + '</body>');
  fs.mkdirSync('dist', { recursive: true });
  fs.writeFileSync('dist/index.html', html);
  return html.length;
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scripts/build.mjs')) {
  const size = await bundle();
  console.log(`✔ dist/index.html (${(size / 1024).toFixed(0)} KB)`);
}
