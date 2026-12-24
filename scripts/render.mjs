// Head tags and site files from src/content.js, at build time.
// renderTemplate() fills the <!--@seo--> marker; siteFiles() writes robots.txt and sitemap.xml.
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// a fresh import each build, so the dev server picks up edits to content.js
const content = () => import(pathToFileURL(path.resolve('src/content.js')).href + '?t=' + Date.now());

export async function renderTemplate(html) {
  const { SITE, SKILLS, TOOLS, EDUCATION } = await content();
  const person = {
    '@context': 'https://schema.org', '@type': 'Person', name: SITE.name, jobTitle: SITE.positioning.replace(/ for .*/, ''),
    description: SITE.seo.description, url: SITE.url, image: SITE.url + '/og.png', email: 'mailto:' + SITE.email, telephone: SITE.phone.tel,
    address: { '@type': 'PostalAddress', addressCountry: 'PK' },
    alumniOf: { '@type': 'CollegeOrUniversity', name: EDUCATION[0].school },
    knowsAbout: [...SKILLS, ...TOOLS.flatMap((g) => g.tools)],
    sameAs: [SITE.linkedin, SITE.instagram].filter(Boolean),
  };
  const parts = {
    seo: `<title>${esc(SITE.seo.title)}</title>
<meta name="description" content="${esc(SITE.seo.description)}" />
<link rel="canonical" href="${SITE.url}/" />
<meta property="og:type" content="website" />
<meta property="og:url" content="${SITE.url}/" />
<meta property="og:title" content="${esc(SITE.seo.title)}" />
<meta property="og:description" content="${esc(SITE.seo.description)}" />
<meta property="og:image" content="${SITE.url}/og.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${esc(SITE.name)}, ${esc(SITE.positioning)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(SITE.seo.title)}" />
<meta name="twitter:description" content="${esc(SITE.seo.description)}" />
<meta name="twitter:image" content="${SITE.url}/og.png" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<script type="application/ld+json">${JSON.stringify(person).replace(/</g, '\\u003c')}</script>`,
  };
  return html.replace(/<!--@([\w-]+)-->/g, (m, k) => {
    if (!(k in parts)) throw new Error('unknown template marker ' + m);
    return parts[k];
  });
}

export async function siteFiles() {
  const { SITE } = await content();
  return {
    'robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`,
    'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE.url}/</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod><priority>1.0</priority></url>\n</urlset>\n`,
  };
}
