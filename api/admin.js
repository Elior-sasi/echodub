// Site admin: add or remove voice-actor photos. Protected by the ADMIN_PASSWORD environment variable in Vercel.
// Writes to the repo with GH_TOKEN (fine-grained, this repo, Contents: read and write); Vercel then redeploys.
import crypto from 'node:crypto';
import { applyMe, meData } from './_meapply.js';

const REPO = 'Elior-sasi/echodub';
// messages / fault reports from voice actors live in a private repository (Elior 1.1.2027); their numbers reach the page as INB + n
const INBOX = 'Elior-sasi/echodub-inbox', INB = 1000000;
export const config = { api: { bodyParser: { sizeLimit: '2mb' } } };

// the same password typed on a phone may come with curly quotes or a trailing space; Hebrew letters arrive URL-encoded
const tidyPw = s => String(s || '').normalize('NFC').replace(/[\u2018\u2019\u05F3]/g, "'").replace(/[\u201C\u201D\u05F4]/g, '"').trim();
function okPassword(given) {
  const want = tidyPw(process.env.ADMIN_PASSWORD);
  if (!want || typeof given !== 'string') return false;
  try { given = decodeURIComponent(given); } catch (e) {}
  given = tidyPw(given);
  const a = crypto.createHash('sha256').update(given).digest(), b = crypto.createHash('sha256').update(want).digest();
  return crypto.timingSafeEqual(a, b);
}


