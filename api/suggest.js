// Receives "missing credit" reports and opens a GitHub issue in this repo.
// Needs the GH_TOKEN environment variable in Vercel (a fine-grained token with Issues: write on this repo).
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
  const body = [`**כותר:** ${title}`, `**שם:** ${name}`, `**תפקיד או דמות:** ${clip(b.role, 200) || '-'}`,
    `**מקור:** ${url || '-'}`, `**הערה:** ${clip(b.note, 1000) || '-'}`, b.prod != null ? `**מזהה באתר:** ${Number(b.prod)}` : ''].join('\n\n');
  const r = await fetch('https://api.github.com/repos/Elior-sasi/echodub/issues', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'echodub' },
    body: JSON.stringify({ title: `קרדיט חסר: ${name} ב${title}`, body, labels: ['דיווח'] }),
  });
  if (!r.ok) return res.status(502).json({ error: 'github ' + r.status });
  return res.status(200).json({ ok: true });
}
