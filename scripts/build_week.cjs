// "השבוע באקודאב": a ready-to-post weekly summary from the last 7 days of public/feed.json (Elior 27.12).
// Writes public/week.txt (the post, Hebrew, with links) and public/week.json. Muse reads it once a week and posts it
// to the Facebook page / WhatsApp channel.
const fs = require('fs'), path = require('path');
const { buildSlugs } = require('../public/slug.js');
const ROOT = path.join(__dirname, '..'), PUB = path.join(ROOT, 'public'), SITE = 'https://www.echodub.org';
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const D = rd(path.join(PUB, 'data.json')), feed = rd(path.join(PUB, 'feed.json'), { ev: [] });
const N = D.names, K = D.kinds;
for (const p of D.prods) p.cr = p.cr.map(c => [N[c[0]], K[c[1]], c[2] || '']);
buildSlugs(D.prods);
const byKey = new Map(D.prods.map(p => [p.title + '|' + (p.y1 || ''), p]));
const now = new Date(), from = new Date(now - 7 * 864e5);
const iso = d => d.toISOString().slice(0, 10), fd = d => `${d.getDate()}.${d.getMonth() + 1}`;
const ev = feed.ev.filter(e => e.d > iso(from) && e.d <= iso(now));
const url = p => SITE + '/p/' + p.slug;  // readable Hebrew address; WhatsApp and Facebook make it a link
const newT = [...new Set(ev.filter(e => e.e === 'tt').map(e => e.k))].map(k => byKey.get(k)).filter(Boolean);
const ops = [...new Set(ev.filter(e => e.e === 'op').map(e => e.k))].map(k => byKey.get(k)).filter(Boolean);
const crs = ev.filter(e => e.e === 'cr' && !e.nt);
const crT = new Map(); for (const e of crs) { const p = byKey.get(e.k); if (!p) continue; if (!crT.has(p)) crT.set(p, new Set()); crT.get(p).add(e.n); }
const kindOf = p => p.kind && p.kind !== 'אחר' ? p.kind : '';
const lines = [`🎙️ השבוע באקודאב (${fd(from)}-${fd(now)})`, ''];
if (newT.length) {
  lines.push('✨ חדש באתר:');
  for (const p of newT.slice(0, 8)) lines.push(`• ${p.title}${p.y1 ? ` (${p.y1})` : ''}${kindOf(p) ? ' - ' + kindOf(p) : ''}, ${p.cr.length} קרדיטים\n${url(p)}`);
  if (newT.length > 8) lines.push(`ועוד ${newT.length - 8} כותרים`);
  lines.push('');
}
if (ops.length) {
  lines.push('🎬 פתיחים מדובבים שעלו:');
  for (const p of ops.slice(0, 8)) lines.push(`• ${p.title}${p.y1 ? ` (${p.y1})` : ''}\n${url(p)}`);
  lines.push('');
}
if (crT.size) {
  const top = [...crT.entries()].sort((a, b) => b[1].size - a[1].size);
  const names = new Set(crs.map(e => e.n));
  lines.push(`🗂️ קרדיטים חדשים: ${names.size} שמות נוספו ב-${crT.size} כותרים, בין השאר:`);
  for (const [p, s] of top.slice(0, 5)) lines.push(`• ${p.title} - ${[...s].slice(0, 3).join(', ')}${s.size > 3 ? ` ועוד ${s.size - 3}` : ''}`);
  lines.push('');
}
const empty = !newT.length && !ops.length && !crT.size;
if (!empty) lines.push(`כל החדש באתר: ${SITE}/new`, 'חסר קרדיט? ספרו לנו באתר 💙');
fs.writeFileSync(path.join(PUB, 'week.txt'), empty ? 'אין חדש השבוע' : lines.join('\n') + '\n');
fs.writeFileSync(path.join(PUB, 'week.json'), JSON.stringify({ from: iso(from), to: iso(now), empty, titles: newT.length, openings: ops.length, credits: crs.length, at: now.toISOString() }));
console.log(empty ? 'week: nothing new' : `week: ${newT.length} titles, ${ops.length} openings, ${crs.length} credits`);
