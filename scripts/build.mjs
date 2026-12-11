// Production build: bundles src/main.js and inlines it into src/template.html
// -> dist/index.html (one self-contained file that also works by double-click).
import { build } from 'esbuild';
import fs from 'node:fs';
import { renderTemplate, siteFiles } from './render.mjs';

export async function bundle({ minify = true, inject = '' } = {}) {
  const r = await build({
    entryPoints: ['src/main.js'], bundle: true, minify, sourcemap: minify ? false : 'inline',
    format: 'iife', write: false, target: 'es2020', logLevel: 'warning',
  });
  const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  // __ASSET:name.webp__ in the template becomes that file from assets/ as a data URI, so the page stays one file
  const html = (await renderTemplate(fs.readFileSync('src/template.html', 'utf8')))
    .replace(/__ASSET:([\w.-]+\.(webp|jpg|png))__/g, (_, f, ext) =>
      `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${fs.readFileSync(`assets/${f}`).toString('base64')}`)
    .replace('/*__BUNDLE__*/', () => js)
    .replace('</body>', () => inject + '</body>');
  fs.mkdirSync('dist', { recursive: true });
  fs.writeFileSync('dist/index.html', html);
  // files served next to the page: share image, icons, robots and sitemap
  for (const f of ['og.png', 'apple-touch-icon.png', 'favicon.svg']) if (fs.existsSync('assets/' + f)) fs.copyFileSync('assets/' + f, 'dist/' + f);
  for (const [f, body] of Object.entries(await siteFiles())) fs.writeFileSync('dist/' + f, body);
  return html.length;
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scripts/build.mjs')) {
  const size = await bundle();
  console.log(`✔ dist/index.html (${(size / 1024).toFixed(0)} KB)`);
}
