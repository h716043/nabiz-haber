import { BUILTIN_FEEDS } from './feeds.js';
import { parseFeedXml } from './rssParser.js';
import { safeFetch } from './security.js';

const CONCURRENCY = 10;
const FEED_TIMEOUT_MS = 9500;
const MAX_FEED_BYTES = 2.5 * 1024 * 1024;
const AUTO_REFRESH_MS = 60_000;
const MAX_ARTICLES = 1800;

const TURKISH_STOPWORDS = new Set([
  've', 'ile', 'icin', 'gibi', 'daha', 'cok', 'kadar', 'olarak', 'olan', 'oldu',
  'olacak', 'olduğu', 'oldugu', 'bir', 'bu', 'su', 'o', 'de', 'da', 'ki', 'mi',
  'mu', 'mı', 'mü', 'ne', 'nasil', 'neden', 'kac', 'kim', 'hangi', 'ama', 'fakat',
  'ancak', 'veya', 'ya', 'hem', 'ise', 'en', 'her', 'hic', 'tum', 'bazi', 'kendi',
  'son', 'yeni', 'yilin', 'yili', 'gun', 'ay', 'saat', 'sonra', 'once', 'karsi',
  'gore', 'uzere', 'yine', 'artik', 'sadece', 'degil', 'var', 'yok', 'etti',
  'etmek', 'edildi', 'yapildi', 'yapti', 'dedi', 'soyledi', 'acikladi', 'geldi',
  'verdi', 'aldi', 'cikti', 'dakika', 'flas', 'flash', 'canli', 'izle',
  'haber', 'haberleri', 'guncel', 'bugun', 'dun', 'yarin', 'turkiye', 'turk',
]);

const FLASH_KEYWORD_RE =
  /\b(son\s+dakika|flaş|flas|flash|acil\s+kod|acil\s+durum|sıcak\s+gelişme|şimdi\s+geldi|az\s+önce|duyuruldu|resmen\s+açıklandı)\b/i;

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

export function extractTokens(title = '') {
  const norm = normalizeTr(title);
  if (!norm) return [];
  const words = norm.split(' ');
  const tokens = [];
  for (const w of words) {
    if (w.length < 3) continue;
    if (TURKISH_STOPWORDS.has(w)) continue;
    if (/^\d+$/.test(w)) continue;
    tokens.push(w);
  }
  return Array.from(new Set(tokens));
}

function jaccardSimilarity(tokensA, tokensB) {
  if (tokensA.length < 3 || tokensB.length < 3) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersect = 0;
  for (const t of setA) {
    if (setB.has(t)) intersect += 1;
  }
  if (intersect < 2) return 0;
  const union = setA.size + setB.size - intersect;
  return intersect / union;
}

function overlapCoefficient(tokensA, tokensB) {
  if (tokensA.length < 3 || tokensB.length < 3) return 0;
  const setB = new Set(tokensB);
  let intersect = 0;
  for (const t of tokensA) {
    if (setB.has(t)) intersect += 1;
  }
  return intersect / Math.min(tokensA.length, tokensB.length);
}

export function computeFlashMeta(item, nowMs = Date.now()) {
  const ageMin = (nowMs - item.publishedAt) / 60_000;
  const hasKeyword = FLASH_KEYWORD_RE.test(item.title);
  if (hasKeyword && ageMin <= 180) {
    return { isFlash: true, flashReason: 'breaking_tag' };
  }
  if (item.isFlashFeed && ageMin <= 45) {
    return { isFlash: true, flashReason: 'flash_feed' };
  }
  if (ageMin <= 25 && item.hasRealDate) {
    return { isFlash: true, flashReason: 'just_now' };
  }
  return { isFlash: false, flashReason: null };
}

