// Fredlines build: markdown entries -> static pages.
// Source of truth: index.html (the site design) + content/fredlines/*.md (the writing).
// Output: dist/  (Vercel serves this folder)

import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { marked } from 'marked';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'index.html');
const CONTENT = path.join(ROOT, 'content', 'fredlines');
const OUT = path.join(ROOT, 'dist');
const SITE = 'https://freddavis.ai';
const HOME_COUNT = 3;

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function fail(msg) {
  console.error('BUILD FAILED: ' + msg);
  process.exit(1);
}

// ---------- dates ----------
function toDate(v) {
  if (v instanceof Date && !isNaN(v)) return v;
  const d = new Date(v);
  return isNaN(d) ? null : d;
}
function fmtDate(d, long) {
  // Date-only values arrive as UTC midnight: format in UTC so the day never shifts.
  // Values carrying a real time are shown in Central time.
  const dateOnly = d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0;
  return new Intl.DateTimeFormat('en-US', {
    month: long ? 'long' : 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: dateOnly ? 'UTC' : 'America/Chicago',
  }).format(d);
}

// ---------- load entries ----------
if (!fs.existsSync(CONTENT)) fail('content/fredlines is missing');

const entries = fs
  .readdirSync(CONTENT)
  .filter((f) => f.endsWith('.md'))
  .map((file) => {
    const raw = fs.readFileSync(path.join(CONTENT, file), 'utf8');
    const { data, content } = matter(raw);
    const slug = file.replace(/\.md$/, '');
    const date = toDate(data.date);
    if (!data.title) fail(`${file}: missing title`);
    if (!date) fail(`${file}: missing or invalid date`);
    return {
      file,
      slug,
      title: String(data.title),
      date,
      dateLabel: data.dateLabel ? String(data.dateLabel) : null,
      excerpt: data.excerpt ? String(data.excerpt) : '',
      draft: data.draft === true,
      html: marked.parse(content || ''),
    };
  })
  .filter((e) => !e.draft)
  .sort((a, b) => b.date - a.date || b.file.localeCompare(a.file));

if (!entries.length) fail('no published entries found — refusing to blank the homepage');

const cardDate = (e) => e.dateLabel || fmtDate(e.date, false);
const postDate = (e) => e.dateLabel || fmtDate(e.date, true);
const url = (e) => `/fredlines/${e.slug}/`;

const card = (e) => `      <a href="${url(e)}" class="fredline-card">
        <div class="fredline-date">${esc(cardDate(e))}</div>
        <div class="fredline-title">${esc(e.title)}</div>
        <p class="fredline-excerpt">${esc(e.excerpt)}</p>
      </a>`;

// ---------- pull design pieces from the live homepage source ----------
const src = fs.readFileSync(SRC, 'utf8');

