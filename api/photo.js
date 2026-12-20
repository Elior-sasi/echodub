// Receives a voice actor's own photo and opens a pull request with it.
// Nothing appears on the site until the site owner merges the pull request on GitHub.
// Needs GH_TOKEN in Vercel: a fine-grained token on this repo with Contents, Pull requests and Issues: read and write.
import crypto from 'node:crypto';

const REPO = 'Elior-sasi/echodub';
export const config = { api: { bodyParser: { sizeLimit: '2mb' } } };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  if (b.site) return res.status(200).json({ ok: true }); // spam trap
  const clip = (v, n) => String(v || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n).trim();
  const name = clip(b.name, 120), who = clip(b.who, 20), contact = clip(b.contact, 200);
  if (!name || !b.consent || !['me', 'agent'].includes(who)) return res.status(400).json({ error: 'missing' });
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ''));
  if (!m) return res.status(400).json({ error: 'image' });
  const bytes = Buffer.from(m[1], 'base64');
  if (bytes.length < 2000 || bytes.length > 600000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return res.status(400).json({ error: 'image' });
  const token = process.env.GH_TOKEN;
  if (!token) return res.status(503).json({ error: 'not configured' });

  const gh = async (path, method = 'GET', body) => {
    const r = await fetch('https://api.github.com/repos/' + REPO + path, {
      method, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'echodub' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!r.ok) throw new Error(path + ' ' + r.status);
    return r.json();
  };
  try {
    const id = crypto.createHash('sha1').update(name).digest('hex').slice(0, 12);
    const branch = `photo-${id}-${Date.now().toString(36)}`;
    const main = await gh('/git/ref/heads/main');
    await gh('/git/refs', 'POST', { ref: 'refs/heads/' + branch, sha: main.object.sha });
    await gh(`/contents/public/photos/${id}.jpg`, 'PUT', { message: `תמונה: ${name}`, branch, content: bytes.toString('base64') });
    await gh(`/contents/public/photos/${id}.txt`, 'PUT', { message: `שם לתמונה: ${name}`, branch, content: Buffer.from(name).toString('base64') });
    const body = [`**שם:** ${name}`, `**נשלח על ידי:** ${who === 'me' ? 'המדבב/ת עצמו/ה' : 'נציג/ה מטעם המדבב/ת'}`,
      `**אישור:** השולח/ת אישר/ה שהתמונה שלו/ה או שיש לו/ה רשות לפרסם אותה`, `**ליצירת קשר:** ${contact || '-'}`,
      '', 'למעלה, בלשונית **Files changed**, רואים את התמונה. כדי לפרסם אותה באתר: **Merge pull request**. כדי לדחות: **Close pull request**.'].join('\n\n');
    await gh('/pulls', 'POST', { title: `תמונה לאישור: ${name}`, head: branch, base: 'main', body });
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
}
