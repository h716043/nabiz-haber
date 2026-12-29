import { safeEdgeFetch } from './safeUrl.js';

function parseAfadDate(raw) {
  if (!raw) return Date.now();
  // AFAD API returns UTC ISO string without trailing Z
  const hasTz = /[Zz]|[+-]\d{2}:\d{2}$/.test(raw);
  const ts = Date.parse(hasTz ? raw : `${raw}Z`);
  return Number.isNaN(ts) ? Date.now() : ts;
}

async function fetchAfad() {
  const now = new Date();
  const start = new Date(now.getTime() - 48 * 3600 * 1000);
  const url =
    `https://deprem.afad.gov.tr/apiv2/event/filter?start=${start.toISOString().slice(0, 19)}` +
    `&end=${now.toISOString().slice(0, 19)}&minmag=2.2&orderby=timedesc&limit=20`;
  const res = await safeEdgeFetch(url, { timeoutMs: 5500, maxBytes: 256 * 1024 });
  if (!res.ok) throw new Error(`AFAD HTTP ${res.status}`);
  const rows = JSON.parse(res.text);
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('AFAD boş yanıt');
  return rows
    .map((r) => ({
      id: `afad-${r.eventID}`,
      magnitude: Number(r.magnitude),
      location: String(r.location || r.province || 'Türkiye').trim(),
      province: String(r.province || '').trim(),
      depth: Number(r.depth) || 0,
      lat: Number(r.latitude),
      lon: Number(r.longitude),
      time: parseAfadDate(r.date),
      source: 'AFAD',
    }))
    .filter((q) => Number.isFinite(q.magnitude) && q.magnitude > 0)
    .sort((a, b) => b.time - a.time)
    .slice(0, 15);
}

async function fetchUsgsTurkey() {
  const url =
    'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson' +
    '&minlatitude=35.5&maxlatitude=42.5&minlongitude=25.5&maxlongitude=45.0' +
    '&minmagnitude=2.5&limit=15&orderby=time';
  const res = await safeEdgeFetch(url, { timeoutMs: 6000, maxBytes: 256 * 1024 });
  if (!res.ok) throw new Error(`USGS HTTP ${res.status}`);
  const data = JSON.parse(res.text);
  const features = Array.isArray(data?.features) ? data.features : [];
  return features
    .map((f) => ({
      id: `usgs-${f.id}`,
      magnitude: Number(f.properties?.mag),
      location: String(f.properties?.place || 'Türkiye Çevresi').trim(),
      province: '',
      depth: Number(f.geometry?.coordinates?.[2]) || 0,
      lat: Number(f.geometry?.coordinates?.[1]),
      lon: Number(f.geometry?.coordinates?.[0]),
      time: Number(f.properties?.time) || Date.now(),
      source: 'USGS',
    }))
    .filter((q) => Number.isFinite(q.magnitude) && q.magnitude > 0)
    .sort((a, b) => b.time - a.time);
}

export async function fetchTurkeyEarthquakes() {
  try {
    const items = await fetchAfad();
    return { items, provider: 'AFAD', updatedAt: new Date().toISOString() };
  } catch {
    try {
      const items = await fetchUsgsTurkey();
      return { items, provider: 'USGS', updatedAt: new Date().toISOString() };
    } catch (err) {
      return { items: [], provider: '', updatedAt: new Date().toISOString(), error: err.message };
    }
  }
}
