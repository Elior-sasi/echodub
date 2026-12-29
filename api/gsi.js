// Google sign-in in redirect mode (Elior 29.12: on the iPhone the sign-in popup stayed white).
// Google posts the ID token here; the page keeps it in the tab's sessionStorage and goes back to where the button was.
// The token is checked again by api/me.js on every call, so nothing here grants anything by itself.
export default function handler(req, res) {
  if (req.method !== 'POST') { res.statusCode = 302; res.setHeader('Location', '/me'); return res.end(); }
  const b = typeof req.body === 'string' ? Object.fromEntries(new URLSearchParams(req.body)) : (req.body || {});
  const cookie = Object.fromEntries(String(req.headers.cookie || '').split(/;\s*/).filter(Boolean).map(c => { const i = c.indexOf('='); return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))]; }));
  const tok = String(b.credential || '');
  const ok = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(tok) && b.g_csrf_token && cookie.g_csrf_token === b.g_csrf_token;
  let exp = 0;
  if (ok) { try { exp = JSON.parse(Buffer.from(tok.split('.')[1], 'base64url').toString('utf8')).exp * 1000; } catch (e) {} }
  const data = JSON.stringify(ok && exp ? { tok, exp } : null).replace(/</g, '\\u003c');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.end(`<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>מתחברים...</title><body style="background:#0B0B0D;color:#fff;font:18px sans-serif;padding:24px">מתחברים...<script>(function(){var d=${data};var back="/me";try{back=localStorage.getItem("me-back")||sessionStorage.getItem("me-back")||"/me";if(!/^\\/[^\\/]/.test(back))back="/me";if(d)localStorage.setItem("me-tok",JSON.stringify(d));localStorage.removeItem("me-back");sessionStorage.removeItem("me-back")}catch(e){}location.replace(d?back:"/me?err=1")})()</script></body></html>`);
}
