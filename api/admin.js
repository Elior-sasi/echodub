// Site admin: add or remove voice-actor photos. Protected by the ADMIN_PASSWORD environment variable in Vercel.
// Writes to the repo with GH_TOKEN (fine-grained, this repo, Contents: read and write); Vercel then redeploys.
import crypto from 'node:crypto';

const REPO = 'Elior-sasi/echodub';
export const config = { api: { bodyParser: { sizeLimit: '2mb' } } };

function okPassword(given) {
  const want = process.env.ADMIN_PASSWORD || '';
  if (!want || typeof given !== 'string') return false;
  const a = crypto.createHash('sha256').update(given).digest(), b = crypto.createHash('sha256').update(want).digest();
  return crypto.timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  if (!process.env.ADMIN_PASSWORD) return res.status(503).json({ error: 'no password set' });
  if (!okPassword(req.headers['x-admin-password'])) {
    await new Promise(r => setTimeout(r, 1500)); // slows down guessing
    return res.status(401).json({ error: 'password' });
  }
  if (b.action === 'check') return res.status(200).json({ ok: true });
  const token = process.env.GH_TOKEN;
  if (!token) return res.status(503).json({ error: 'no github token' });
  const gh = async (path, method = 'GET', body) => {
    const r = await fetch('https://api.github.com/repos/' + REPO + path, {
      method, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'echodub' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 404 && method === 'GET') return null;
    if (!r.ok) throw new Error(path + ' ' + r.status);
    return r.json();
  };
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
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
}