export function deduplicateArticles(rawItems) {
  // Exact canonical URL + normalized title dedupe, keeping the richest copy
  const byKey = new Map();
  const byTitleSource = new Map();

  for (const item of rawItems) {
    const cleanUrl = item.link.replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
    const normTitle = normalizeTr(item.title).replace(/\b(guncellendi|son dakika|canli|iste detaylar|flas)\b/g, '').replace(/\s+/g, ' ').trim();
    const titleSourceKey = `${item.source}|${normTitle || normalizeTr(item.title)}`;

    const existing = byKey.get(cleanUrl) || byTitleSource.get(titleSourceKey);
    if (!existing) {
      byKey.set(cleanUrl, item);
      byTitleSource.set(titleSourceKey, item);
      continue;
    }

    // Prefer copy with image, longer summary, and specific category over generic sondakika
    const existingScore =
      (existing.image ? 3 : 0) +
      (existing.summary.length > 60 ? 2 : 0) +
      (existing.category !== 'sondakika' ? 1 : 0);
    const newScore =
      (item.image ? 3 : 0) +
      (item.summary.length > 60 ? 2 : 0) +
      (item.category !== 'sondakika' ? 1 : 0);

    const winner = newScore > existingScore ? { ...item } : { ...existing };
    // Preserve flash feed attribution and earliest/freshest real timestamp
    winner.isFlashFeed = existing.isFlashFeed || item.isFlashFeed;
    winner.categories = Array.from(
      new Set([...(existing.categories || [existing.category]), ...(item.categories || [item.category])])
    );
    if (!winner.image) winner.image = existing.image || item.image;
    if (!winner.summary) winner.summary = existing.summary || item.summary;
    // If one feed put it in a specific category like ekonomi/dunya/spor, keep that as primary
    if (winner.category === 'sondakika') {
      const specificCat = [existing.category, item.category].find((c) => c && c !== 'sondakika');
      if (specificCat) winner.category = specificCat;
    }
    byKey.set(cleanUrl, winner);
    byTitleSource.set(titleSourceKey, winner);
  }

  return Array.from(new Set(byKey.values())).map((a) => ({
    ...a,
    categories: a.categories || [a.category],
  }));
}

export function clusterArticles(articles) {
  // Precompute tokens and cluster similar headlines across distinct sources
  const indexed = articles.map((a) => ({
    article: a,
    tokens: extractTokens(a.title),
  }));

  // Index token -> article positions for fast O(N) candidate lookup instead of O(N^2)
  const inverted = new Map();
  for (let i = 0; i < indexed.length; i++) {
    for (const tok of indexed[i].tokens) {
      let bucket = inverted.get(tok);
      if (!bucket) {
        bucket = [];
        inverted.set(tok, bucket);
      }
      bucket.push(i);
    }
  }

  const assigned = new Array(indexed.length).fill(-1);
  const clusters = [];

  for (let i = 0; i < indexed.length; i++) {
    if (assigned[i] !== -1) continue;
    const base = indexed[i];
    const clusterIdx = clusters.length;
    assigned[i] = clusterIdx;
    const members = [base.article];
    const candidateCounts = new Map();

    // Only cluster within 24 hours of publish time
    for (const tok of base.tokens) {
      const bucket = inverted.get(tok);
      if (!bucket || bucket.length > 80) continue; // skip ultra-common headline words
      for (const j of bucket) {
        if (j <= i || assigned[j] !== -1) continue;
        candidateCounts.set(j, (candidateCounts.get(j) || 0) + 1);
      }
    }

    for (const [j, shared] of candidateCounts.entries()) {
      if (shared < 3) continue;
      const other = indexed[j];
      const timeDiff = Math.abs(base.article.publishedAt - other.article.publishedAt);
      if (timeDiff > 24 * 60 * 60 * 1000) continue;
      const jac = jaccardSimilarity(base.tokens, other.tokens);
      const ov = overlapCoefficient(base.tokens, other.tokens);
      if (jac >= 0.42 || (shared >= 4 && ov >= 0.62)) {
        assigned[j] = clusterIdx;
        members.push(other.article);
      }
    }

    clusters.push(members);
  }

  // Pick lead article per cluster (image + summary + recency) and attach relatedSources
  const results = [];
  for (const members of clusters) {
    // Sort members newest first, then pick best visual/text lead among the fresh ones
    members.sort((a, b) => b.publishedAt - a.publishedAt);

    let lead = members[0];
    let bestScore = -1;
    for (const m of members) {
      const score =
        (m.image ? 4 : 0) +
        (m.summary.length > 60 ? 2 : 0) +
        (m.sourceGroup === 'ajans' || m.sourceGroup === 'uluslararasi' ? 1 : 0);
      if (score > bestScore) {
        bestScore = score;
        lead = m;
      }
    }

    // Deduplicate related coverage by outlet name so each pill is a unique source
    const seenSources = new Set([lead.source]);
    const related = [];
    for (const m of members) {
      if (m.id === lead.id) continue;
      if (seenSources.has(m.source)) continue;
      seenSources.add(m.source);
      related.push({
        id: m.id,
        title: m.title,
        summary: (m.summary || '').slice(0, 220),
        link: m.link,
        source: m.source,
        short: m.short,
        sourceColor: m.sourceColor,
        publishedAt: m.publishedAt,
        publishedIso: m.publishedIso,
      });
    }

    // Keep latest timestamp in cluster so developing stories rise properly
    const newestAt = members[0].publishedAt;
    const allCats = Array.from(new Set(members.flatMap((m) => m.categories || [m.category])));
    const isFlash = members.some((m) => m.isFlash);
    const flashReason = members.find((m) => m.isFlash)?.flashReason || null;

    results.push({
      ...lead,
      publishedAt: newestAt,
      publishedIso: new Date(newestAt).toISOString(),
      categories: allCats,
      isFlash,
      flashReason,
      clusterSize: 1 + related.length,
      related,
      _searchText: normalizeTr(
        `${lead.title} ${lead.summary} ${lead.source} ${related.map((r) => `${r.source} ${r.title}`).join(' ')}`
      ),
    });
  }

  results.sort((a, b) => b.publishedAt - a.publishedAt);
  return results;
}

