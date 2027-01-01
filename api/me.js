// A voice actor's own page (Elior 29.12): sign in with Google, ask to link the account to their page,
// then download a performance record and send changes (featured characters, photo, a missing credit) for the admin's approval.
// Needs GOOGLE_CLIENT_ID (the Web client ID) and GH_TOKEN in Vercel.
// Requests are GitHub issues labelled "מדבב". The Google account is kept only as a keyed hash (uid); the e-mail only encrypted.
import crypto from 'node:crypto';

const REPO = 'Elior-sasi/echodub';
// messages / fault reports go to a private repository (Elior 1.1.2027); until GH_TOKEN can write there they stay sealed in the public one
const INBOX = 'Elior-sasi/echodub-inbox', INB = 1000000;
export const config = { api: { bodyParser: { sizeLimit: '1mb' } } };

const seal = (t, k) => { const iv = crypto.randomBytes(12), key = crypto.createHash('sha256').update('echodub-mail:' + k).digest(), c = crypto.createCipheriv('aes-256-gcm', key, iv); const e = Buffer.concat([c.update(t, 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), e]).toString('base64'); };
const clip = (v, n) => String(v || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n).trim();
export const uidOf = (sub, token) => crypto.createHmac('sha256', 'me:' + token).update(String(sub)).digest('base64url').slice(0, 22);
export const MARK = /<!-- me:(\{.*?\}) -->/;


