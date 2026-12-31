// One-tap approve / reject from the admin's phone notification (ntfy, Elior 29.12).
// The link carries an HMAC of the request number and the choice, made with ADMIN_PASSWORD; it works only while the request is open.
import crypto from 'node:crypto';
import { applyMe } from './_meapply.js';

const REPO = 'Elior-sasi/echodub';
export const sig = (n, ok) => crypto.createHmac('sha256', 'act:' + (process.env.ADMIN_PASSWORD || '')).update(n + ':' + (ok ? 1 : 0)).digest('base64url').slice(0, 24);
const MARK = /<!-- me:(\{.*?\}) -->/;

export default async function handler(req, res) {
  const q = Object.fromEntries(new URL(req.url, 'https://x').searchParams);
  const n = Number(q.n), ok = q.ok === '1', token = process.env.GH_TOKEN;
  const page = (msg, code = 200) => { res.statusCode = code; res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
    res.end(`<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>אקודאב</title><body style="background:#0B0B0D;color:#fff;font:20px sans-serif;padding:28px"><p>${msg}</p><p><a style="color:#6FA8FF" href="/admin?tab=wait">לדף הניהול</a></p></body></html>`); };
  if (!process.env.ADMIN_PASSWORD || !token) return page('לא מוגדר.', 503);
  const want = Buffer.from(sig(n, ok)), got = Buffer.from(String(q.s || ''));
  if (!Number.isInteger(n) || n < 1 || want.length !== got.length || !crypto.timingSafeEqual(want, got)) { await new Promise(r => setTimeout(r, 1200)); return page('הקישור לא תקין.', 401); }
  const gh = async (path, method = 'GET', body) => {
    const r = await fetch('https://api.github.com/repos/' + REPO + path, { method, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'echodub' }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 404 && method === 'GET') return null;
    if (!r.ok) throw new Error(path + ' ' + r.status);
    return r.json();
  };
  const putJson = async (file, change, msg) => {
    for (let i = 0; i < 3; i++) {
      const cur = await gh(`/contents/public/${file}?ref=main`);
      const all = cur ? JSON.parse(Buffer.from(cur.content, 'base64').toString('utf8') || '{}') : {};
      change(all);
      try { await gh(`/contents/public/${file}`, 'PUT', { message: msg, branch: 'main', content: Buffer.from(JSON.stringify(all, null, 1)).toString('base64'), ...(cur ? { sha: cur.sha } : {}) }); return; }
      catch (e) { if (i === 2) throw e; await new Promise(r => setTimeout(r, 400)); }
    }
  };
  try {
    const i = await gh('/issues/' + n);
    if (!i) return page('הבקשה לא נמצאה.', 404);
    if (i.state !== 'open') return page('הבקשה הזו כבר טופלה.');
    const m = MARK.exec(i.body || ''); let j = null; try { j = m ? JSON.parse(m[1]) : null; } catch (e) {}
    if (!j || !['link', 'kf', 'details', 'fix'].includes(j.kind) && ok) return page('את הבקשה הזו מאשרים בדף הניהול.');
    if (ok && j.kind === 'link') await putJson('links.json', L => { L[j.uid] = j.name; }, 'קישור מדבב: ' + j.name);
    if (ok && j.kind === 'kf') {
      const code = ((i.body || '').match(/```json\n([\s\S]*?)\n```/) || [])[1] || '[]';
      const list = JSON.parse(code).slice(0, 10).map(x => ({ t: String(x.t || '').slice(0, 300), r: String(x.r || '').slice(0, 200) })).filter(x => x.t);
      await putJson('kf.json', K => { if (list.length) K[j.name] = list; else delete K[j.name]; }, 'דמויות בולטות: ' + j.name);
    }
    if (ok && (j.kind === 'details' || j.kind === 'fix')) await applyMe(gh, j, i.body);
    if (j && ['photo', 'charimg', 'bug', 'msg'].includes(j.kind)) await gh('/issues/' + n, 'PATCH', { body: (i.body || '').replace(/```\n[\s\S]*?\n```/, '(התמונה נדחתה והוסרה)') });
    await gh(`/issues/${n}/comments`, 'POST', { body: ok ? 'אושר מההתראה בטלפון.' : 'נדחה מההתראה בטלפון.' });
    await gh(`/issues/${n}`, 'PATCH', { state: 'closed', state_reason: ok ? 'completed' : 'not_planned' });
    return page(ok ? 'אושר. באתר זה יופיע תוך דקה-שתיים.' : 'נדחה.');
  } catch (e) {
    return page('הפעולה נכשלה: ' + String(e.message || e).replace(/</g, ''), 502);
  }
}
