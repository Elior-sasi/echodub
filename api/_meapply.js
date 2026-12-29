// Applies an approved request from a person's own page (api/me.js) to the site's overrides.json.
// Used by api/act.js (one tap in the phone notification) and api/admin.js (the admin page). Elior 29.12.
// kinds: details {birth, since, aka[], links{ig, web}} and fix {key, old[name,kind,role,part?], del, kind, role}
const KINDS = ['cast', 'guest', 'director', 'producer', 'music', 'other'];

export const meData = body => { try { return JSON.parse(((body || '').match(/```json\n([\s\S]*?)\n```/) || [])[1] || 'null'); } catch (e) { return null; } };

export async function applyMe(gh, j, body) {
  if (!j || !['details', 'fix'].includes(j.kind)) return false;
  const d = meData(body); if (!d) throw new Error('no data');
  for (let t = 0; t < 3; t++) {
    const cur = await gh('/contents/public/overrides.json?ref=main');
    const all = cur ? JSON.parse(Buffer.from(cur.content, 'base64').toString('utf8') || '{}') : {};
    let msg = '';
    if (j.kind === 'details') {
      const n = j.name;
      if (/^\d{4}-\d{2}-\d{2}$/.test(d.birth || '')) { const L = all._life = all._life || {}; L[n] = [d.birth, (L[n] && L[n][1]) || '']; }
      if (Number.isInteger(d.since)) (all._since = all._since || {})[n] = d.since;
      if (Array.isArray(d.aka)) { const A = all._aka = all._aka || {}; const v = [...new Set(d.aka.filter(Boolean))]; if (v.length) A[n] = v; else delete A[n]; }
      if (d.links && typeof d.links === 'object') { const P = all._plinks = all._plinks || {}; const v = {}; for (const k of ['ig', 'web']) if (/^https:\/\//.test(d.links[k] || '')) v[k] = d.links[k]; if (Object.keys(v).length) P[n] = v; else delete P[n]; }
      msg = 'פרטים מהדף האישי: ' + n;
    } else {
      const key = String(d.key || ''), old = Array.isArray(d.old) ? d.old : null;
      if (!key || !old || old[0] !== j.name) throw new Error('bad fix');
      const part = Number.isInteger(old[3]) ? old[3] : null;
      const row = (k, r) => part === null ? [j.name, k, r] : [j.name, k, r, part];
      const same = a => x => x[0] === a[0] && x[1] === a[1] && (x[2] || '') === (a[2] || '') && (x[3] ?? null) === (a[3] ?? null);
      const o = all[key] = all[key] || {};
      const oldRow = row(old[1], old[2] || '');
      if ((o.add || []).some(same(oldRow))) o.add = o.add.filter(x => !same(oldRow)(x));
      else if (!(o.del || []).some(same(oldRow))) (o.del = o.del || []).push(oldRow);
      if (!d.del && KINDS.includes(d.kind)) {
        const nr = row(d.kind, String(d.role || '').slice(0, 200));
        o.del = (o.del || []).filter(x => !same(nr)(x));
        if (!(o.add || []).some(same(nr))) (o.add = o.add || []).push(nr);
      }
      for (const k of ['add', 'del']) if (o[k] && !o[k].length) delete o[k];
      if (!Object.keys(o).length) delete all[key];
      msg = (d.del ? 'הסרת קרדיט מהדף האישי: ' : 'תיקון קרדיט מהדף האישי: ') + j.name + ' - ' + key.split('|')[0];
    }
    try {
      await gh('/contents/public/overrides.json', 'PUT', { message: msg, branch: 'main', content: Buffer.from(JSON.stringify(all, null, 1)).toString('base64'), ...(cur ? { sha: cur.sha } : {}) });
      return true;
    } catch (e) { if (t === 2) throw e; await new Promise(r => setTimeout(r, 500)); }
  }
}
