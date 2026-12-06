// GET  /api/stats            -> aggregated visit stats (needs the STATS_KEY)
// POST /api/stats {code,label} -> name a tracked link, e.g. 0417 = "EA · Gameplay Bots"
// The key is sent in the x-stats-key header.
import { pipeline, configured } from './_redis.js';

function authed(req) {
  const key = process.env.STATS_KEY;
  return key && key.length >= 16 && req.headers['x-stats-key'] === key;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!authed(req)) return res.status(401).json({ error: 'bad key' });
  if (!configured) return res.status(503).json({ error: 'storage not configured' });

  if (req.method === 'POST') {
    let b = req.body;
    if (typeof b === 'string') b = JSON.parse(b || '{}');
    const code = String(b.code || '');
    if (!/^\d{4}$/.test(code)) return res.status(400).json({ error: 'code must be 4 digits' });
    const label = String(b.label || '').slice(0, 80);
    if (label) await pipeline([['HSET', 'cy:labels', code, label]]);
    else await pipeline([['HDEL', 'cy:labels', code]]);
    return res.status(200).json({ ok: true });
  }

  const [raw, labelsFlat] = await pipeline([
    ['LRANGE', 'cy:ev', '0', '-1'],
    ['HGETALL', 'cy:labels']
  ]);
  const labels = {};
  for (let i = 0; i < (labelsFlat || []).length; i += 2) labels[labelsFlat[i]] = labelsFlat[i + 1];

  const events = (raw || [])
    .map((x) => {
      try {
        return JSON.parse(x);
      } catch (e) {
        return null;
      }
    })
    .filter(Boolean)
    .reverse(); // oldest first

  // Group into visits (one browser tab session).
  const visits = new Map();
  for (const e of events) {
    const id = e.s || `${e.t}`;
    let v = visits.get(id);
    if (!v) {
      v = { id, code: e.c || '', first: e.t, last: e.t, pages: [], ms: 0, resume: 0, expands: 0, out: [], ref: e.r || '', co: e.co || '', rg: e.rg || '' };
      visits.set(id, v);
    }
    if (e.c && !v.code) v.code = e.c;
    v.last = Math.max(v.last, e.t);
    if (e.ty === 'view') v.pages.push(e.p);
    if (e.ty === 'leave') v.ms += e.ms || 0;
    if (e.ty === 'resume') v.resume++;
    if (e.ty === 'expand') v.expands++;
    if (e.ty === 'out' && e.l) v.out.push(e.l);
  }

  const all = [...visits.values()];
  const byCode = {};
  for (const v of all) {
    const k = v.code || '';
    const g = (byCode[k] ||= { code: k, label: k ? labels[k] || '' : 'No tracked link', visits: 0, pageViews: 0, ms: 0, resume: 0, first: v.first, last: v.last, pages: {} });
    g.visits++;
    g.pageViews += v.pages.length;
    g.ms += v.ms;
    g.resume += v.resume;
    g.first = Math.min(g.first, v.first);
    g.last = Math.max(g.last, v.last);
    for (const p of v.pages) g.pages[p] = (g.pages[p] || 0) + 1;
  }
  // Labeled codes with no visits yet still show up, so you can see "not opened".
  for (const [code, label] of Object.entries(labels)) {
    if (!byCode[code]) byCode[code] = { code, label, visits: 0, pageViews: 0, ms: 0, resume: 0, first: null, last: null, pages: {} };
  }

  res.status(200).json({
    now: Date.now(),
    totalEvents: events.length,
    codes: Object.values(byCode).sort((a, b) => (b.last || 0) - (a.last || 0)),
    recent: all.sort((a, b) => b.last - a.last).slice(0, 200)
  });
}