async function fetchOneFeed(feed) {
  const t0 = Date.now();
  const urls = [feed.url, ...(feed.fallbackUrl ? [feed.fallbackUrl] : [])];
  let lastError = 'Bağlantı hatası';

  for (let i = 0; i < urls.length; i++) {
    try {
      const res = await safeFetch(urls[i], {
        timeoutMs: FEED_TIMEOUT_MS,
        maxBytes: MAX_FEED_BYTES,
        headers: {
          Accept: 'application/rss+xml, application/xml, text/xml, */*;q=0.8',
        },
      });
      const latencyMs = Date.now() - t0;
      if (!res.ok) {
        lastError = `HTTP ${res.status}`;
        continue;
      }
      const { items } = parseFeedXml(res.text, feed);
      if (items.length === 0) {
        lastError = 'RSS içeriği boş veya tanınamadı';
        continue;
      }
      return {
        ok: true,
        feed,
        items,
        health: {
          id: feed.id,
          source: feed.source,
          short: feed.short,
          category: feed.category,
          healthLabel: feed.healthLabel || (i > 0 ? 'Yedek Akış' : ''),
          group: feed.group,
          color: feed.color,
          url: urls[i],
          status: latencyMs > 3000 ? 'slow' : 'ok',
          latencyMs,
          itemCount: items.length,
          lastChecked: new Date().toISOString(),
          lastSuccess: new Date().toISOString(),
          error: null,
        },
      };
    } catch (err) {
      lastError = err.message || 'Bağlantı hatası';
    }
  }

  return {
    ok: false,
    feed,
    items: [],
    health: {
      id: feed.id,
      source: feed.source,
      short: feed.short,
      category: feed.category,
      healthLabel: feed.healthLabel || '',
      group: feed.group,
      color: feed.color,
      url: feed.url,
      status: 'error',
      latencyMs: Date.now() - t0,
      itemCount: 0,
      lastChecked: new Date().toISOString(),
      lastSuccess: null,
      error: lastError,
    },
  };
}

async function runWithConcurrency(items, worker, limit) {
  const results = new Array(items.length);
  let nextIdx = 0;
  async function runner() {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx]);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runner());
  await Promise.all(workers);
  return results;
}

class NewsAggregator {
  constructor() {
    this.articles = []; // clustered
    this.flatArticles = []; // deduplicated unclustered
    this.health = [];
    this.healthById = new Map();
    this.lastUpdated = null;
    this.lastRefreshMs = 0;
    this.isRefreshing = false;
    this.knownIds = new Set();
    this.refreshPromise = null;
    this.listeners = new Set();
    this.timer = null;
    this.customCache = new Map(); // url -> { ts, items, health }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event) {
    for (const fn of this.listeners) {
      try {
        fn(event);
      } catch {
        // ignore broken SSE subscribers
      }
    }
  }

