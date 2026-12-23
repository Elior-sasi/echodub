// Dubbing credits read from the end of a recording by Recut (Elior's recording app): opens a GitHub issue labelled דיווח,
// which the admin page shows as a list of lines to approve. Nothing reaches the site without his approval.
// Sent as text/plain (no CORS preflight from the desktop app).
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); return res.status(204).end(); }
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  let b = req.body || {};
  if (typeof b === 'string') { try { b = JSON.parse(b || '{}'); } catch (_) { return res.status(400).json({ error: 'json' }); } }
  const clip = (v, n) => String(v ?? '').replace(/[\u0000-\u001f`]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const title = clip(b.title, 200);
  const lines = (Array.isArray(b.lines) ? b.lines : []).map(l => clip(l, 120)).filter(l => /[\u05d0-\u05ea]{2}/.test(l)).slice(0, 80);
  if (!title || lines.length < 2) return res.status(400).json({ error: 'missing' });
  const token = process.env.GH_TOKEN;
  if (!token) return res.status(503).json({ error: 'not configured' });
  const year = /^\d{4}$/.test(String(b.year || '')) ? String(b.year) : '';
  const ep = b.s && b.e ? `עונה ${clip(b.s, 4)} פרק ${clip(b.e, 5)}` : '';
  const body = [`**כותר:** ${title}`, `**שם:** -`, year ? `**שנה:** ${year}` : '', ep ? `**פרק:** ${ep}` : '', `**מקור:** ${clip(b.from, 40) || 'הקלטה'}`,
    '**שורות:**', '```', JSON.stringify(lines), '```'].filter(Boolean).join('\n\n');
  const r = await fetch('https://api.github.com/repos/Elior-sasi/echodub/issues', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'echodub' },
    body: JSON.stringify({ title: `קרדיטים מהקלטה: ${title}${ep ? ' - ' + ep : ''}`, body, labels: ['דיווח'] }),
  });
  if (!r.ok) return res.status(502).json({ error: 'github ' + r.status });
  return res.status(200).json({ ok: true });
}
