// Runs before every deploy (Vercel build) and before pushes: opens the site in a fake browser
// (jsdom) with the files in this commit and checks the main pages draw without errors.
// Any failure stops the deploy, so a broken app.js never reaches the live site (Elior 26.12).
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const PUB = path.join(__dirname, '..', 'public');
const errors = [];
const fail = m => { errors.push(m); };

// every JSON file the site reads must parse (the live ones are read from GitHub straight away)
for (const f of fs.readdirSync(PUB).filter(f => f.endsWith('.json'))) {
  try { JSON.parse(fs.readFileSync(path.join(PUB, f), 'utf8')); } catch (e) { fail(`${f}: ${e.message}`); }
}

const html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8')
  .replace(/<script[^>]*src="[^"]*"[^>]*><\/script>/g, '');  // scripts are added by hand below

const fileFor = url => {
  const u = new URL(url, 'https://www.echodub.org/');
  let p = u.pathname;
  if (u.hostname === 'raw.githubusercontent.com') p = '/' + p.split('/main/')[1].replace(/^public\//, '');
  else if (u.hostname !== 'www.echodub.org') return null;
  const f = path.join(PUB, decodeURIComponent(p));
  return fs.existsSync(f) && fs.statSync(f).isFile() ? f : null;
};

async function page(route) {
  const vc = new VirtualConsole();
  const errs = [];
  vc.on('jsdomError', e => errs.push(String(e.message || e)));
  vc.on('error', e => errs.push(String(e && e.message || e)));
  const dom = new JSDOM(html, { url: 'https://www.echodub.org' + route, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  w.fetch = async url => {
    const f = fileFor(String(url));
    if (!f) return { ok: false, status: 404, json: async () => ({}), text: async () => '' };
    const body = fs.readFileSync(f, 'utf8');
    return { ok: true, status: 200, json: async () => JSON.parse(body), text: async () => body };
  };
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.addEventListener('error', e => errs.push(String(e.error && e.error.stack || e.message)));
  w.addEventListener('unhandledrejection', e => errs.push(String(e.reason && e.reason.stack || e.reason)));
  for (const s of ['slug.js', 'app.js']) {
    try { w.eval(fs.readFileSync(path.join(PUB, s), 'utf8')); } catch (e) { errs.push(s + ': ' + (e.stack || e)); }
  }
  w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  let h1 = '';
  for (let i = 0; i < 60; i++) {  // up to 6 s for the data to load and the page to draw
    await new Promise(r => setTimeout(r, 100));
    const el = w.document.querySelector('#view h1');
    if (el && el.textContent.trim()) { h1 = el.textContent.trim(); const body = w.document.querySelector('#view').textContent; const leak = body.match(/\/\*[^]{0,60}|[^]{0,60}\*\//); if (leak) errs.push('code comment shown on the page: ' + leak[0].replace(/\s+/g, ' ')); break; }
  }
  const got = errs.slice();  // errors after the window is closed are the fake browser's, not the site's
  w.close();
  return { h1, errs: got };
}

(async () => {
  const D = JSON.parse(fs.readFileSync(path.join(PUB, 'data.json'), 'utf8'));
  const { buildSlugs, nameSlug } = require('../public/slug.js');
  for (const p of D.prods) p.cr = p.cr.map(c => [D.names[c[0]], D.kinds[c[1]], c[2] || '']);
  const slugs = buildSlugs(D.prods);
  const busy = D.prods.reduce((a, b) => (b.cr.length > a.cr.length ? b : a));
  const slugOf = p => (slugs && (slugs.get ? slugs.get(p) : null)) || p.slug;
  const counts = {};
  for (const p of D.prods) for (const c of p.cr) counts[c[0]] = (counts[c[0]] || 0) + 1;
  const person = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  const routes = [['/', null], ['/voices', 'מדבבים'], ['/voices?y=2025', 'מדבבים ב-2025'], ['/new', null], ['/browse', null], ['/search?q=' + encodeURIComponent('בובספוג'), null]];
  const ps = slugOf(busy);
  if (ps) routes.push(['/p/' + encodeURIComponent(ps), null]);
  routes.push(['/n/' + encodeURIComponent(nameSlug ? nameSlug(person) : person), null]);
  for (const [r] of routes) {
    const { h1, errs } = await page(r);
    if (errs.length) fail(`${decodeURIComponent(r)}: ${errs[0].split('\n').slice(0, 3).join(' | ')}`);
    else if (!h1) fail(`${decodeURIComponent(r)}: the page drew nothing`);
    else if (r !== '/nope' && /הדף לא נמצא|לא הצלחנו לטעון/.test(h1)) fail(`${decodeURIComponent(r)}: "${h1}"`);
    else console.log('ok', decodeURIComponent(r), '·', h1.slice(0, 40));
  }
  if (errors.length) { console.error('SMOKE FAILED\n' + errors.join('\n')); process.exit(1); }
  console.log('SMOKE OK');
})();
