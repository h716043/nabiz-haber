export function normalizeTr(input = '') {
  return String(input)
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/i̇/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/â/g, 'a')
    .replace(/î/g, 'i')
    .replace(/û/g, 'u')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatRelativeTime(timestampMs, nowMs = Date.now()) {
  if (!timestampMs) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return 'Az önce';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} dk önce`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} sa önce`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Dün';
  if (diffDay < 7) return `${diffDay} gün önce`;
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(timestampMs));
}

export function formatClock(timestampMs) {
  if (!timestampMs) return '';
  return new Intl.DateTimeFormat('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(timestampMs));
}

export function formatFullDateTime(timestampMs) {
  if (!timestampMs) return '';
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(timestampMs));
}

export function formatMastheadDate(date = new Date()) {
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'long',
  }).format(date);
}

export function formatLiveClock(date = new Date()) {
  return new Intl.DateTimeFormat('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatMarketPrice(price, unit = '₺', decimals = 2) {
  if (price == null || Number.isNaN(Number(price))) return '—';
  const formatted = new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(price));
  return unit === '$' ? `$${formatted}` : `${formatted} ${unit}`;
}

export function formatPercent(change) {
  if (change == null || !Number.isFinite(Number(change))) return null;
  const n = Number(change);
  const sign = n > 0 ? '+' : '';
  return `${sign}${new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)}%`;
}

export const CATEGORY_LABELS = {
  tumu: 'Tümü',
  sondakika: 'Son Dakika',
  gundem: 'Gündem',
  ekonomi: 'Ekonomi',
  dunya: 'Dünya',
  teknoloji: 'Teknoloji',
  spor: 'Spor',
  saglik: 'Sağlık',
  kultur: 'Kültür & Sanat',
};

export function getCategoryLabel(catId) {
  return CATEGORY_LABELS[catId] || 'Gündem';
}

export function findMatchingKeywords(article, keywords = []) {
  if (!keywords.length || !article) return [];
  const hay = normalizeTr(`${article.title || ''} ${article.summary || ''}`);
  if (!hay) return [];
  const matches = [];
  for (const kw of keywords) {
    const norm = normalizeTr(kw);
    if (norm && hay.includes(norm)) {
      matches.push(kw);
    }
  }
  return matches;
}

export function splitHighlightParts(text, query) {
  if (!text || !query || !query.trim()) return [{ text, match: false }];
  const terms = query
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!terms.length) return [{ text, match: false }];
  const re = new RegExp(`(${terms.join('|')})`, 'giu');
  const rawParts = text.split(re);
  const lowerTerms = new Set(query.trim().toLocaleLowerCase('tr-TR').split(/\s+/));
  return rawParts
    .filter(Boolean)
    .map((part) => ({
      text: part,
      match:
        lowerTerms.has(part.toLocaleLowerCase('tr-TR')) ||
        terms.some((t) => new RegExp(`^${t}$`, 'iu').test(part)),
    }));
}

export function isSafeExternalUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}