// featured characters chosen for a person (Elior 28.12, א+ב): public/kf.json {name: [{t: "title|y1", r: "role"}]}.
// The admin sets it with the password; a voice actor sets their own with a private link (k = HMAC of the name).
const kfKey = name => crypto.createHmac('sha256', 'kf:' + (process.env.ADMIN_PASSWORD || '')).update(String(name || '').normalize('NFC')).digest('base64url').slice(0, 22);
const kfClean = L => Array.isArray(L) ? L.slice(0, 10).map(x => ({ t: String((x && x.t) || '').slice(0, 300), r: String((x && x.r) || '').slice(0, 200) })).filter(x => x.t) : null;
async function kfWrite(name, list) {
  const token = process.env.GH_TOKEN;
  const gh = async (path, method = 'GET', body, repo = REPO) => {
    const r = await fetch('https://api.github.com/repos/' + repo + path, { method, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'echodub' }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 404 && method === 'GET') return null;
    if (!r.ok) throw new Error(path + ' ' + r.status);
    return r.json();
  };
  for (let i = 0; i < 3; i++) {
    const cur = await gh('/contents/public/kf.json?ref=main');
    const all = cur ? JSON.parse(Buffer.from(cur.content, 'base64').toString('utf8') || '{}') : {};
    if (list && list.length) all[name] = list; else delete all[name];
    try {
      await gh('/contents/public/kf.json', 'PUT', { message: `דמויות בולטות: ${name}`, branch: 'main', content: Buffer.from(JSON.stringify(all, null, 1)).toString('base64'), ...(cur ? { sha: cur.sha } : {}) });
      return all[name] || [];
    } catch (e) { if (i === 2) throw e; }
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  if (!process.env.ADMIN_PASSWORD) return res.status(503).json({ error: 'no password set' });
  if (b.action === 'kfSelf') {  // a voice actor's own link: no password, only the key made for their name
    const name = String(b.name || '').normalize('NFC').slice(0, 120), list = kfClean(b.list);
    const want = Buffer.from(kfKey(name)), got = Buffer.from(String(b.k || ''));
    if (!name || list == null || want.length !== got.length || !crypto.timingSafeEqual(want, got)) { await new Promise(r => setTimeout(r, 1500)); return res.status(401).json({ error: 'link' }); }
    if (!process.env.GH_TOKEN) return res.status(503).json({ error: 'no github token' });
    try { return res.status(200).json({ ok: true, list: await kfWrite(name, list) }); } catch (e) { return res.status(502).json({ error: String(e.message || e) }); }
  }
  if (!okPassword(req.headers['x-admin-password'])) {
    await new Promise(r => setTimeout(r, 1500)); // slows down guessing
    return res.status(401).json({ error: 'password' });
  }
  if (b.action === 'check') return res.status(200).json({ ok: true });
  if (b.action === 'kfLink') { const name = String(b.name || '').normalize('NFC').slice(0, 120); return res.status(200).json({ ok: true, k: kfKey(name) }); }
  if (b.action === 'kfSet') {
    const name = String(b.name || '').normalize('NFC').slice(0, 120), list = kfClean(b.list);
    if (!name || list == null) return res.status(400).json({ error: 'list' });
    try { return res.status(200).json({ ok: true, list: await kfWrite(name, list) }); } catch (e) { return res.status(502).json({ error: String(e.message || e) }); }
  }

  if (b.action === 'views') {
    // page views from Vercel Web Analytics (read only; VERCEL_TOKEN never leaves the server)
    const vt = process.env.VERCEL_TOKEN, project = { echodub: 'echodub', assaf: 'assaf-dgani' }[b.site];
    if (!project) return res.status(400).json({ error: 'site' });
    if (!vt) return res.status(503).json({ error: 'no vercel token' });
    const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), now = new Date().toISOString();
    const q = async (by, from, limit) => {
      const u = new URL('https://api.vercel.com/v1/query/web-analytics/visits/aggregate');
      for (const [k, v] of Object.entries({ slug: 'elior-sasi', projectId: project, by, since: day(from), until: now, limit })) u.searchParams.set(k, v);
      const r = await fetch(u, { headers: { Authorization: 'Bearer ' + vt } });
      if (!r.ok) { const t = await r.json().catch(() => ({})); const e = new Error((t.error && (t.error.message || t.error.code)) || 'vercel ' + r.status); e.status = r.status; throw e; }
      return (await r.json()).data || [];
    };
    try {
      const top = (L, k) => L.map(x => [String(x[k] || ''), +x.pageviews || 0]), topV = (L, k) => L.map(x => [String(x[k] || ''), +x.visitors || 0]).sort((a, b) => b[1] - a[1]); /* where people came from counts people, not page views: moves inside the site have no referrer and looked like 'direct' (Elior 1.1.2027) */
      const [d, p1, p7, p30, r1, r7, r30] = await Promise.all([q('day', 29, 100), q('requestPath', 0, 12), q('requestPath', 6, 12), q('requestPath', 29, 12), q('referrerHostname', 0, 10), q('referrerHostname', 6, 10), q('referrerHostname', 29, 10)]);
      const by = Object.fromEntries(d.map(x => [String(x.timestamp).slice(0, 10), [+x.pageviews || 0, +x.visitors || 0]]));
      return res.status(200).json({ ok: true, days: Array.from({ length: 30 }, (_, i) => [day(29 - i), ...(by[day(29 - i)] || [0, 0])]),
        pages: { 1: top(p1, 'requestPath'), 7: top(p7, 'requestPath'), 30: top(p30, 'requestPath') }, refs: { 1: topV(r1, 'referrerHostname'), 7: topV(r7, 'referrerHostname'), 30: topV(r30, 'referrerHostname') } });
    } catch (e) {
      return res.status(502).json({ error: String(e.message || e), vercel: e.status || 0 });
    }
  }

  const token = process.env.GH_TOKEN;
  if (!token) return res.status(503).json({ error: 'no github token' });
  const gh = async (path, method = 'GET', body, repo = REPO) => {
    const r = await fetch('https://api.github.com/repos/' + repo + path, {
      method, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'echodub' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 404 && method === 'GET') return null;
    if (!r.ok) throw new Error(path + ' ' + r.status);
    return r.json();
  };
  // hand uploads and edits are listed in public/manual-lock.json; automatic imports (Drive, Vimeo) never replace them (Elior 26.12)
  const lock = async (type, key, value) => {
    try {
      const cur = await gh('/contents/public/manual-lock.json?ref=main');
      const all = cur ? JSON.parse(Buffer.from(cur.content, 'base64').toString('utf8') || '{}') : {};
      all[type] = all[type] || {};
      if (value == null) delete all[type][key]; else all[type][key] = value;
      await gh('/contents/public/manual-lock.json', 'PUT', { message: `נעילה ידנית: ${type} ${String(key).split('|')[0]}`, branch: 'main',
        content: Buffer.from(JSON.stringify(all, null, 1)).toString('base64'), ...(cur ? { sha: cur.sha } : {}) });
    } catch (e) {}
  };
  const unseal = s => { try { if (!s) return ''; const buf = Buffer.from(s.trim(), 'base64'), key = crypto.createHash('sha256').update('echodub-mail:' + process.env.GH_TOKEN).digest(); const dc = crypto.createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12)); dc.setAuthTag(buf.subarray(12, 28)); return Buffer.concat([dc.update(buf.subarray(28)), dc.final()]).toString('utf8'); } catch (e) { return ''; } };
  // messages / fault reports from voice actors are sealed in the public issue (Elior 31.12): opened here only
  const openBox = (j, code) => { if (!j.sealed) return {}; try { const o = JSON.parse(unseal(code) || '{}'); return { name: o.name || '', txt: o.txt || '', pg: o.pg || '', ua: o.ua || '', image: o.img || '' }; } catch (e) { return {}; } };
  if (b.action === 'meQueue' || b.action === 'meDecide' || b.action === 'meLinks' || b.action === 'meUnlink') {
    // requests from voice actors' own pages (api/me.js): link an account, featured characters, a profile photo
    const field = (t, k) => ((t || '').match(new RegExp('\\*\\*' + k + ':\\*\\*\\s*(.*)')) || [])[1] || '';
    const MARK = /<!-- me:(\{.*?\}) -->/, mk = i => { const m = MARK.exec(i.body || ''); try { return m ? JSON.parse(m[1]) : null; } catch (e) { return null; } };
    const rd = async () => { const c = await gh('/contents/public/links.json?ref=main'); return { c, L: c ? JSON.parse(Buffer.from(c.content, 'base64').toString('utf8') || '{}') : {} }; };
    const wr = async (L, c, msg) => gh('/contents/public/links.json', 'PUT', { message: msg, branch: 'main', content: Buffer.from(JSON.stringify(L, null, 1)).toString('base64'), ...(c ? { sha: c.sha } : {}) });
    try {
      if (b.action === 'meQueue') {
        const I = (await gh('/issues?state=open&labels=' + encodeURIComponent('מדבב') + '&per_page=50')) || [];
        const IB = ((await gh('/issues?state=open&per_page=50', 'GET', null, INBOX).catch(() => null)) || []).map(i => ({ ...i, number: INB + i.number }));
        const out = [...I, ...IB].filter(i => !i.pull_request).map(i => ({ i, j: mk(i) })).filter(x => x.j && x.j.kind !== 'credit').map(({ i, j }) => {
          const code = ((i.body || '').match(/```(?:json)?\n([\s\S]*?)\n```/) || [])[1] || '';
          let list = null; if (j.kind === 'kf') try { list = JSON.parse(code); } catch (e) {}
          return { n: i.number, at: i.created_at, kind: j.kind, data: ['details', 'fix'].includes(j.kind) ? meData(i.body) : null, name: j.name || '', uid: j.uid, google: field(i.body, 'שם בחשבון גוגל'), mail: unseal(field(i.body, 'מייל \\(מוצפן\\)')), list, image: ['photo', 'charimg'].includes(j.kind) ? code : '', ch: j.ch || '', t: j.t || '', ...openBox(j, code) };
        });
        return res.status(200).json({ ok: true, items: out });
      }
      if (b.action === 'meLinks') { const { L } = await rd(); return res.status(200).json({ ok: true, links: L }); }
      if (b.action === 'meUnlink') {
        const u = String(b.uid || ''); const { c, L } = await rd(); const nm = L[u];
        if (nm) { delete L[u]; await wr(L, c, 'ביטול קישור מדבב: ' + nm); }
        return res.status(200).json({ ok: true });
      }
      let n = Number(b.n); if (!Number.isInteger(n) || n < 1) return res.status(400).json({ error: 'n' });
      const rp = n > INB ? INBOX : REPO; if (n > INB) n -= INB;
      const i = await gh('/issues/' + n, 'GET', null, rp); const j = i && mk(i);
      if (!j) return res.status(404).json({ error: 'issue' });
      if (b.ok && j.kind === 'link') { const { c, L } = await rd(); L[j.uid] = j.name; await wr(L, c, 'קישור מדבב: ' + j.name); }
      if (b.ok && (j.kind === 'details' || j.kind === 'fix')) await applyMe(gh, j, i.body);
      // the photo itself leaves the public issue once decided
      if (['photo', 'charimg', 'bug', 'msg'].includes(j.kind)) await gh('/issues/' + n, 'PATCH', { body: (i.body || '').replace(/```\n[\s\S]*?\n```/, b.ok ? '(התמונה עלתה לאתר)' : '(התמונה נדחתה והוסרה)') }, rp);
      await gh(`/issues/${n}/comments`, 'POST', { body: b.ok ? 'אושר בדף הניהול.' : 'נדחה בדף הניהול.' }, rp);
      await gh(`/issues/${n}`, 'PATCH', { state: 'closed', state_reason: b.ok ? 'completed' : 'not_planned' }, rp);
      return res.status(200).json({ ok: true });
    } catch (e) { return res.status(502).json({ error: String(e.message || e) }); }
  }
  if (b.action === 'reports') {
    // open "missing credit" reports sent from the site (GitHub issues labelled דיווח)
    try {
      const L = await gh('/issues?state=open&labels=' + encodeURIComponent('דיווח') + '&per_page=50') || [];
      const field = (t, k) => ((t || '').match(new RegExp('\\*\\*' + k + ':\\*\\*\\s*(.*)')) || [])[1] || '';
      return res.status(200).json({ ok: true, reports: L.filter(i => !i.pull_request).map(i => ({
        n: i.number, at: i.created_at, title: field(i.body, 'כותר'), name: field(i.body, 'שם'),
        role: field(i.body, 'תפקיד או דמות').replace(/^-$/, ''), seasons: field(i.body, 'עונות'), url: field(i.body, 'מקור').replace(/^-$/, ''),
        note: field(i.body, 'הערה').replace(/^-$/, ''), since: field(i.body, 'שנת התחלה'), newT: field(i.body, 'כותר חדש') === 'כן' ? { y: +field(i.body, 'שנה') || null, kind: field(i.body, 'סוג').replace(/^-$/, ''), ch: field(i.body, 'ערוץ').replace(/^-$/, ''), studio: field(i.body, 'אולפן').replace(/^-$/, '') } : null, prod: field(i.body, 'מזהה באתר'), by: field(i.body, 'נשלח ע״י'), byPage: field(i.body, 'דף באתר'), mail: unseal(field(i.body, 'מייל \\(מוצפן\\)')), mail: unseal(field(i.body, 'מייל \\(מוצפן\\)')),
        // credits read from a recording (api/credits.js): the lines to approve one by one
        year: field(i.body, 'שנה'), ep: field(i.body, 'פרק'), lines: (() => { const m = /\*\*שורות:\*\*\s*```\s*([\s\S]*?)```/.exec(i.body || ''); try { return m ? JSON.parse(m[1]) : null; } catch (_) { return null; } })() })) });
    } catch (e) {
      return res.status(502).json({ error: String(e.message || e) });
    }
  }
  if (b.action === 'reportNew') {
    // a report written in the admin page itself: same shape as the site's form, so it lists and closes the same way
    const clip = (v, n) => String(v || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n).trim();
    const title = clip(b.title, 200), name = clip(b.name, 120);
    if (!title || !name) return res.status(400).json({ error: 'missing' });
    const url = /^https:\/\//.test(b.url || '') ? clip(b.url, 500) : '';
    const body = [`**כותר:** ${title}`, `**שם:** ${name}`, `**תפקיד או דמות:** ${clip(b.role, 200) || '-'}`,
      `**מקור:** ${url || '-'}`, `**הערה:** ${clip(b.note, 1000) || '-'}`, b.prod !== '' && b.prod != null ? `**מזהה באתר:** ${Number(b.prod)}` : ''].join('\n\n');
    try {
      await gh('/issues', 'POST', { title: `קרדיט חסר: ${name} ב${title}`, body, labels: ['דיווח'] });
      return res.status(200).json({ ok: true });
    } catch (e) {
      return res.status(502).json({ error: String(e.message || e) });
    }
  }
  if (b.action === 'reportDone') {
    // a report handled in the admin page: closed, with a word on what was done
    const n = Number(b.n);
    if (!Number.isInteger(n) || n < 1) return res.status(400).json({ error: 'n' });
    try {
      await gh(`/issues/${n}/comments`, 'POST', { body: b.ok ? 'נוסף לאתר מדף הניהול.' : 'נדחה בדף הניהול.' });
      await gh(`/issues/${n}`, 'PATCH', { state: 'closed', state_reason: b.ok ? 'completed' : 'not_planned' });
      return res.status(200).json({ ok: true });
    } catch (e) {
      return res.status(502).json({ error: String(e.message || e) });
    }
  }
  if (b.action === 'merge' || b.action === 'unmerge') {
    // two names that are one person (a changed surname): every credit of "from" shows under "to"
    const t = v => String(v || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120);
    const from = t(b.from), to = t(b.to);
    if (!from || (b.action === 'merge' && (!to || to === from))) return res.status(400).json({ error: 'names' });
    try {
      const cur = await gh('/contents/public/overrides.json?ref=main');
      const all = cur ? JSON.parse(Buffer.from(cur.content, 'base64').toString('utf8') || '{}') : {};
      const m = all._people || {};
      if (b.action === 'merge') {
        for (const k of Object.keys(m)) if (m[k] === from) m[k] = to;  // names already joined into "from" follow it
        delete m[to];
        m[from] = to;
      } else delete m[from];
      all._people = m;
      await gh('/contents/public/overrides.json', 'PUT', { message: (b.action === 'merge' ? 'איחוד: ' + from + ' -> ' + to : 'ביטול איחוד: ' + from), branch: 'main',
        content: Buffer.from(JSON.stringify(all, null, 0)).toString('base64'), ...(cur ? { sha: cur.sha } : {}) });
      return res.status(200).json({ ok: true, people: m });
    } catch (e) {
      return res.status(502).json({ error: String(e.message || e) });
    }
  }
  if (b.action === 'aka' || b.action === 'since' || b.action === 'plinks' || b.action === 'life' || b.action === 'tmerge' || b.action === 'untmerge' || b.action === 'qok' || b.action === 'rolefix') {
    // nicknames (_aka) and two entries of one title joined (_tmerge), kept in overrides.json
    const t = v => String(v || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 160);
    try {
      const cur = await gh('/contents/public/overrides.json?ref=main');
      const all = cur ? JSON.parse(Buffer.from(cur.content, 'base64').toString('utf8') || '{}') : {};
      let map, msg;
      if (b.action === 'qok') {
        // a quality-report item checked and found fine: the weekly report leaves it out
        const id = t(b.id).replace(/[^0-9a-f]/g, '').slice(0, 12);
        if (!id) return res.status(400).json({ error: 'id' });
        map = [...new Set([...(all._qok || []), id])];
        all._qok = map; msg = 'דוח איכות: נבדק';
      } else if (b.action === 'rolefix') {
        // one franchise, a character spelled two ways: write it one way (same as the _rolefix fixes)
        const f = t(b.f), from = t(b.from), to = t(b.to);
        if (!f || !from || !to || from === to) return res.status(400).json({ error: 'role' });
        all._rolefix = all._rolefix || {};
        all._rolefix[f] = Object.assign(all._rolefix[f] || {}, { [from]: to });
        map = all._rolefix; msg = 'תיקון דמות: ' + from + ' -> ' + to;
      } else if (b.action === 'life') {
        // a birth date set from the page itself (inline editing, Elior 29.12); '' clears it, a death date already there stays
        const name = t(b.name), bd = String(b.birth || '');
        if (!name || (bd && !/^\d{4}(-\d{2}-\d{2})?$/.test(bd))) return res.status(400).json({ error: 'life' });
        all._life = all._life || {}; const old = all._life[name] || ['', ''];
        if (bd || old[1]) all._life[name] = [bd, old[1] || '']; else delete all._life[name];
        map = all._life; msg = 'תאריך לידה: ' + name;
      } else if (b.action === 'since') {
        // the year a voice actor started (from their own report): no credit of theirs shows before it
        const name = t(b.name), y = Number(b.year);
        if (!name || !Number.isInteger(y) || y < 1950 || y > new Date().getFullYear()) return res.status(400).json({ error: 'since' });
        all._since = Object.assign(all._since || {}, { [name]: y });
        map = all._since; msg = 'שנת התחלה: ' + name + ' ' + y;
} else if (b.action === 'plinks') {
        // a person's own links, set by the admin (Elior 30.12: the same fields the voice actor can send - Instagram and a site / video)
        const name = t(b.name); if (!name) return res.status(400).json({ error: 'name' });
        const v = {}; for (const k of ['ig', 'web']) { const u = String((b.links || {})[k] || '').trim().slice(0, 400); if (u && !/^https:\/\/[^\s"'<>]+$/.test(u)) return res.status(400).json({ error: 'link' }); if (u) v[k] = u; }
        all._plinks = all._plinks || {}; if (Object.keys(v).length) all._plinks[name] = v; else delete all._plinks[name];
        map = all._plinks; msg = 'קישורים: ' + name;
      } else if (b.action === 'aka') {
        const name = t(b.name), nicks = (Array.isArray(b.nicks) ? b.nicks : []).map(t).filter(Boolean).slice(0, 10);
        if (!name) return res.status(400).json({ error: 'name' });
        map = all._aka || {};
        if (nicks.length) map[name] = nicks; else delete map[name];
        all._aka = map; msg = 'כינויים: ' + name;
      } else {
        const from = t(b.from), to = t(b.to);
        if (!from || (b.action === 'tmerge' && (!to || to === from))) return res.status(400).json({ error: 'titles' });
        map = all._tmerge || {};
        if (b.action === 'tmerge') { for (const k of Object.keys(map)) if (map[k] === from) map[k] = to; delete map[to]; map[from] = to; } else delete map[from];
        all._tmerge = map; msg = (b.action === 'tmerge' ? 'איחוד כותרים: ' + from + ' -> ' + to : 'ביטול איחוד כותרים: ' + from);
      }
      await gh('/contents/public/overrides.json', 'PUT', { message: msg, branch: 'main',
        content: Buffer.from(JSON.stringify(all, null, 0)).toString('base64'), ...(cur ? { sha: cur.sha } : {}) });
      return res.status(200).json({ ok: true, map });
    } catch (e) {
      return res.status(502).json({ error: String(e.message || e) });
    }
  }
  if (b.action === 'tdrop') {
    // a title removed from the site by hand (Elior 29.12: fake dubs, "אין פה אופציה למחוק כותרים"): overrides _tdrop "title|y1";
    // the page hides it at once and the nightly update leaves it out of data.json. undo puts it back.
    const key = String(b.key || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300);
    if (!key.includes('|')) return res.status(400).json({ error: 'key' });
    try {
      const cur = await gh('/contents/public/overrides.json?ref=main');
      const all = cur ? JSON.parse(Buffer.from(cur.content, 'base64').toString('utf8') || '{}') : {};
      const L = new Set(all._tdrop || []); if (b.undo) L.delete(key); else L.add(key); all._tdrop = [...L];
      await gh('/contents/public/overrides.json', 'PUT', { message: (b.undo ? 'החזרת כותר: ' : 'מחיקת כותר: ') + key, branch: 'main',
        content: Buffer.from(JSON.stringify(all, null, 0)).toString('base64'), ...(cur ? { sha: cur.sha } : {}) });
      return res.status(200).json({ ok: true, list: all._tdrop });
    } catch (e) {
      return res.status(502).json({ error: String(e.message || e) });
    }
  }
  if (b.action === 'edit' || b.action === 'editMany') {
    // title details set by hand (broadcaster, year, kind, studio); they win over the sources and survive the nightly update.
    // Only the fields sent are set, so a studio approved alone leaves the rest to the sources.
    const clean = fields => {
      const y = v => (v === '' || v == null) ? null : (Number.isInteger(+v) && +v >= 1900 && +v <= 2100 ? +v : undefined);
      const t = (v, n) => String(v || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
      const f = {};
      if ('platform' in fields) f.platform = t(fields.platform, 200);
      if ('studio' in fields) f.studio = t(fields.studio, 120);
      if ('dist' in fields) f.dist = t(fields.dist, 120);
      if ('distEn' in fields) f.distEn = t(fields.distEn, 120);
      if ('trailer' in fields) f.trailer = /^[\w-]{11}$/.test(String(fields.trailer || '')) ? fields.trailer : '';
      if ('kind' in fields) f.kind = ['סרט', 'סדרה', 'תוכנית', 'אחר'].includes(fields.kind) ? fields.kind : '';
      if ('plot' in fields) f.plot = t(fields.plot, 1500);
      if ('eps' in fields) f.eps = t(fields.eps, 20);  // episode count, raised by "הוספת עונה" (Elior 30.12)
      // a series' seasons (Elior 31.12): [{n, y, soon}], and who voiced only some of them: {name: [season numbers]}
      if ('seasons' in fields) { const L = Array.isArray(fields.seasons) ? fields.seasons.slice(0, 60) : [];
        f.seasons = L.map(x => ({ n: +x.n, ...(Number.isInteger(+x.y) && +x.y >= 1930 && +x.y <= 2100 ? { y: +x.y } : {}), ...(x.soon ? { soon: true } : {}) })).filter(x => Number.isInteger(x.n) && x.n >= 1 && x.n <= 99);
        if (!f.seasons.length) f.seasons = undefined; }
      if ('cs' in fields) { const o = {}; const src = fields.cs && typeof fields.cs === 'object' ? fields.cs : {};
        for (const k of Object.keys(src).slice(0, 600)) { const nm = t(k, 200); const v = (Array.isArray(src[k]) ? src[k] : []).map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 99).slice(0, 60); if (nm && v.length) o[nm] = [...new Set(v)].sort((a, b) => a - b); }
        f.cs = Object.keys(o).length ? o : undefined; }
      if ('order' in fields) f.order = Array.isArray(fields.order) ? [...new Set(fields.order.map(n => t(n, 80)).filter(Boolean))].slice(0, 400) : [];  // the voices' order on the title page, set by hand  // the plot, written by hand on the page (inline editing)
      // a TMDB poster approved from the review queue, or a suggestion turned down
      if ('tposter' in fields) f.tposter = /^\/[\w-]+\.(?:jpg|png)$/.test(String(fields.tposter || '')) ? fields.tposter : '';
      if ('pcno' in fields) f.pcno = fields.pcno ? true : undefined;
      if ('ongoing' in fields) f.ongoing = fields.ongoing ? true : undefined;  // a series still running ("2008-")
      if ('y1' in fields) f.y1 = y(fields.y1);
      if ('y2' in fields) f.y2 = y(fields.y2);
      if ('dubY' in fields) { const v = y(fields.dubY); if (v === undefined) return null; if (v) f.dubY = v; }  // the Hebrew version's year
      if (('y1' in f && f.y1 === undefined) || ('y2' in f && f.y2 === undefined)) return null;
      return f;
    };
    const items = b.action === 'edit' ? [{ key: b.key, fields: b.fields }] : (Array.isArray(b.items) ? b.items.slice(0, 500) : []);
    const ready = [];
    for (const it of items) {
      const key = String(it.key || '').slice(0, 300);
      if (!key) return res.status(400).json({ error: 'key' });
      const f = it.fields ? clean(it.fields) : false;
      if (f === null) return res.status(400).json({ error: 'year' });
      ready.push([key, f, b.action === 'edit']);
    }
    if (!ready.length) return res.status(400).json({ error: 'empty' });
    try {
      const cur = await gh('/contents/public/overrides.json?ref=main');
      const all = cur ? JSON.parse(Buffer.from(cur.content, 'base64').toString('utf8') || '{}') : {};
      for (const [key, f, replace] of ready) {
        // the poster and hand-added/removed credits have their own buttons, so a details save keeps them
        const keepPoster = all[key] && (all[key].poster || all[key].add || all[key].del || all[key].tposter || all[key].pcno || all[key].genres || all[key].noposter || all[key].top || all[key].order) ? Object.fromEntries(['poster', 'add', 'del', 'tposter', 'pcno', 'genres', 'noposter', 'top', 'order'].filter(k => all[key][k]).map(k => [k, all[key][k]])) : null;
        if (f === false) { if (keepPoster) all[key] = keepPoster; else delete all[key]; }
        else all[key] = replace ? Object.assign(f, keepPoster || {}) : Object.assign(all[key] || {}, f);
      }
      const what = ready.length === 1 ? ready[0][0].split('|')[0] : `${ready.length} כותרים`;
      for (const [key, f] of ready) if (f && 'trailer' in f) await lock('trailer', key, f.trailer || null);
      await gh('/contents/public/overrides.json', 'PUT', { message: `עריכת פרטי כותר: ${what}`, branch: 'main',
        content: Buffer.from(JSON.stringify(all, null, 0)).toString('base64'), ...(cur ? { sha: cur.sha } : {}) });
      return res.status(200).json({ ok: true, n: ready.length });
    } catch (e) {
      return res.status(502).json({ error: String(e.message || e) });
    }
  }
  if (b.action === 'newTitle') {
    // a title the site doesn't have, created by hand with its first credit (data/manual-titles.json, applied by the nightly update)
    const t2 = (v, n) => String(v || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
    const title = t2(b.title, 200), y = Number(b.y), kind = ['סרט', 'סדרה', 'תוכנית', 'אחר'].includes(b.kind) ? b.kind : 'אחר';
    const c = b.credit || {}, name = t2(c.name, 80), ck = ['cast', 'guest', 'director', 'producer', 'music', 'other'].includes(c.kind) ? c.kind : 'cast', role = t2(c.role, 200);
    if (!title || !Number.isInteger(y) || y < 1930 || y > new Date().getFullYear() + 2) return res.status(400).json({ error: 'newTitle' });
    const TYPE = { 'סרט': 'סרט זר מדובב', 'סדרה': 'סדרת טלוויזיה זרה מדובבת', 'תוכנית': 'תוכנית זרה מדובבת', 'אחר': 'אחר' };
    const ch = t2(b.platform, 120), studio = t2(b.studio, 120), orig = t2(b.orig, 200), eps = t2(b.eps, 20), key = title + '|' + y;
    try {
      for (let k = 0; k < 3; k++) {
        const cur = await gh('/contents/data/manual-titles.json?ref=main');
        const all = cur ? JSON.parse(Buffer.from(cur.content, 'base64').toString('utf8') || '{}') : {};
        const m = all[key] = all[key] || { new: 1, set: {}, rest: [] };
        m.new = 1; Object.assign(m.set, { title, base: title, y1: y, type: TYPE[kind], kind, ...(ch ? { platform: ch, channels: ch.split(/\s*,\s*/) } : {}), ...(studio ? { studio } : {}), ...(orig ? { orig } : {}), ...(eps ? { eps } : {}) });
        m.rest = m.rest || []; if (name && !m.rest.some(r => r[0] === name && r[1] === ck && (r[2] || '') === role)) m.rest.push([name, ck, role]);
        try { await gh('/contents/data/manual-titles.json', 'PUT', { message: 'כותר חדש: ' + title, branch: 'main', content: Buffer.from(JSON.stringify(all, null, 1)).toString('base64'), ...(cur ? { sha: cur.sha } : {}) }); break; }
        catch (e) { if (k === 2) throw e; await new Promise(r => setTimeout(r, 500)); }
      }
      return res.status(200).json({ ok: true });
    } catch (e) { return res.status(502).json({ error: String(e.message || e) }); }
  }
  if (b.action === 'credit') {
    // one credit added to a title by hand, or one credit taken off it (a hand-added one is simply dropped;
    // one from the sources is remembered as hidden). Survives the nightly update.
    const KINDS = ['cast', 'guest', 'director', 'producer', 'music', 'other'];
    const t = (v, n) => String(v || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
    const key = t(b.key, 300), c = b.credit || {};
    const name = t(c.name, 80), kind = KINDS.includes(c.kind) ? c.kind : '', role = t(c.role, 200);
    const part = Number.isInteger(c.part) && c.part >= 0 && c.part < 10 ? c.part : null;
    if (!key || !name || !kind || !['add', 'remove'].includes(b.op)) return res.status(400).json({ error: 'credit' });
    const row = part === null ? [name, kind, role] : [name, kind, role, part];
    const same = x => x[0] === name && x[1] === kind && (x[2] || '') === role && (x[3] ?? null) === part;
    try {
      const cur = await gh('/contents/public/overrides.json?ref=main');
      const all = cur ? JSON.parse(Buffer.from(cur.content, 'base64').toString('utf8') || '{}') : {};
      const o = all[key] = all[key] || {};
      if (b.op === 'add') {
        o.del = (o.del || []).filter(x => !same(x));
        if (!(o.add || []).some(same)) (o.add = o.add || []).push(row);
      } else if ((o.add || []).some(same)) o.add = o.add.filter(x => !same(x));
      else if (!(o.del || []).some(same)) (o.del = o.del || []).push(row);
      for (const k of ['add', 'del']) if (o[k] && !o[k].length) delete o[k];
      if (!Object.keys(o).length) delete all[key];
      await gh('/contents/public/overrides.json', 'PUT', { message: (b.op === 'add' ? 'הוספת קרדיט: ' : 'הסרת קרדיט: ') + name + ' - ' + key.split('|')[0], branch: 'main',
        content: Buffer.from(JSON.stringify(all, null, 0)).toString('base64'), ...(cur ? { sha: cur.sha } : {}) });
      return res.status(200).json({ ok: true });
    } catch (e) {
      return res.status(502).json({ error: String(e.message || e) });
    }
  }
  if (b.action === 'creditMany') {
    // a pasted list of credits (from a weekly report), all added in one save
    const KINDS = ['cast', 'guest', 'director', 'producer', 'music', 'other'];
    const t = (v, n) => String(v || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
    const items = (Array.isArray(b.items) ? b.items.slice(0, 300) : []).map(x => {
      const c = (x && x.credit) || {};
      return { key: t(x && x.key, 300), row: [t(c.name, 80), KINDS.includes(c.kind) ? c.kind : '', t(c.role, 200)] };
    }).filter(x => x.key && x.row[0] && x.row[1]);
    if (!items.length) return res.status(400).json({ error: 'items' });
    try {
      const cur = await gh('/contents/public/overrides.json?ref=main');
      const all = cur ? JSON.parse(Buffer.from(cur.content, 'base64').toString('utf8') || '{}') : {};
      let n = 0;
      for (const { key, row } of items) {
        const same = x => x[0] === row[0] && x[1] === row[1] && (x[2] || '') === row[2] && (x[3] ?? null) === null;
        const o = all[key] = all[key] || {};
        o.del = (o.del || []).filter(x => !same(x)); if (!o.del.length) delete o.del;
        if (!(o.add || []).some(same)) { (o.add = o.add || []).push(row); n++; }
      }
      await gh('/contents/public/overrides.json', 'PUT', { message: 'הוספת ' + n + ' קרדיטים מרשימה', branch: 'main',
        content: Buffer.from(JSON.stringify(all, null, 0)).toString('base64'), ...(cur ? { sha: cur.sha } : {}) });
      return res.status(200).json({ ok: true, n });
    } catch (e) {
      return res.status(502).json({ error: String(e.message || e) });
    }
  }
  if (b.action === 'charimg' || b.action === 'charimgDelete') {
    // a character's picture, uploaded by hand; it wins over the automatic (AniList) one
    const ch = String(b.character || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120);
    if (!ch) return res.status(400).json({ error: 'character' });
    const cid = crypto.createHash('sha1').update(ch).digest('hex').slice(0, 12);
    const cfile = `public/charimgs/${cid}.jpg`;
    try {
      const curImg = await gh('/contents/' + cfile + '?ref=main');
      if (b.action === 'charimg') {
        const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ''));
        const bytes = m ? Buffer.from(m[1], 'base64') : null;
        if (!bytes || bytes.length < 1000 || bytes.length > 900000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return res.status(400).json({ error: 'image' });
        await gh('/contents/' + cfile, 'PUT', { message: `דמות: ${ch}`, branch: 'main', content: bytes.toString('base64'), ...(curImg ? { sha: curImg.sha } : {}) });
      } else if (curImg) {
        await gh('/contents/' + cfile, 'DELETE', { message: `הסרת תמונת דמות: ${ch}`, branch: 'main', sha: curImg.sha });
      }
      const idx = await gh('/contents/public/charimgs.json?ref=main');
      const list = idx ? JSON.parse(Buffer.from(idx.content, 'base64').toString('utf8') || '{}') : {};
      if (b.action === 'charimg') list[ch] = `charimgs/${cid}.jpg?v=${Date.now().toString(36)}`; else delete list[ch];
      await gh('/contents/public/charimgs.json', 'PUT', { message: 'עדכון תמונות הדמויות', branch: 'main',
        content: Buffer.from(JSON.stringify(list, null, 0)).toString('base64'), ...(idx ? { sha: idx.sha } : {}) });
      await lock('charimg', ch, list[ch] || null);
      return res.status(200).json({ ok: true, img: list[ch] || null });
    } catch (e) {
      return res.status(502).json({ error: String(e.message || e) });
    }
  }
  if (b.action === 'logo' || b.action === 'logoDelete') {
    // a dubbing studio's logo, uploaded by hand (PNG, so a transparent background stays transparent)
    const studio = String(b.studio || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120);
    if (!studio) return res.status(400).json({ error: 'studio' });
    const lid = crypto.createHash('sha1').update(studio).digest('hex').slice(0, 12);
    const lfile = `public/logos/${lid}.png`;
    try {
      const curImg = await gh('/contents/' + lfile + '?ref=main');
      if (b.action === 'logo') {
        const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ''));
        const bytes = m ? Buffer.from(m[1], 'base64') : null;
        if (!bytes || bytes.length < 200 || bytes.length > 900000 || bytes[0] !== 0x89 || bytes[1] !== 0x50) return res.status(400).json({ error: 'image' });
        await gh('/contents/' + lfile, 'PUT', { message: `לוגו: ${studio}`, branch: 'main', content: bytes.toString('base64'), ...(curImg ? { sha: curImg.sha } : {}) });
      } else if (curImg) {
        await gh('/contents/' + lfile, 'DELETE', { message: `הסרת לוגו: ${studio}`, branch: 'main', sha: curImg.sha });
      }
      const idx = await gh('/contents/public/logos.json?ref=main');
      const list = idx ? JSON.parse(Buffer.from(idx.content, 'base64').toString('utf8') || '{}') : {};
      if (b.action === 'logo') list[studio] = `logos/${lid}.png?v=${Date.now().toString(36)}`; else delete list[studio];
      await gh('/contents/public/logos.json', 'PUT', { message: 'עדכון רשימת הלוגואים', branch: 'main',
        content: Buffer.from(JSON.stringify(list, null, 0)).toString('base64'), ...(idx ? { sha: idx.sha } : {}) });
      return res.status(200).json({ ok: true, logo: list[studio] || null });
    } catch (e) {
      return res.status(502).json({ error: String(e.message || e) });
    }
  }
  if (b.action === 'poster' || b.action === 'posterDelete') {
    // a title's poster, uploaded by hand; it wins over every source
    const key = String(b.key || '').slice(0, 300);
    if (!key) return res.status(400).json({ error: 'key' });
    const pid = crypto.createHash('sha1').update(key).digest('hex').slice(0, 12);
    const pfile = `public/posters/${pid}.jpg`;
    try {
      const curImg = await gh('/contents/' + pfile + '?ref=main');
      if (b.action === 'poster') {
        const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ''));
        const bytes = m ? Buffer.from(m[1], 'base64') : null;
        if (!bytes || bytes.length < 1000 || bytes.length > 900000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return res.status(400).json({ error: 'image' });
        await gh('/contents/' + pfile, 'PUT', { message: `כרזה: ${key.split('|')[0]}`, branch: 'main', content: bytes.toString('base64'), ...(curImg ? { sha: curImg.sha } : {}) });
      } else if (curImg) {
        await gh('/contents/' + pfile, 'DELETE', { message: `הסרת כרזה: ${key.split('|')[0]}`, branch: 'main', sha: curImg.sha });
      }
      const cur = await gh('/contents/public/overrides.json?ref=main');
      const all = cur ? JSON.parse(Buffer.from(cur.content, 'base64').toString('utf8') || '{}') : {};
      if (b.action === 'poster') all[key] = Object.assign(all[key] || {}, { poster: `/posters/${pid}.jpg?v=${Date.now().toString(36)}` });
      else if (all[key]) { delete all[key].poster; if (!Object.keys(all[key]).length) delete all[key]; }
      await gh('/contents/public/overrides.json', 'PUT', { message: `כרזה: ${key.split('|')[0]}`, branch: 'main',
        content: Buffer.from(JSON.stringify(all, null, 0)).toString('base64'), ...(cur ? { sha: cur.sha } : {}) });
      await lock('poster', key, b.action === 'poster' ? all[key].poster : null);
      return res.status(200).json({ ok: true, poster: all[key] && all[key].poster });
    } catch (e) {
      return res.status(502).json({ error: String(e.message || e) });
    }
  }
  const name = String(b.name || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120);
  if (!name) return res.status(400).json({ error: 'name' });
  const id = crypto.createHash('sha1').update(name).digest('hex').slice(0, 12);
  const file = `public/photos/${id}.jpg`;
  try {
    const cur = await gh('/contents/' + file + '?ref=main');
    if (b.action === 'upload') {
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ''));
      const bytes = m ? Buffer.from(m[1], 'base64') : null;
      if (!bytes || bytes.length < 1000 || bytes.length > 900000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return res.status(400).json({ error: 'image' });
      await gh('/contents/' + file, 'PUT', { message: `תמונה: ${name}`, branch: 'main', content: bytes.toString('base64'), ...(cur ? { sha: cur.sha } : {}) });
    } else if (b.action === 'delete') {
      if (cur) await gh('/contents/' + file, 'DELETE', { message: `הסרת תמונה: ${name}`, branch: 'main', sha: cur.sha });
    } else {
      return res.status(400).json({ error: 'action' });
    }
    // keep the list the site reads in step
    const idx = await gh('/contents/public/photos.json?ref=main');
    const list = idx ? JSON.parse(Buffer.from(idx.content, 'base64').toString('utf8') || '{}') : {};
    if (b.action === 'upload') list[name] = `photos/${id}.jpg?v=${Date.now().toString(36)}`;
    else delete list[name];
    await gh('/contents/public/photos.json', 'PUT', { message: 'עדכון רשימת התמונות', branch: 'main',
      content: Buffer.from(JSON.stringify(list, null, 0)).toString('base64'), ...(idx ? { sha: idx.sha } : {}) });
    await lock('photo', name, list[name] || null);
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
}
