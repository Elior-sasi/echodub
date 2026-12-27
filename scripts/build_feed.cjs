// What changed on the site since the last run, for the "המעקב שלי" page (Elior 27.12).
// Compares the site as shown (data.json + hand edits in overrides.json + openings.json) with a snapshot
// of the last run (data/feed-snap.json) and adds the new credits / titles / openings to public/feed.json.
// The first run only takes the snapshot. Keeps 120 days, at most 4000 events.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), PUB = path.join(ROOT, 'public');
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const D = rd(path.join(PUB, 'data.json')), OV = rd(path.join(PUB, 'overrides.json'), {}), OPS = rd(path.join(PUB, 'openings.json'), {});
const N = D.names, K = D.kinds;
for (const p of D.prods) p.cr = p.cr.map(c => [N[c[0]], K[c[1]], c[2] || '']);
{ // an edit saved before the title's year changed still finds its title (same rule as the site / prerender)
  const have = new Set(D.prods.map(p => p.title + '|' + (p.y1 || '')));
  for (const k of Object.keys(OV)) {
    if (k[0] === '_' || have.has(k)) continue;
    const [t, y] = k.split('|'), c = D.prods.filter(p => p.title === t || (p.aka || []).includes(t));
    const m = c.length === 1 ? c : c.filter(p => String(p.premiere || '').slice(0, 4) === y);
    const key = m.length === 1 ? m[0].title + '|' + (m[0].y1 || '') : null;
    if (key && !OV[key]) OV[key] = OV[k];
  }
}
const same = (c, x) => c[0] === x[0] && c[1] === x[1] && (c[2] || '') === (x[2] || '');
for (const p of D.prods) {
  const o = OV[p.title + '|' + (p.y1 || '')] || {};
  if (o.del) p.cr = p.cr.filter(c => !o.del.some(x => same(c, x)) || (o.add || []).some(x => x[0] === c[0] && x[1] === c[1]));
  if (o.add) for (const x of o.add) if (!p.cr.some(c => c[0] === x[0] && c[1] === x[1])) p.cr.push([x[0], x[1], x[2] || '']);
}
const MERGE = OV._people || {};
for (const p of D.prods) for (const c of p.cr) if (MERGE[c[0]]) c[0] = MERGE[c[0]];
const TM = OV._tmerge || {};
const h = s => crypto.createHash('sha1').update(s).digest('base64').slice(0, 11);
const shown = D.prods.filter(p => p.cr.length);
const cur = { c: {}, t: new Set(), o: new Set() };
for (const p of shown) {
  const key = p.title + '|' + (p.y1 || '');
  cur.t.add(key);
  for (const c of p.cr) cur.c[h(c[0] + '\t' + key)] = [c[0], key, c[2], c[1]];
}
for (const [k, v] of Object.entries(OPS)) for (const e of [].concat(v)) { const u = e.mp4 || e.yt || e.fb || e.vimeo; if (u) cur.o.add(k + '\t' + u); }
const snapF = path.join(ROOT, 'data', 'feed-snap.json'), feedF = path.join(PUB, 'feed.json');
const snap = rd(snapF, null), feed = rd(feedF, { ev: [] });
const day = new Date().toISOString().slice(0, 10);
let added = 0;
if (snap) {
  const oc = new Set(snap.c), ot = new Set(snap.t), oo = new Set(snap.o);
  const newT = new Set([...cur.t].filter(k => !ot.has(k)));
  for (const k of newT) { feed.ev.push({ d: day, e: 'tt', k }); added++; }
  for (const [hh, [n, k, r, kd]] of Object.entries(cur.c)) {
    if (oc.has(hh)) continue;
    feed.ev.push(Object.assign({ d: day, e: 'cr', n, k }, r ? { r } : {}, kd !== 'cast' ? { kd } : {}, newT.has(k) ? { nt: 1 } : {})); added++;
  }
  for (const x of cur.o) if (!oo.has(h(x))) { const [k] = x.split('\t'); if (cur.t.has(k)) { feed.ev.push({ d: day, e: 'op', k }); added++; } }
}
const cutoff = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
feed.ev = feed.ev.filter(e => e.d >= cutoff).slice(-4000);
feed.at = new Date().toISOString();
fs.writeFileSync(feedF, JSON.stringify(feed));
fs.writeFileSync(snapF, JSON.stringify({ c: Object.keys(cur.c).sort(), t: [...cur.t].sort(), o: [...cur.o].map(h).sort() }));
console.log(snap ? `feed: ${added} new events, ${feed.ev.length} kept` : 'feed: first run, snapshot taken');