const styleBlock = (src.match(/<style>[\s\S]*?<\/style>/) || [])[0];
const fontLinks = (src.match(/<link rel="preconnect"[^>]*>\s*<link href="https:\/\/fonts\.googleapis[^>]*>/) || [])[0];
const navBlock = (src.match(/<nav>[\s\S]*?<\/nav>/) || [])[0];
const footerBlock = (src.match(/<footer>[\s\S]*?<\/footer>/) || [])[0];
if (!styleBlock || !fontLinks || !navBlock || !footerBlock) fail('could not read style/fonts/nav/footer from index.html');

// On inner pages, in-page anchors must point back to the homepage.
const rebase = (html) => html.replace(/href="#/g, 'href="/#');
const nav = rebase(navBlock);
const footer = rebase(footerBlock);

const extraCss = `
<style>
/* Fredlines inner pages — uses the same tokens, fonts and components as the homepage */
.page-wrap { padding-top: 5.2rem; }
.archive-head { padding-bottom: 5rem; }
.archive-intro { font-size:0.97rem; font-weight:300; color:var(--ink-soft); line-height:1.8; max-width:560px; }
.post { max-width: 720px; margin: 0 auto; padding: 4rem 1.5rem 5rem; }
.post-back { font-family:'DM Mono',monospace; font-size:0.65rem; letter-spacing:0.2em; text-transform:uppercase; color:var(--ink-soft); text-decoration:none; display:inline-block; margin-bottom:2.5rem; transition:color 0.2s; }
.post-back:hover { color:var(--blue); }
.post-date { font-family:'DM Mono',monospace; font-size:0.65rem; letter-spacing:0.2em; text-transform:uppercase; color:var(--blue); margin-bottom:1rem; }
.post-title { font-family:'Bebas Neue',sans-serif; font-size:clamp(2.6rem,7vw,4.6rem); line-height:0.95; letter-spacing:0.01em; color:var(--ink); margin-bottom:2.5rem; }
.post-body { font-size:1.05rem; font-weight:300; line-height:1.85; color:var(--ink-mid); }
.post-body p { margin-bottom:1.4rem; }
.post-body h2 { font-family:'Bebas Neue',sans-serif; font-size:2rem; line-height:1; color:var(--ink); margin:2.6rem 0 1rem; font-weight:400; }
.post-body h3 { font-family:'Bebas Neue',sans-serif; font-size:1.5rem; line-height:1.05; color:var(--ink); margin:2rem 0 0.8rem; font-weight:400; }
.post-body a { color:var(--blue); }
.post-body strong { font-weight:500; color:var(--ink); }
.post-body ul, .post-body ol { margin:0 0 1.4rem 1.4rem; }
.post-body li { margin-bottom:0.4rem; }
.post-body blockquote { border-left:3px solid var(--blue); padding:0.2rem 0 0.2rem 1.4rem; margin:0 0 1.4rem; color:var(--ink); font-style:italic; }
.post-body img { max-width:100%; height:auto; display:block; margin:2rem 0; }
.post-body hr { border:none; border-top:1px solid var(--border); margin:2.5rem 0; }
.post-body code { font-family:'DM Mono',monospace; font-size:0.88em; background:var(--bg-alt); padding:0.1em 0.35em; }
.post-nav { display:flex; justify-content:space-between; gap:1.5rem; flex-wrap:wrap; margin-top:4rem; padding-top:2rem; border-top:1px solid var(--border); }
.post-nav a { font-family:'DM Mono',monospace; font-size:0.65rem; letter-spacing:0.14em; text-transform:uppercase; color:var(--ink-soft); text-decoration:none; max-width:48%; line-height:1.6; transition:color 0.2s; }
.post-nav a:hover { color:var(--blue); }
.post-nav .next { margin-left:auto; text-align:right; }
</style>`;

function page({ title, description, path: p, type = 'website', main }) {
  const canonical = SITE + p;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}/og-image.jpeg">
<meta property="og:url" content="${canonical}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="Fred Davis">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE}/og-image.jpeg">
<meta name="twitter:site" content="@TheFreddyD">
${fontLinks}
${styleBlock}
${extraCss}
</head>
<body>

${nav}

<div class="page-wrap">
${main}
</div>

${footer}

</body>
</html>
`;
}

// ---------- write output ----------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// 1) Homepage: identical to index.html except the Fredlines cards (newest 3).
const MARK = /<!-- FREDLINES:START[^>]*-->[\s\S]*?<!-- FREDLINES:END -->/;
if (!MARK.test(src)) fail('Fredlines markers not found in index.html');
const startTag = src.match(/<!-- FREDLINES:START[^>]*-->/)[0];
const homeCards = entries.slice(0, HOME_COUNT).map(card).join('\n');
const home = src.replace(MARK, `${startTag}\n${homeCards}\n      <!-- FREDLINES:END -->`);
fs.writeFileSync(path.join(OUT, 'index.html'), home);

// 2) Archive: every entry, newest first.
const archiveMain = `<section class="section fredlines-section archive-head" style="border-top:none;">
  <div class="section-inner">
    <div class="section-label">The Journal</div>
    <h1 class="section-title">ALL<br>FREDLINES</h1>
    <p class="archive-intro">Real talk. Building in public. The moments worth writing down — from the grind, the business, and the conversations that stick.</p>
    <div class="fredlines-grid">
${entries.map(card).join('\n')}
    </div>
  </div>
</section>`;
fs.mkdirSync(path.join(OUT, 'fredlines'), { recursive: true });
fs.writeFileSync(
  path.join(OUT, 'fredlines', 'index.html'),
  page({
    title: 'All Fredlines — Fred Davis',
    description: 'Real talk. Building in public. Every Fredlines entry from Fred Davis, newest first.',
    path: '/fredlines/',
    main: archiveMain,
  })
);

// 3) One permanent page per entry.
entries.forEach((e, i) => {
  const newer = entries[i - 1];
  const older = entries[i + 1];
  const main = `<article class="post">
  <a href="/fredlines/" class="post-back">← All Fredlines</a>
  <div class="post-date">${esc(postDate(e))}</div>
  <h1 class="post-title">${esc(e.title)}</h1>
  <div class="post-body">
${e.html}
  </div>
  <div class="post-nav">
    ${older ? `<a href="${url(older)}" class="prev">← ${esc(older.title)}</a>` : '<span></span>'}
    ${newer ? `<a href="${url(newer)}" class="next">${esc(newer.title)} →</a>` : ''}
  </div>
</article>`;
  const dir = path.join(OUT, 'fredlines', e.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    page({
      title: `${e.title} — Fredlines`,
      description: e.excerpt || e.title,
      path: url(e),
      type: 'article',
      main,
    })
  );
});

// 4) Static files that must ship with the site.
for (const f of ['og-image.jpeg']) {
  if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
}
for (const d of ['admin', 'assets']) {
  if (fs.existsSync(path.join(ROOT, d))) fs.cpSync(path.join(ROOT, d), path.join(OUT, d), { recursive: true });
}

// 5) Sitemap.
const urls = [
  { loc: SITE + '/' },
  { loc: SITE + '/fredlines/' },
  ...entries.map((e) => ({ loc: SITE + url(e), lastmod: e.date.toISOString().slice(0, 10) })),
];
fs.writeFileSync(
  path.join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n') +
    `\n</urlset>\n`
);

console.log(`Built ${entries.length} Fredlines entries -> dist/ (homepage shows newest ${Math.min(HOME_COUNT, entries.length)})`);
