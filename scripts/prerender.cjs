// Runs on Vercel at deploy time: writes a ready-made page for every title and every person,
// plus sitemap.xml, so search engines see real content at a real address (/p/..., /n/...).
// The site's own script takes over as soon as a page opens.
const fs = require('fs');
const path = require('path');
const { slugBase, nameSlug, buildSlugs } = require('../public/slug.js');
const NOT_PERSON = new Set(['דרגון בול ישראל']);  // same list as the site

const PUB = path.join(__dirname, '..', 'public');
const SITE = (process.env.SITE_URL || 'https://www.echodub.org').replace(/\/$/, '');
const KIND = { director: 'בימוי דיבוב', producer: 'הפקת דיבוב', music: 'מוזיקה ושירה', other: 'תפקידים נוספים', cast: 'מדבבים', guest: 'מדבבים אורחים' };
const ORDER = ['director', 'producer', 'music', 'other', 'cast', 'guest'];

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const enc = s => encodeURIComponent(s);
const cut = (s, n) => s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
const yrs = p => p.y1 ? (p.y2 && p.y2 !== p.y1 ? `${p.y1}-${p.y2}` : String(p.y1)) : '';

const D = JSON.parse(fs.readFileSync(path.join(PUB, 'data.json'), 'utf8'));
let OV = {};
try { OV = JSON.parse(fs.readFileSync(path.join(PUB, 'overrides.json'), 'utf8')); } catch (e) {}
const N = D.names, K = D.kinds;
for (const p of D.prods) {
  p.cr = p.cr.map(c => [N[c[0]], K[c[1]], c[2] || '']);
  const s = p.poster;
  if (s) p.poster = s[0] === 't' ? 'https://image.tmdb.org/t/p/w342' + s.slice(1) : s[0] === 'w' ? 'https://static.wikia.nocookie.net/' + s.slice(1) : s;
}
buildSlugs(D.prods); // same addresses as the site, worked out before hand edits
{ // an edit saved before the title's year changed still finds its title (same rule as the site)
  const have = new Set(D.prods.map(p => p.title + '|' + (p.y1 || '')));
  for (const k of Object.keys(OV)) {
    if (k[0] === '_' || have.has(k)) continue;
    const [t, y] = k.split('|'), c = D.prods.filter(p => p.title === t || (p.aka || []).includes(t));
    const m = c.length === 1 ? c : c.filter(p => String(p.premiere || '').slice(0, 4) === y);
    const key = m.length === 1 ? m[0].title + '|' + (m[0].y1 || '') : null;
    if (key && !OV[key]) OV[key] = OV[k];
  }
}
for (const p of D.prods) {
  const o = OV[p.title + '|' + (p.y1 || '')] || {};
  for (const k of ['platform', 'studio', 'y1', 'y2', 'ongoing', 'genres']) if (k in o) p[k] = o[k];
  if (p.platform && /vod/i.test(p.platform)) p.platform = [...new Set(p.platform.split(/\s*,\s*/).map(x => /vod/i.test(x) ? 'VOD' : x))].join(', ');
  if (o.tposter) p.poster = 'https://image.tmdb.org/t/p/w342' + o.tposter;  // approved in the poster review queue
  if (o.poster) p.poster = SITE + o.poster;
  else if (o.noposter) p.poster = '';  // a wrong poster taken off by hand
  if (o.kind) p.kind = o.kind;
  // credits added or taken off by hand in the admin page (same rule as the site)
  const same = (c, x) => c[0] === x[0] && c[1] === x[1] && (c[2] || '') === (x[2] || '');
  if (o.del) {
    const used = new Set();  // a line taken off and added back with another role (a season added) keeps its place
    if (o.add) p.cr.forEach((c, i) => {
      if (!o.del.some(x => same(c, x))) return;
      const r = o.add.find(x => x[0] === c[0] && x[1] === c[1] && !used.has(x));
      if (r) { used.add(r); p.cr[i] = [c[0], c[1], r[2] || '']; }
    });
    p.cr = p.cr.filter(c => !o.del.some(x => same(c, x)));
  }
  if (o.add) for (const x of o.add) {
    if (p.cr.some(c => same(c, x))) continue;
    const bare = x[2] && p.cr.find(c => c[0] === x[0] && c[1] === x[1] && !c[2]);  // keeps its place, gets the role
    if (bare) { bare[2] = x[2]; continue; }
    // goes with its own kind, after the last one of that kind with a role (same rule as the site)
    const row = [x[0], x[1], x[2] || ''];
    let at = -1, any = -1, first = -1;
    p.cr.forEach((c, i) => { if (c[1] === row[1]) { if (first < 0) first = i; any = i; if (c[2] || !row[2]) at = i; } });
    const i = row[2] ? (at >= 0 ? at + 1 : first >= 0 ? first : p.cr.length) : (any >= 0 ? any + 1 : p.cr.length);
    p.cr.splice(i, 0, row);
  }
  if (o.add) p.cr = p.cr.filter(c => c[2] || !p.cr.some(x => x !== c && x[0] === c[0] && x[1] === c[1] && x[2]));
}
const MERGE = OV._people || {};  // two names of one person, joined in the admin page
for (const p of D.prods) for (const c of p.cr) if (MERGE[c[0]]) c[0] = MERGE[c[0]];
const shown = D.prods.filter(p => p.cr.length || p.now);
const people = new Map();
for (const p of shown) for (const c of p.cr) {
  if (NOT_PERSON.has(c[0])) continue;  // a group credited like a person: no page
  if (!people.has(c[0])) people.set(c[0], []);
  people.get(c[0]).push({ p, k: c[1], r: c[2] });
}
let PHOTOS = {}; try { PHOTOS = JSON.parse(fs.readFileSync(path.join(PUB, 'photos.json'), 'utf8')); } catch (e) {}  // photos Elior uploaded in the admin page
for (const [a, b] of Object.entries(MERGE)) if (PHOTOS[a] && !PHOTOS[b]) PHOTOS[b] = PHOTOS[a];  // a merged name keeps either spelling's photo
const NSL = new Map(), used = new Set();
for (const n of people.keys()) { const s = nameSlug(n); let k = s, i = 2; while (used.has(k)) k = s + '-' + i++; used.add(k); NSL.set(n, k); }
const pl = p => '/p/' + enc(p.slug), nl = n => '/n/' + enc(NSL.get(n));

