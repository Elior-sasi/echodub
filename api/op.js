// Our opening / trailer videos on Cloudflare R2, played only from this site (Elior 31.12).
// GET /api/op?k=<object key> -> 302 to a link signed for 15 minutes (S3 SigV4 query signing, no packages).
// Only for requests that come from the site's own pages (Referer / Origin). Until the R2 keys are set in
// Vercel (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET) it falls back to the public r2.dev address.
const crypto = require('crypto');

const PUB = 'https://pub-e74a67901205478f876316bd3eef42ea.r2.dev/';
const OK_HOSTS = /^(?:www\.)?echodub\.org$|^echodub(?:-[\w-]+)?\.vercel\.app$|^localhost$|^127\.0\.0\.1$/;
const TTL = 900;

const hmac = (k, s) => crypto.createHmac('sha256', k).update(s, 'utf8').digest();
const sha = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
// RFC 3986 encoding, as SigV4 wants it
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

function presign(key, now = new Date()) {
  const acc = process.env.R2_ACCOUNT_ID, id = process.env.R2_ACCESS_KEY_ID, sec = process.env.R2_SECRET_ACCESS_KEY, bucket = process.env.R2_BUCKET;
  if (!acc || !id || !sec || !bucket) return null;
  const host = acc + '.r2.cloudflarestorage.com';
  const amz = now.toISOString().replace(/[-:]|\.\d{3}/g, ''), day = amz.slice(0, 8);
  const scope = day + '/auto/s3/aws4_request';
  const path = '/' + enc(bucket) + '/' + key.split('/').map(enc).join('/');
  const q = { 'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': id + '/' + scope, 'X-Amz-Date': amz, 'X-Amz-Expires': String(TTL), 'X-Amz-SignedHeaders': 'host' };
  const qs = Object.keys(q).sort().map(k => enc(k) + '=' + enc(q[k])).join('&');
  const req = ['GET', path, qs, 'host:' + host + '\n', 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const sts = ['AWS4-HMAC-SHA256', amz, scope, sha(req)].join('\n');
  const kS = hmac(hmac(hmac(hmac('AWS4' + sec, day), 'auto'), 's3'), 'aws4_request');
  return 'https://' + host + path + '?' + qs + '&X-Amz-Signature=' + crypto.createHmac('sha256', kS).update(sts, 'utf8').digest('hex');
}

function fromSite(req) {
  for (const h of [req.headers.origin, req.headers.referer]) {
    if (!h) continue;
    try { return OK_HOSTS.test(new URL(h).hostname); } catch (e) { return false; }
  }
  return false;
}

module.exports = (req, res) => {
  const key = String((req.query && req.query.k) || '').slice(0, 300);
  if (!/^[\w\-./%]+\.(?:mp4|webm|m4v)$/i.test(key) || key.includes('..')) return res.status(400).send('bad');
  if (!fromSite(req)) return res.status(403).send('הסרטון זמין רק באתר אקודאב: https://www.echodub.org');
  // the key arrives as it sits in the r2.dev address (percent-encoded Hebrew); the object's real name is the decoded one
  let real; try { real = decodeURIComponent(key); } catch (e) { return res.status(400).send('bad'); }
  const url = presign(real) || PUB + key;
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.statusCode = 302; res.setHeader('Location', url); res.end();
};
module.exports.presign = presign;
