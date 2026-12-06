// POST /api/t — records one anonymous visit event (see src/js/track.js).
import { pipeline, configured } from './_redis.js';

const TYPES = new Set(['view', 'leave', 'resume', 'expand', 'out']);
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|embedly|whatsapp|discord|slack/i;
const MAX_EVENTS = 50000;

function clean(s, n) {
  return typeof s === 'string' ? s.replace(/[^\w\-./: ]/g, '').slice(0, n) : '';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (!configured) return res.status(204).end();
  if (BOT.test(req.headers['user-agent'] || '')) return res.status(204).end();

  let b = req.body;
  if (typeof b === 'string') {
    try {
      b = JSON.parse(b);
    } catch (e) {
      return res.status(400).end();
    }
  }
  if (!b || !TYPES.has(b.type)) return res.status(400).end();

  const ev = {
    t: Date.now(),
    ty: b.type,
    c: /^\d{4}$/.test(b.code || '') ? b.code : '',
    s: clean(b.sid, 16),
    p: clean(b.path, 120) || '/',
    r: clean(b.ref, 80),
    l: clean(b.label, 80),
    ms: Number.isFinite(b.ms) ? Math.max(0, Math.min(b.ms, 3600000)) : undefined,
    co: clean(req.headers['x-vercel-ip-country'] || '', 2),
    rg: clean(decodeURIComponent(req.headers['x-vercel-ip-country-region'] || ''), 10)
  };

  try {
    await pipeline([
      ['LPUSH', 'cy:ev', JSON.stringify(ev)],
      ['LTRIM', 'cy:ev', '0', String(MAX_EVENTS - 1)]
    ]);
  } catch (e) {
    return res.status(204).end();
  }
  res.status(204).end();
}