  startAutoRefresh() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.refresh().catch(() => {});
    }, AUTO_REFRESH_MS);
    if (this.timer.unref) this.timer.unref();
  }

  async ensureLoaded() {
    if (this.articles.length > 0) return;
    await this.refresh();
  }

  async refresh({ force = false } = {}) {
    if (this.refreshPromise) return this.refreshPromise;
    if (!force && this.lastRefreshMs && Date.now() - this.lastRefreshMs < 10_000) {
      return {
        newCount: 0,
        total: this.articles.length,
        lastUpdated: this.lastUpdated,
      };
    }

    this.isRefreshing = true;
    const t0 = Date.now();

    this.refreshPromise = (async () => {
      try {
        const results = await runWithConcurrency(BUILTIN_FEEDS, fetchOneFeed, CONCURRENCY);
        const nowMs = Date.now();
        const collected = [];
        const healthList = [];

        for (const r of results) {
          const prev = this.healthById.get(r.feed.id);
          const mergedHealth = r.ok
            ? r.health
            : { ...r.health, lastSuccess: prev?.lastSuccess || null };
          this.healthById.set(r.feed.id, mergedHealth);
          healthList.push(mergedHealth);
          collected.push(...r.items);
        }

        const deduped = deduplicateArticles(collected).map((item) => {
          const flash = computeFlashMeta(item, nowMs);
          return {
            ...item,
            ...flash,
            _searchText: normalizeTr(`${item.title} ${item.summary} ${item.source}`),
          };
        });

        deduped.sort((a, b) => b.publishedAt - a.publishedAt);
        const trimmed = deduped.slice(0, MAX_ARTICLES);
        const clustered = clusterArticles(trimmed);

        let newCount = 0;
        const hadBaseline = this.knownIds.size > 0;
        for (const a of trimmed) {
          if (!this.knownIds.has(a.id)) {
            this.knownIds.add(a.id);
            if (hadBaseline) newCount += 1;
          }
        }
        // Keep knownIds bounded
        if (this.knownIds.size > 8000) {
          const latest = trimmed.map((a) => a.id);
          this.knownIds = new Set(latest);
        }

        this.flatArticles = trimmed;
        this.articles = clustered;
        this.health = healthList;
        this.lastUpdated = new Date().toISOString();
        this.lastRefreshMs = Date.now();

        const summary = {
          type: 'update',
          newCount,
          total: clustered.length,
          flashCount: clustered.filter((a) => a.isFlash).length,
          lastUpdated: this.lastUpdated,
          durationMs: Date.now() - t0,
        };

        if (hadBaseline) {
          this.emit(summary);
        }

        return summary;
      } finally {
        this.isRefreshing = false;
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  async fetchCustomFeeds(customFeeds = []) {
    if (!Array.isArray(customFeeds) || customFeeds.length === 0) {
      return { items: [], health: [] };
    }
    const capped = customFeeds.slice(0, 15).filter((f) => f && typeof f.url === 'string');
    const items = [];
    const health = [];
    const nowMs = Date.now();

    const toFetch = [];
    for (const feed of capped) {
      const cached = this.customCache.get(feed.url);
      if (cached && nowMs - cached.ts < 60_000) {
        items.push(...cached.items);
        health.push(cached.health);
      } else {
        toFetch.push({
          id: `custom-${normalizeTr(feed.name || feed.url).slice(0, 24)}`,
          source: String(feed.name || 'Özel Kaynak').slice(0, 40),
          short: String(feed.short || feed.name || 'RSS').slice(0, 3).toUpperCase(),
          url: feed.url,
          category: feed.category || 'gundem',
          group: 'ozel',
          color: '#0F766E',
          isFlashFeed: Boolean(feed.isFlashFeed),
        });
      }
    }

    if (toFetch.length > 0) {
      const results = await runWithConcurrency(toFetch, fetchOneFeed, 5);
      for (const r of results) {
        const enriched = r.items.map((item) => ({
          ...item,
          categories: [item.category],
          ...computeFlashMeta(item, nowMs),
          clusterSize: 1,
          related: [],
          isCustom: true,
          _searchText: normalizeTr(`${item.title} ${item.summary} ${item.source}`),
        }));
        this.customCache.set(r.feed.url, {
          ts: nowMs,
          items: enriched,
          health: r.health,
        });
        items.push(...enriched);
        health.push(r.health);
      }
    }

    return { items, health };
  }

  query({
    category = 'tumu',
    q = '',
    sources = null,
    windowKey = 'all',
    sort = 'newest',
    cluster = true,
    flashOnly = false,
    limit = 60,
    offset = 0,
    extraItems = [],
  } = {}) {
    const base = cluster ? this.articles : this.flatArticles;
    let pool = extraItems.length > 0 ? [...base, ...extraItems] : base;

    const nowMs = Date.now();

    // Time window filter
    const windowMsMap = {
      '30m': 30 * 60 * 1000,
      '1h': 60 * 60 * 1000,
      '6h': 6 * 60 * 60 * 1000,
      '24h': 24 * 60 * 60 * 1000,
      today: (() => {
        const d = new Date(nowMs);
        d.setHours(0, 0, 0, 0);
        return nowMs - d.getTime();
      })(),
    };
    const maxAgeMs = windowMsMap[windowKey];
    if (maxAgeMs != null) {
      pool = pool.filter((a) => nowMs - a.publishedAt <= maxAgeMs);
    }

    // Category filter
    if (category && category !== 'tumu') {
      if (category === 'sondakika') {
        pool = pool.filter((a) => a.isFlash || (a.categories || [a.category]).includes('sondakika'));
      } else {
        pool = pool.filter((a) => (a.categories || [a.category]).includes(category));
      }
    }

    if (flashOnly) {
      pool = pool.filter((a) => a.isFlash);
    }

    // Source inclusion filter
    if (sources && sources.length > 0) {
      const allowed = new Set(sources);
      pool = pool.filter(
        (a) =>
          allowed.has(a.source) ||
          (a.related || []).some((r) => allowed.has(r.source))
      );
    }

    // Turkish-aware search
    const normQ = normalizeTr(q);
    if (normQ) {
      const terms = normQ.split(' ').filter(Boolean);
      pool = pool.filter((a) => {
        const hay = a._searchText || normalizeTr(`${a.title} ${a.summary} ${a.source}`);
        return terms.every((t) => hay.includes(t));
      });
    }

    // Sort
    const sorted = [...pool];
    if (sort === 'clustered') {
      sorted.sort((a, b) => (b.clusterSize || 1) - (a.clusterSize || 1) || b.publishedAt - a.publishedAt);
    } else if (sort === 'flash') {
      sorted.sort((a, b) => Number(b.isFlash) - Number(a.isFlash) || b.publishedAt - a.publishedAt);
    } else {
      sorted.sort((a, b) => b.publishedAt - a.publishedAt);
    }

    // Compute counts across all loaded items for UI badges
    const allBase = extraItems.length > 0 ? [...base, ...extraItems] : base;
    const counts = {
      tumu: allBase.length,
      sondakika: allBase.filter((a) => a.isFlash).length,
      gundem: 0,
      ekonomi: 0,
      dunya: 0,
      teknoloji: 0,
      spor: 0,
      saglik: 0,
      kultur: 0,
    };
    for (const a of allBase) {
      for (const c of a.categories || [a.category]) {
        if (c !== 'sondakika' && c !== 'tumu' && counts[c] != null) {
          counts[c] += 1;
        }
      }
    }

    const cleanSlice = sorted.slice(offset, offset + limit).map(({ _searchText, ...rest }) => rest);

    return {
      items: cleanSlice,
      total: sorted.length,
      hasMore: offset + limit < sorted.length,
      counts,
      lastUpdated: this.lastUpdated,
      isRefreshing: this.isRefreshing,
      activeFeeds: this.health.filter((h) => h.status !== 'error').length,
      totalFeeds: this.health.length,
    };
  }

  getWire(limit = 20) {
    return this.flatArticles
      .slice(0, limit)
      .map(({ _searchText, ...rest }) => rest);
  }

  getTopClusters(limit = 8) {
    return this.articles
      .filter((a) => (a.clusterSize || 1) >= 2)
      .sort((a, b) => (b.clusterSize || 1) - (a.clusterSize || 1) || b.publishedAt - a.publishedAt)
      .slice(0, limit)
      .map(({ _searchText, ...rest }) => rest);
  }

  getHealth() {
    const ok = this.health.filter((h) => h.status === 'ok').length;
    const slow = this.health.filter((h) => h.status === 'slow').length;
    const error = this.health.filter((h) => h.status === 'error').length;
    return {
      summary: { total: this.health.length, ok, slow, error },
      lastUpdated: this.lastUpdated,
      feeds: this.health,
    };
  }
}

export const aggregator = new NewsAggregator();
