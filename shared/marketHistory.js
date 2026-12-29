import { safeEdgeFetch } from './safeUrl.js';

const FX_IDS = new Set(['USD', 'EUR', 'GBP']);
const CRYPTO_PAIRS = {
  BTC: 'XBTUSD',
  ETH: 'ETHUSD',
};

export async function fetchMarketHistory(id = 'USD', days = 30) {
  const safeId = String(id || '').toUpperCase();
  const safeDays = Math.max(7, Math.min(90, Number(days) || 30));

  if (FX_IDS.has(safeId)) {
    const end = new Date();
    const start = new Date(end.getTime() - safeDays * 86400_000);
    const fmt = (d) => d.toISOString().slice(0, 10);
    const url = `https://api.frankfurter.app/${fmt(start)}..${fmt(end)}?from=${safeId}&to=TRY`;
    const res = await safeEdgeFetch(url, { timeoutMs: 6000, maxBytes: 128 * 1024 });
    if (!res.ok) throw new Error(`Tarihsel kur verisi alınamadı (HTTP ${res.status}).`);
    const data = JSON.parse(res.text);
    const rates = data?.rates || {};
    const points = Object.keys(rates)
      .sort()
      .map((date) => ({ date, value: Number(rates[date]?.TRY) }))
      .filter((p) => Number.isFinite(p.value) && p.value > 0);
    return { id: safeId, unit: '₺', source: 'Frankfurter (ECB)', days: safeDays, points };
  }

  if (CRYPTO_PAIRS[safeId]) {
    const pair = CRYPTO_PAIRS[safeId];
    const url = `https://api.kraken.com/0/public/OHLC?pair=${pair}&interval=1440`;
    const res = await safeEdgeFetch(url, { timeoutMs: 6000, maxBytes: 256 * 1024 });
    if (!res.ok) throw new Error(`Tarihsel kripto verisi alınamadı (HTTP ${res.status}).`);
    const result = JSON.parse(res.text)?.result || {};
    const key = Object.keys(result).find((k) => k !== 'last');
    const candles = Array.isArray(result[key]) ? result[key] : [];
    const points = candles.slice(-safeDays).map((c) => ({
      date: new Date(Number(c[0]) * 1000).toISOString().slice(0, 10),
      value: Number(c[4]),
    })).filter((p) => Number.isFinite(p.value) && p.value > 0);
    return { id: safeId, unit: '$', source: 'Kraken', days: safeDays, points };
  }

  return { id: safeId, unit: '₺', source: '', days: safeDays, points: [] };
}