const ASSET_V = String(process.env.VERCEL_GIT_COMMIT_SHA || Date.now()).slice(0, 8);  // cache-bust app.js / app.css (iPhone kept old copies)
const shell = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8').replace(/(href|src)="\/(app\.css|app\.js)(\?v=[^"]*)?"/g, (m, a, f) => `${a}="/${f}?v=${ASSET_V}"`);
fs.writeFileSync(path.join(PUB, 'index.html'), shell);
const LOADING = '<div class="wrap" id="view"><div class="skel" role="status"><span class="sr">טוען את המאגר...</span><div class="sk-card" aria-hidden="true"><div class="sk sk-p"></div><div class="sk-col"><div class="sk sk-t"></div><div class="sk sk-l"></div><div class="sk sk-l2"></div></div></div><div class="sk sk-row" aria-hidden="true"></div><div class="sk sk-row" aria-hidden="true"></div><div class="sk sk-row s2" aria-hidden="true"></div></div></div>';
if (!shell.includes(LOADING) || !shell.includes('<title>')) throw new Error('index.html changed; update prerender');

// share picture (design A, Elior 26.12): made by /api/og from the details given here; a picture set by hand ("ogimage") wins
const num = n => Number(n).toLocaleString('he-IL');
const ogUrl = o => o.hand || `${SITE}/api/og?` + new URLSearchParams(Object.entries({ h: o.h, k: o.k || '', s: o.s || '', i: o.i || '', r: o.r ? '1' : '', v: o.r ? '2' : '' }).filter(([, v]) => v)).toString();
function page(url, title, desc, body, img, type, ld, og) {
  const head = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(desc)}">`,
    `<link rel="canonical" href="${SITE}${url}">`,
    `<meta property="og:type" content="${type || 'website'}">`,
    `<meta property="og:site_name" content="אקודאב">`,
    `<meta property="og:locale" content="he_IL">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${SITE}${url}">`,
    `<meta property="og:image" content="${esc(og ? ogUrl(og) : SITE + '/og.jpg')}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(desc)}">`,
    `<meta name="twitter:image" content="${esc(og ? ogUrl(og) : SITE + '/og.jpg')}">`,
    ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : '',
  ].filter(Boolean).join('\n');
  return shell.replace(/<meta (?:property="og:[^"]+"|name="twitter:[^"]+")[^>]*>\n?/g, '').replace(/<meta name="description"[^>]*>\n?/, '').replace(/<title>[^<]*<\/title>/, head)
    // the plain page for search engines and no-JS readers stays in the HTML, but with JavaScript on the skeleton shows until the real page draws
    // (Elior 29.12: the bare list showed for a few seconds when opening a link)
    .replace(LOADING, LOADING.slice(0, -'</div>'.length) + `<div class="pre">${body}</div></div>`);
}
// short links /a/<id> (Elior 29.12): the same id as sid() in app.js; a small page with the full page's share card that moves on to the full page
const sid = s => { let h = 0x811c9dc5; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
const SHORTS = new Set();
function writeShort(key, url, html) {
  const id = sid(key); if (SHORTS.has(id)) return; SHORTS.add(id);
  const metas = (html.match(/<(?:title|meta (?:property|name)="(?:og|twitter):)[^>]*>(?:[^<]*<\/title>)?/g) || []).join('\n').replace(/(<meta property="og:url" content=")[^"]*/, '$1' + SITE + '/a/' + id);
  const to = JSON.stringify(url).replace(/</g, '\\u003c');
  const dir = path.join(PUB, 'a', id); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><link rel="canonical" href="${SITE}${url}">\n${metas}\n<meta http-equiv="refresh" content="0;url=${esc(url)}"><script>location.replace(${to}+location.search+location.hash)</script></head><body style="background:#0B0B0D;color:#fff;font:18px sans-serif;padding:24px"><a href="${esc(url)}" style="color:#6FA8FF">המשך לדף</a></body></html>`);
}
function write(rel, html) {
  const dir = path.join(PUB, rel);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
}

// a page per title
for (const p of shown) {
  const y = yrs(p);
  const voices = p.cr.filter(c => c[1] === 'cast' || c[1] === 'guest');
  const dir = p.cr.filter(c => c[1] === 'director').map(c => c[0]);
  const t = `${p.title}${y ? ` (${y})` : ''} - מדבבים וצוות הדיבוב | אקודאב`;
  const lead = voices.slice(0, 6).map(c => c[2] ? `${c[0]} (${c[2]})` : c[0]).join(', ');
  const desc = cut([
    `${p.kind === 'סדרה' ? 'הסדרה' : p.kind === 'סרט' ? 'הסרט' : ''} ${p.title}${p.orig ? ` (${p.orig})` : ''}${y ? `, ${y}` : ''}: מי דיבב בעברית.`.trim(),
    lead ? `מדבבים: ${lead}${voices.length > 6 ? ' ועוד' : ''}.` : '',
    dir.length ? `בימוי דיבוב: ${dir.join(', ')}.` : '',
    p.studio ? `אולפן: ${p.studio}.` : '',
  ].filter(Boolean).join(' '), 160);
  const facts = [
    p.kind && p.kind !== 'אחר' ? p.kind : '', y, p.platform, p.studio ? 'אולפן ' + p.studio : '',
  ].filter(Boolean).map(esc).join(' · ');
  const secs = ORDER.map(k => {
    const L = p.cr.filter(c => c[1] === k);
    if (!L.length) return '';
    return `<section class="sec"><h2>${k === 'guest' && p.kind !== 'סדרה' ? 'קולות נוספים' : KIND[k]}</h2><ul>${L.map(c => `<li>${NOT_PERSON.has(c[0]) ? esc(c[0]) : `<a href="${nl(c[0])}">${esc(c[0])}</a>`}${c[2] ? ` - ${esc(c[2])}` : ''}</li>`).join('')}</ul></section>`;
  }).join('');
  const body = `<div class="stack"><h1>${esc(p.title)}</h1>${p.orig ? `<p lang="en" dir="auto">${esc(p.orig)}</p>` : ''}${facts ? `<p>${facts}</p>` : ''}`
    + (p.poster ? `<img src="${esc(p.poster)}" alt="כרזה: ${esc(p.title)}" width="171" referrerpolicy="no-referrer">` : '')
    + (p.plot ? `<p>${esc(p.plot)}</p>` : '') + secs + '</div>';
  const ld = { '@context': 'https://schema.org', '@type': p.kind === 'סרט' ? 'Movie' : p.kind === 'סדרה' ? 'TVSeries' : 'CreativeWork',
    name: p.title, inLanguage: 'he', url: SITE + pl(p), ...(p.orig ? { alternateName: p.orig } : {}), ...(p.y1 ? { datePublished: String(p.y1) } : {}),
    ...(p.poster ? { image: p.poster } : {}), ...(p.plot ? { description: p.plot } : {}),
    ...(p.studio ? { productionCompany: p.studio.split(', ').map(x => ({ '@type': 'Organization', name: x })) } : {}),
    ...(dir.length ? { director: dir.map(x => ({ '@type': 'Person', name: x, url: SITE + nl(x) })) } : {}),
    ...(voices.length ? { actor: voices.filter(c => !NOT_PERSON.has(c[0])).slice(0, 60).map(c => ({ '@type': 'PerformanceRole', roleName: c[2] || undefined, actor: { '@type': 'Person', name: c[0], url: SITE + nl(c[0]) } })) } : {}) };
  const nv = new Set(voices.map(c => c[0])).size;
  const og = { hand: (OV[p.title + '|' + (p.y1 || '')] || {}).ogimage, h: p.title, i: p.poster,
    k: [p.kind && p.kind !== 'אחר' ? p.kind : '', y, (p.platform || '').split(', ')[0]].filter(Boolean).join(' · '),
    s: [nv ? (nv === 1 ? 'מדבב אחד' : `${num(nv)} מדבבים`) : '', dir.length ? `בימוי דיבוב: ${dir[0]}` : ''].filter(Boolean).join(' · ') };
  { const html = page(pl(p), t, desc, body, p.poster, p.kind === 'סרט' ? 'video.movie' : p.kind === 'סדרה' ? 'video.tv_show' : 'website', ld, og); write('p/' + p.slug, html); writeShort('t:' + p.title + '|' + (p.y1 || ''), pl(p), html); }
}

// a page per person
for (const [n, L] of people) {
  const byP = new Map();
  for (const x of L) { if (!byP.has(x.p)) byP.set(x.p, []); byP.get(x.p).push(x); }
  const list = [...byP].sort((a, b) => (b[0].y1 || 0) - (a[0].y1 || 0));
  const roles = [...new Set(L.map(x => x.k === 'guest' ? 'cast' : x.k))].map(k => KIND[k]);
  const t = `${n} - קרדיטים בדיבוב | אקודאב`;
  const top = list.slice(0, 6).map(([p, xs]) => { const ch = xs.find(x => (x.k === 'cast' || x.k === 'guest') && x.r); return ch ? `${p.title} (${ch.r})` : p.title; }).join(', ');
  const desc = cut(`${n}: ${list.length === 1 ? 'הפקה אחת' : list.length + ' הפקות'} בדיבוב לעברית (${roles.join(', ')}). ${top}${list.length > 6 ? ' ועוד' : ''}.`, 160);
  const body = `<div class="stack"><h1>${esc(n)}</h1><p>${esc(roles.join(' · '))}</p><section class="sec"><h2>הפקות</h2><ul>`
    + list.map(([p, xs]) => `<li><a href="${pl(p)}">${esc(p.title)}</a>${p.y1 ? ` (${p.y1})` : ''} - ${xs.map(x => esc(x.r || KIND[x.k])).join(', ')}</li>`).join('')
    + '</ul></section></div>';
  const pimg = PHOTOS[n] ? 'https://raw.githubusercontent.com/Elior-sasi/echodub/main/public/' + PHOTOS[n].replace(/^\//, '') : null;
  const pld = { '@context': 'https://schema.org', '@type': 'Person', name: n, url: SITE + nl(n), ...(pimg ? { image: pimg } : {}),
    jobTitle: roles.join(', '), performerIn: list.slice(0, 40).map(([p]) => ({ '@type': p.kind === 'סרט' ? 'Movie' : p.kind === 'סדרה' ? 'TVSeries' : 'CreativeWork', name: p.title, url: SITE + pl(p) })) };
  const JOB = { cast: 'דיבוב', guest: 'דיבוב', director: 'בימוי דיבוב', producer: 'הפקת דיבוב', music: 'מוזיקה ושירה', other: 'צוות הדיבוב' };
  const chars = new Set(L.filter(x => (x.k === 'cast' || x.k === 'guest') && x.r).flatMap(x => x.r.split('/').map(r => r.trim()).filter(r => r && r !== 'דמויות שונות').map(r => x.p.title + '|' + (x.p.y1 || '') + '|' + r))).size;  // counted like the site
  const og = { h: n, i: pimg, r: !!pimg, k: [...new Set(L.map(x => JOB[x.k]).filter(Boolean))].slice(0, 2).join(' · '),
    s: [list.length === 1 ? 'הפקה אחת' : `${num(list.length)} הפקות`, chars > 1 ? `${num(chars)} דמויות` : ''].filter(Boolean).join(' · ') };
  { const html = page(nl(n), t, desc, body, pimg, 'profile', pld, og); write('n/' + NSL.get(n), html); writeShort('n:' + n, nl(n), html); }  // the person's share picture: design A with the round photo
}

// sitemap
const day = D.updated || new Date().toISOString().slice(0, 10);
const urls = ['/', '/browse', '/new', '/voices', '/directors'].concat(shown.map(pl), [...people.keys()].map(nl));
fs.writeFileSync(path.join(PUB, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + urls.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${day}</lastmod></url>`).join('\n') + '\n</urlset>\n');
console.log(`prerender: ${shown.length} titles, ${people.size} people, ${urls.length} urls`);