// a phone notification to the admin (ntfy, topic in NTFY_TOPIC); link and featured-character requests get one-tap buttons
const sig = (n, ok) => crypto.createHmac('sha256', 'act:' + (process.env.ADMIN_PASSWORD || '')).update(n + ':' + (ok ? 1 : 0)).digest('base64url').slice(0, 24);
async function notify(n, kind, title, msg) {
  const topic = process.env.NTFY_TOPIC; if (!topic) return;
  const base = 'https://www.echodub.org', act = ok => `${base}/api/act?n=${n}&ok=${ok ? 1 : 0}&s=${sig(n, ok)}`;
  const actions = (kind === 'link' || kind === 'kf' || kind === 'details' || kind === 'fix') ? [{ action: 'http', label: 'אישור', url: act(true), method: 'POST', clear: true }, { action: 'http', label: 'דחייה', url: act(false), method: 'POST', clear: true }, { action: 'view', label: 'פתיחה', url: base + '/admin?tab=wait' }]
    : [{ action: 'view', label: 'פתיחה בדף הניהול', url: base + '/admin?tab=wait' }];
  try { await fetch('https://ntfy.sh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic, title, message: msg, tags: ['microphone'], actions }) }); } catch (e) {}
}
export async function verify(idToken) {
  const want = process.env.GOOGLE_CLIENT_ID;
  if (!want || !idToken) return null;
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken));
  if (!r.ok) return null;
  const t = await r.json();
  if (t.aud !== want || !/^https:\/\/accounts\.google\.com$|^accounts\.google\.com$/.test(t.iss || '')) return null;
  if (Number(t.exp || 0) * 1000 < Date.now()) return null;
  return { sub: t.sub, email: t.email_verified === 'true' || t.email_verified === true ? t.email : '', name: t.name || '' };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const token = process.env.GH_TOKEN;
  if (!token || !process.env.GOOGLE_CLIENT_ID) return res.status(503).json({ error: 'not configured' });
  const who = await verify(b.idToken).catch(() => null);
  if (!who) { await new Promise(r => setTimeout(r, 800)); return res.status(401).json({ error: 'sign-in' }); }
  const uid = uidOf(who.sub, token);
  const gh = async (path, method = 'GET', body, repo = REPO) => {
    const r = await fetch('https://api.github.com/repos/' + repo + path, { method, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'echodub' }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 404 && method === 'GET') return null;
    if (!r.ok) throw new Error(path + ' ' + r.status);
    return r.json();
  };
  const links = async () => { const c = await gh('/contents/public/links.json?ref=main'); return c ? JSON.parse(Buffer.from(c.content, 'base64').toString('utf8') || '{}') : {}; };
  const mine = async () => {
    const L = [...((await gh('/issues?state=all&labels=' + encodeURIComponent('מדבב') + '&per_page=100')) || []), ...((await gh('/issues?state=all&per_page=100', 'GET', null, INBOX).catch(() => null)) || []).map(i => ({ ...i, number: INB + i.number }))];
    return L.filter(i => !i.pull_request).map(i => { const m = MARK.exec(i.body || ''); let j = {}; try { j = m ? JSON.parse(m[1]) : {}; } catch (e) {} return { i, j }; })
      .filter(x => x.j.uid === uid)
      .map(({ i, j }) => ({ n: i.number, kind: j.kind, name: j.name || '', what: j.what || '', at: i.created_at, state: i.state === 'open' ? 'wait' : i.state_reason === 'completed' ? 'ok' : 'no' }));
  };
  const open = async (kind, title, lines, extra = {}, labels = ['מדבב'], priv = false) => {
    const mark = `<!-- me:${JSON.stringify({ uid, kind, ...extra })} -->`;
    const body = [mark, ...lines, who.email ? `**מייל (מוצפן):** ${seal(who.email, token)}` : ''].filter(Boolean).join('\n\n');
    let made = priv ? await gh('/issues', 'POST', { title, body }, INBOX).catch(() => null) : null;
    if (!made) made = await gh('/issues', 'POST', { title, body, labels });
    await notify(made.number, kind, title, [extra.name ? 'דף: ' + extra.name : '', who.name ? 'חשבון גוגל: ' + who.name : '', who.email ? 'מייל: ' + who.email : ''].filter(Boolean).join('\n'));
  };
  try {
    const L = await links(), name = L[uid] || '';
    if (b.action === 'status') return res.status(200).json({ ok: true, name, google: who.name, requests: await mine() });
    if (b.action === 'link') {
      const want = clip(b.name, 120).normalize('NFC');
      if (!want) return res.status(400).json({ error: 'name' });
      if (name) return res.status(200).json({ ok: true, name });
      const R = await mine();
      if (R.some(r => r.kind === 'link' && r.state === 'wait')) return res.status(200).json({ ok: true, pending: true });
      await open('link', `קישור מדבב: ${want}`, [`**שם בדף:** ${want}`, `**שם בחשבון גוגל:** ${clip(who.name, 120) || '-'}`], { what: want, name: want });
      return res.status(200).json({ ok: true, pending: true });
    }
    if (!name) return res.status(403).json({ error: 'not linked' });
    if (b.action === 'kf') {
      const list = Array.isArray(b.list) ? b.list.slice(0, 10).map(x => ({ t: clip(x && x.t, 300), r: clip(x && x.r, 200) })).filter(x => x.t) : null;
      if (!list) return res.status(400).json({ error: 'list' });
      await open('kf', `דמויות נבחרות: ${name}`, [`**שם:** ${name}`, '```json\n' + JSON.stringify(list) + '\n```'], { what: 'דמויות נבחרות', name });
      return res.status(200).json({ ok: true });
    }
    if (b.action === 'photo') {
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ''));
      const bytes = m ? Buffer.from(m[1], 'base64') : null;
      if (!bytes || bytes.length < 1000 || bytes.length > 45000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return res.status(400).json({ error: 'image' });
      await open('photo', `תמונת פרופיל: ${name}`, [`**שם:** ${name}`, '```\n' + String(b.image) + '\n```'], { what: 'תמונת פרופיל', name });
      return res.status(200).json({ ok: true });
    }
    if (b.action === 'charimg') {
      // a picture for one of their characters (Elior 31.12), framed on their page; approved in the admin page like a profile photo
      const ch = clip(b.character, 120).replace(/[<>]/g, ''), t = clip(b.title, 200).replace(/[<>]/g, '');
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ''));
      const bytes = m ? Buffer.from(m[1], 'base64') : null;
      if (!ch) return res.status(400).json({ error: 'character' });
      if (!bytes || bytes.length < 1000 || bytes.length > 45000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return res.status(400).json({ error: 'image' });
      await open('charimg', `תמונה לדמות: ${ch} (${name})`, [`**שם:** ${name}`, `**דמות:** ${ch}`, `**כותר:** ${t.replace('|', ' · ') || '-'}`, '```\n' + String(b.image) + '\n```'], { what: 'תמונה לדמות: ' + ch, name, ch, t });
      return res.status(200).json({ ok: true });
    }
    if (b.action === 'msg') {
      // a message or a fault report from the voice actor's menu (Elior 31.12). The repository is public, so everything in it -
      // the name, the text, the page, the browser and the picture - is sealed (AES-GCM, key from GH_TOKEN); only the admin page opens it
      const kind = b.kind === 'bug' ? 'bug' : 'msg', txt = String(b.text || '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').slice(0, 2000).trim();
      const pg = /^\/[^\s<>"]*$/.test(String(b.page || '')) ? String(b.page).slice(0, 300) : '';
      if (!txt) return res.status(400).json({ error: 'text' });
      let img = '';
      if (b.image) {
        const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image));
        const bytes = m ? Buffer.from(m[1], 'base64') : null;
        if (!bytes || bytes.length < 500 || bytes.length > 30000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return res.status(400).json({ error: 'image' });
        img = String(b.image);
      }
      const box = seal(JSON.stringify({ name, txt, pg, ua: clip(b.ua, 200), img }), token);
      await open(kind, kind === 'bug' ? 'דיווח על תקלה ממדבב' : 'פנייה ממדבב', ['(התוכן מוצפן - נפתח רק בדף הניהול)', '```\n' + box + '\n```'], { what: kind === 'bug' ? 'דיווח על תקלה' : 'פנייה', sealed: 1 }, ['מדבב'], true);
      return res.status(200).json({ ok: true });
    }
    if (b.action === 'credit') {
      const title = clip(b.title, 200);
      if (!title) return res.status(400).json({ error: 'title' });
      const url = /^https:\/\//.test(b.url || '') ? clip(b.url, 500) : '';
      // the same shape as the site's report form, so it lists with the other reports and is added or dismissed there
      await open('credit', `קרדיט חסר: ${name} ב${title}`, [`**כותר:** ${title}`, `**שם:** ${name}`, `**תפקיד או דמות:** ${clip(b.role, 200) || '-'}`, ...(/^[\d\s,\-–]{1,40}$/.test(String(b.seasons || '').trim()) && String(b.seasons).trim() ? [`**עונות:** ${String(b.seasons).trim()}`] : []),
        `**מקור:** ${url || '-'}`, `**הערה:** ${clip(b.note, 1000) || '-'}`, '**מהדף האישי:** כן',
        // a title the site doesn't have yet (QA 29.12): its details, so the admin can create it with the credit
        ...(b.newTitle ? ['**כותר חדש:** כן', `**שנה:** ${Number.isInteger(b.newY) && b.newY > 1930 && b.newY <= new Date().getFullYear() + 2 ? b.newY : '-'}`,
          `**סוג:** ${['סרט', 'סדרה', 'תוכנית', 'אחר'].includes(b.newKind) ? b.newKind : '-'}`, `**ערוץ:** ${clip(b.newCh, 120) || '-'}`, `**אולפן:** ${clip(b.newStudio, 120) || '-'}`] : [])], { what: 'קרדיט: ' + title, name }, ['דיווח', 'מדבב']);
      return res.status(200).json({ ok: true });
    }
    if (b.action === 'details') {
      // birth date (required), start year, other names, links - shown on the page after approval (Elior 29.12)
      const birth = String(b.birth || ''), now = new Date().getFullYear(), m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birth);
      const dt = m && new Date(birth + 'T00:00:00Z');
      if (!m || !dt || isNaN(dt) || dt.toISOString().slice(0, 10) !== birth || +m[1] < 1900 || +m[1] > now) return res.status(400).json({ error: 'birth' });
      const since = Number.isInteger(b.since) && b.since >= 1930 && b.since <= now ? b.since : null;
      const aka = Array.isArray(b.aka) ? [...new Set(b.aka.map(x => clip(x, 60)).filter(Boolean))].slice(0, 5) : [];
      const lk = {}; for (const k of ['ig', 'web']) { const u = clip(b.links && b.links[k], 300); if (/^https:\/\/[^\s<>"]+$/.test(u)) lk[k] = u; }
      const d = { birth, since, aka, links: lk };
      await open('details', `פרטים בדף: ${name}`, [`**שם:** ${name}`, `**תאריך לידה:** ${birth}`, `**שנת התחלה:** ${since || '-'}`, `**שמות נוספים:** ${aka.join(', ') || '-'}`,
        `**קישורים:** ${Object.values(lk).join(' ') || '-'}`, '```json\n' + JSON.stringify(d) + '\n```'], { what: 'פרטים בדף', name });
      return res.status(200).json({ ok: true });
    }
    if (b.action === 'fix') {
      // a credit of theirs fixed (kind / role) or marked as not theirs
      const KINDS = ['cast', 'guest', 'director', 'producer', 'music', 'other'];
      const key = clip(b.key, 300), o = Array.isArray(b.old) ? b.old : null;
      if (!key || !o || !KINDS.includes(o[1])) return res.status(400).json({ error: 'fix' });
      const old = [name, o[1], clip(o[2], 200), ...(Number.isInteger(o[3]) && o[3] >= 0 && o[3] < 10 ? [o[3]] : [])];
      const del = !!b.del, kind = KINDS.includes(b.kind) ? b.kind : o[1], role = clip(b.role, 200);
      if (!del && kind === old[1] && role === old[2]) return res.status(400).json({ error: 'same' });
      const d = { key, old, del, kind, role }, t = key.split('|')[0];
      await open('fix', (del ? 'הסרת קרדיט: ' : 'תיקון קרדיט: ') + `${name} ב${t}`, [`**שם:** ${name}`, `**כותר:** ${key.replace('|', ' · ')}`, `**היה:** ${old[2] || old[1]}`,
        `**${del ? 'בקשה' : 'במקום'}:** ${del ? 'זה לא שלי - להסיר' : role || kind}`, `**הערה:** ${clip(b.note, 500) || '-'}`, '```json\n' + JSON.stringify(d) + '\n```'], { what: (del ? 'הסרה: ' : 'תיקון: ') + t, name });
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: 'action' });
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
}
