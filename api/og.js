// Share picture (og:image, 1200x630) for a title or a person, design A (Elior 26.12):
// the poster (or a round photo with an orange ring) on the right, the name and details beside it, the logo below.
// The page's own build (scripts/prerender.cjs) writes the address with everything the picture needs:
//   /api/og?h=<name>&k=<small line above>&s=<line below>&i=<picture url>&r=1 (round = a person)
// Made on the first request and kept by the CDN for a year (the address changes when the details do).
const path = require('path');
process.env.FONTCONFIG_PATH = path.join(__dirname, '_og');
const sharp = require('sharp');

// pictures come only from where the site's own posters and photos live
const HOSTS = /^https:\/\/(image\.tmdb\.org|static\.wikia\.nocookie\.net|upload\.wikimedia\.org|raw\.githubusercontent\.com\/Elior-sasi\/echodub|s4\.anilist\.co|hotcinema\.co\.il|movieland\.co\.il|www\.seret\.co\.il|unitedking\.co\.il|www\.planetcinema\.co\.il|media\.cinema-city\.co\.il|www\.echodub\.org)\//;
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };

// the name on one line, or two when long, sized to fit the 640px beside the picture
function nameLines(h) {
  const per = 0.56;  // Rubik bold: about 0.56 of the size per letter
  if (h.length * per * 80 <= 640) return { lines: [h], size: 80 };
  const words = h.split(' ');
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '), b = words.slice(i).join(' '), m = Math.max(a.length, b.length);
    if (!best || m < best.m) best = { lines: [a, b], m };
  }
  if (best) return { lines: best.lines, size: Math.max(44, Math.min(72, Math.floor(640 / (best.m * per)))) };
  return { lines: [h], size: Math.max(40, Math.floor(640 / (h.length * per))) };
}

async function picture(url, round) {
  if (!url || !HOSTS.test(url)) return null;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'echodub-og' } });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (round) {
      const img = await sharp(buf).resize(400, 400, { fit: 'cover', position: 'attention' }).png().toBuffer();
      const mask = Buffer.from('<svg width="400" height="400"><circle cx="200" cy="200" r="200"/></svg>');
      return { buf: await sharp(img).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer(), w: 400, h: 400 };
    }
    const img = await sharp(buf).resize(360, 540, { fit: 'cover' }).png().toBuffer();
    const mask = Buffer.from('<svg width="360" height="540"><rect width="360" height="540" rx="18"/></svg>');
    return { buf: await sharp(img).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer(), w: 360, h: 540 };
  } catch (e) {
    return null;
  }
}

module.exports = async (req, res) => {
  const q = req.query || {};
  const h = clip(q.h, 60), k = clip(q.k, 60), s = clip(q.s, 70), round = q.r === '1';
  if (!h) return res.status(400).send('name');
  const pic = await picture(String(q.i || ''), round);
  // text column: right edge beside the picture (or the page's right margin when there is none)
  const right = pic ? (round ? 1200 - 90 - 400 - 70 : 1200 - 60 - 360 - 70) : 1140;
  const { lines, size } = nameLines(h);
  const top = 290 - ((lines.length - 1) * size * 1.08) / 2;
  const t = (x, y, txt, sz, fill, w) => `<text x="${x}" y="${y}" direction="rtl" text-anchor="start" font-family="Rubik" font-weight="${w}" font-size="${sz}" fill="${fill}">${esc(txt)}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
<defs>
<radialGradient id="o" cx="92%" cy="8%" r="60%"><stop offset="0" stop-color="#FF8A3D" stop-opacity=".2"/><stop offset="1" stop-color="#FF8A3D" stop-opacity="0"/></radialGradient>
<radialGradient id="b" cx="0%" cy="100%" r="60%"><stop offset="0" stop-color="#3B82F6" stop-opacity=".22"/><stop offset="1" stop-color="#3B82F6" stop-opacity="0"/></radialGradient>
<linearGradient id="w" x1="0" x2="1"><stop offset="0" stop-color="#FF8A3D"/><stop offset="1" stop-color="#6FA8FF"/></linearGradient>
</defs>
<rect width="1200" height="630" fill="#0b0c0f"/><rect width="1200" height="630" fill="url(#o)"/><rect width="1200" height="630" fill="url(#b)"/>
${round && pic ? `<circle cx="${1200 - 90 - 200}" cy="315" r="210" fill="#FF8A3D"/>` : ''}
${k ? t(right, top - size * 0.95, k, 32, '#FF8A3D', 500) : ''}
${lines.map((l, i) => t(right, top + i * size * 1.08, l, size, '#f2f2f4', 700)).join('')}
${s ? t(right, top + (lines.length - 1) * size * 1.08 + 62, s, 34, '#b8b8c2', 400) : ''}
<text x="186" y="590" direction="rtl" text-anchor="start" font-family="Rubik" font-weight="900" font-size="40"><tspan fill="#f2f2f4">אקו</tspan><tspan fill="url(#w)">דאב</tspan></text>
</svg>`;
  try {
    const layers = [];
    if (pic) layers.push(round ? { input: pic.buf, left: 1200 - 90 - 400, top: 115 } : { input: pic.buf, left: 1200 - 60 - 360, top: 45 });
    const out = await sharp(Buffer.from(svg)).composite(layers).jpeg({ quality: 86 }).toBuffer();
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000, immutable');
    return res.status(200).send(out);
  } catch (e) {
    return res.status(500).send('og');
  }
};
