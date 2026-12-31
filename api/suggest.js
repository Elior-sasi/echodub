// Receives "missing credit" reports and opens a GitHub issue in this repo.
// Needs the GH_TOKEN environment variable in Vercel (a fine-grained token with Issues: write on this repo).
import crypto from 'crypto';
import { verify, uidOf } from './me.js';
// The reporter's e-mail goes into the (public) issue only encrypted, with a key from GH_TOKEN; the admin page decrypts it.
const seal = (t, k) => { const iv = crypto.randomBytes(12), key = crypto.createHash('sha256').update('echodub-mail:' + k).digest(), c = crypto.createCipheriv('aes-256-gcm', key, iv); const e = Buffer.concat([c.update(t, 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), e]).toString('base64'); };
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  if (b.site) return res.status(200).json({ ok: true }); // spam trap
  const clip = (v, n) => String(v || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n).trim();
  const title = clip(b.title, 200), name = clip(b.name, 120);
  if (!title || !name) return res.status(400).json({ error: 'missing' });
  const token = process.env.GH_TOKEN;
  if (!token) return res.status(503).json({ error: 'not configured' });
  const url = /^https:\/\//.test(b.url || '') ? clip(b.url, 500) : '';
  // signed in with Google (Elior 29.12 "איך אדע מי הגיש בקשה?"): the account's name goes with the report, its e-mail only encrypted
  const who = b.idToken ? await verify(String(b.idToken)).catch(() => null) : null;
  let page = '';
  if (who) { try { const L = await fetch('https://raw.githubusercontent.com/Elior-sasi/echodub/main/public/links.json?t=' + Date.now()).then(r => r.ok ? r.json() : {}); page = L[uidOf(who.sub, token)] || ''; } catch (e) {} }
  const mail = who && who.email ? who.email : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clip(b.mail, 200)) ? clip(b.mail, 200) : '';
  const body = [`**כותר:** ${title}`, `**שם:** ${name}`, `**תפקיד או דמות:** ${clip(b.role, 200) || '-'}`, ...(/^[\d\s,\-–]{1,40}$/.test(String(b.seasons || '').trim()) && String(b.seasons).trim() ? [`**עונות:** ${String(b.seasons).trim()}`] : []),
    `**מקור:** ${url || '-'}`, `**הערה:** ${clip(b.note, 1000) || '-'}`, /^\d{4}$/.test(String(b.since || '')) && +b.since >= 1950 && +b.since <= new Date().getFullYear() ? `**שנת התחלה:** ${+b.since}` : '', b.prod != null ? `**מזהה באתר:** ${Number(b.prod)}` : '', who ? `**נשלח ע״י:** ${clip(who.name, 120) || 'חשבון גוגל'}` : '', page ? `**דף באתר:** ${page}` : '', mail ? `**מייל (מוצפן):** ${seal(mail, token)}` : ''].filter(Boolean).join('\n\n');
  const r = await fetch('https://api.github.com/repos/Elior-sasi/echodub/issues', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'echodub' },
    body: JSON.stringify({ title: `קרדיט חסר: ${name} ב${title}`, body, labels: ['דיווח'] }),
  });
  if (!r.ok) return res.status(502).json({ error: 'github ' + r.status });
  if (process.env.NTFY_TOPIC) { try { await fetch('https://ntfy.sh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: process.env.NTFY_TOPIC, title: `דיווח: ${name} ב${title}`, message: clip(b.role, 200) || clip(b.note, 200) || 'דיווח חדש מהאתר', tags: ['memo'], actions: [{ action: 'view', label: 'פתיחה בדף הניהול', url: 'https://www.echodub.org/admin?tab=wait' }] }) }); } catch (e) {} }
  return res.status(200).json({ ok: true });
}
