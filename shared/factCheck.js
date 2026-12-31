import { safeEdgeFetch } from './safeUrl.js';
import { extractTokens, normalizeTr, parseFeedXml } from './newsCore.js';

export const FACT_CHECK_FEEDS = [
  {
    id: 'teyit-org',
    source: 'Teyit.org',
    short: 'TYT',
    url: 'https://teyit.org/feed',
    color: '#0F766E',
  },
  {
    id: 'malumatfurus',
    source: 'Malumatfuruş',
    short: 'MLM',
    url: 'https://www.malumatfurus.org/feed/',
    color: '#4338CA',
  },
  {
    id: 'dogrula-org',
    source: 'Doğrula',
    short: 'DGR',
    url: 'https://www.dogrula.org/feed/',
    color: '#0369A1',
  },
];

export async function fetchFactChecks() {
  const results = await Promise.allSettled(
    FACT_CHECK_FEEDS.map(async (feed) => {
      const res = await safeEdgeFetch(feed.url, {
        timeoutMs: 6500,
        maxBytes: 256 * 1024,
        headers: { Accept: 'application/rss+xml, application/xml, text/xml, */*;q=0.8' },
      });
      if (!res.ok) return [];
      const parsed = parseFeedXml(res.text, { ...feed, category: 'gundem', group: 'bagimsiz' });
      return parsed.items.slice(0, 12).map((item) => ({
        id: item.id,
        title: item.title,
        summary: (item.summary || '').slice(0, 200),
        link: item.link,
        source: feed.source,
        short: feed.short,
        color: feed.color,
        publishedAt: item.publishedAt,
        tokens: extractTokens(item.title),
      }));
    })
  );

  const items = results
    .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0))
    .slice(0, 24);

  return {
    items,
    sources: FACT_CHECK_FEEDS.map((f) => f.source),
    updatedAt: new Date().toISOString(),
  };
}

export function findMatchingFactCheck(article, factChecks = []) {
  if (!article?.title || !factChecks?.length) return null;
  const artTokens = new Set(extractTokens(article.title));
  if (artTokens.size < 2) return null;
  const artNorm = normalizeTr(article.title);

  let best = null;
  let bestScore = 0;
  for (const fc of factChecks) {
    const fcTokens = fc.tokens || extractTokens(fc.title);
    let shared = 0;
    for (const t of fcTokens) {
      if (artTokens.has(t) || (t.length >= 5 && artNorm.includes(t))) shared += 1;
    }
    if (shared >= 3 && shared > bestScore) {
      bestScore = shared;
      best = fc;
    }
  }
  return best;
}
