import * as cheerio from 'cheerio';
import { buildPushHTTPRequest } from '@pushforge/builder';
import { BUILTIN_FEEDS, CATEGORIES, SOURCE_GROUPS, UNIQUE_SOURCES } from '../server/feeds.js';
import {
  BATCH_GROUPS,
  buildCounts,
  parseFeedXml,
  processRawItems,
} from '../shared/newsCore.js';
import { safeEdgeFetch, sanitizeHttpUrl } from '../shared/safeUrl.js';
import { fetchCityWeather } from '../shared/weather.js';
import { fetchTurkeyEarthquakes } from '../shared/earthquakes.js';
import { fetchMarketHistory } from '../shared/marketHistory.js';
import { fetchSuperLig } from '../shared/sports.js';
import { fetchMorningInfo } from '../shared/morning.js';
import { analyzeNoise } from '../shared/noiseFilter.js';

const CACHE_TTL_SEC = 60;
const MARKETS_TTL_SEC = 60;
const ARTICLE_TTL_SEC = 600;
const MAX_FEED_BYTES = 2.5 * 1024 * 1024;
const BATCH_NAMES = Object.keys(BATCH_GROUPS);

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(data, { status = 200, cacheSeconds = 0 } = {}) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...CORS_HEADERS,
  };
  if (cacheSeconds > 0) {
    headers['Cache-Control'] = `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}`;
  } else {
    headers['Cache-Control'] = 'no-store';
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function extractiveSummary(title = '', text = '') {
  const sentences = String(text || '')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 30 && s.length <= 260);
  const bullets = sentences.slice(0, 3);
  if (bullets.length === 0 && title) bullets.push(title);
  const noise = analyzeNoise({ title, summary: text });
  return {
    bullets,
    whyItMatters: sentences[3] || 'Gelişme birden fazla kaynak tarafından yakından izleniyor.',
    tone: noise.isNoise ? noise.label : 'Bilgilendirici',
    provider: 'Yerel Özet',
  };
}

async function sendWebPushBroadcast(env, message) {
  if (!env?.VAPID_PRIVATE_JWK || !env?.NABIZ_CACHE) return 0;
  const subs = (await readKvJson(env, 'push-subs-v1')) || [];
  if (!Array.isArray(subs) || subs.length === 0) return 0;
  const remaining = [];
  let sent = 0;

  for (const sub of subs.slice(0, 60)) {
    try {
      const req = await buildPushHTTPRequest({
        privateJWK: env.VAPID_PRIVATE_JWK,
        subscription: sub,
        message: {
          payload: message,
          adminContact: 'mailto:haber@yildizhanpos.com',
          options: { ttl: 3600, urgency: 'high' },
        },
      });
      const res = await fetch(req.endpoint, {
        method: 'POST',
        headers: req.headers,
        body: req.body,
      });
      if (res.status === 404 || res.status === 410) continue; // drop expired sub
      remaining.push(sub);
      if (res.ok) sent += 1;
    } catch {
      remaining.push(sub);
    }
  }

  if (remaining.length !== subs.length) {
    await writeKvJson(env, 'push-subs-v1', remaining, 30 * 86400);
  }
  return sent;
}

function logEvent(level, event, details = {}) {
  const entry = JSON.stringify({ level, event, ts: new Date().toISOString(), ...details });
  if (level === 'error') console.error(entry);
  else console.log(entry);
}

function cacheKeyUrl(key) {
  return `https://nabiz-cache.internal/${key}`;
}

async function readCache(key) {
  try {
    const res = await caches.default.match(cacheKeyUrl(key));
    if (!res) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function writeCache(ctx, key, data, ttlSec) {
  const res = new Response(JSON.stringify(data), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${ttlSec}`,
    },
  });
  ctx.waitUntil(caches.default.put(cacheKeyUrl(key), res).catch(() => {}));
}

async function fetchOneFeed(feed) {
  const t0 = Date.now();
  const urls = [feed.url, ...(feed.fallbackUrl ? [feed.fallbackUrl] : [])];
  let lastError = 'Bağlantı hatası';

  for (let i = 0; i < urls.length; i++) {
    try {
      const res = await safeEdgeFetch(urls[i], {
        timeoutMs: 8500,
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

async function readKvJson(env, key) {
  if (!env?.NABIZ_CACHE) return null;
  try {
    return await env.NABIZ_CACHE.get(key, { type: 'json' });
  } catch {
    return null;
  }
}

async function writeKvJson(env, key, data, ttlSec = 3600) {
  if (!env?.NABIZ_CACHE) return;
  try {
    await env.NABIZ_CACHE.put(key, JSON.stringify(data), { expirationTtl: ttlSec });
  } catch (err) {
    logEvent('error', 'kv_write_failed', { key, message: err?.message });
  }
}

async function loadBatch(batchName, ctx, env, { force = false } = {}) {
  const categories = BATCH_GROUPS[batchName];
  if (!categories) throw new Error(`Geçersiz batch adı: ${batchName}`);

  const key = `batch-v1-${batchName}`;
  if (!force) {
    const cached = await readCache(key);
    if (cached) return { ...cached, cached: true };
    const kvCached = await readKvJson(env, key);
    if (kvCached) {
      writeCache(ctx, key, kvCached, CACHE_TTL_SEC);
      return { ...kvCached, cached: true, source: 'kv' };
    }
  }

  const feeds = BUILTIN_FEEDS.filter((f) => categories.includes(f.category));
  const results = await Promise.all(feeds.map(fetchOneFeed));

  const items = [];
  const health = [];
  for (const r of results) {
    health.push(r.health);
    if (r.items.length > 0) items.push(...r.items);
  }

  const payload = {
    batch: batchName,
    items,
    health,
    fetchedAt: new Date().toISOString(),
    cached: false,
  };

  if (items.length > 0) {
    writeCache(ctx, key, payload, CACHE_TTL_SEC);
  }
  return payload;
}

function parseTrNumber(str) {
  if (typeof str === 'number') return str;
  if (!str || typeof str !== 'string') return null;
  const cleaned = str.replace(/[$₺€£%\s]/g, '').replace(/\./g, '').replace(',', '.');
  const val = Number(cleaned);
  return Number.isFinite(val) ? val : null;
}

function parseTcmbXml(xml) {
  const items = [];
  for (const code of ['USD', 'EUR', 'GBP']) {
    const re = new RegExp(`<Currency[^>]*CurrencyCode="${code}"[^>]*>([\\s\\S]*?)<\\/Currency>`, 'i');
    const m = xml.match(re);
    if (!m) continue;
    const sellMatch = m[1].match(/<ForexSelling>([\d.]+)<\/ForexSelling>/i);
    if (!sellMatch) continue;
    const price = Number(sellMatch[1]);
    if (!Number.isFinite(price)) continue;
    items.push({
      id: code,
      symbol: `${code}/TRY`,
      label: code === 'USD' ? 'Dolar' : code === 'EUR' ? 'Euro' : 'Sterlin',
      price,
      change: null,
      unit: '₺',
      decimals: 4,
      provider: 'TCMB',
    });
  }
  return items;
}

async function loadMarkets(ctx, { force = false } = {}) {
  const key = 'markets-v1';
  if (!force) {
    const cached = await readCache(key);
    if (cached) return cached;
  }

  const [truncgilRes, cryptoRes] = await Promise.allSettled([
    safeEdgeFetch('https://finans.truncgil.com/today.json', { timeoutMs: 6000, maxBytes: 512 * 1024 }),
    safeEdgeFetch(
      'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd,try&include_24hr_change=true',
      { timeoutMs: 6000, maxBytes: 128 * 1024 }
    ),
  ]);

  const items = [];
  const sources = [];
  let providerDate = null;

  if (truncgilRes.status === 'fulfilled' && truncgilRes.value.ok) {
    try {
      const data = JSON.parse(truncgilRes.value.text);
      const specs = [
        { key: 'USD', id: 'USD', symbol: 'USD/TRY', label: 'Dolar', unit: '₺', decimals: 2 },
        { key: 'EUR', id: 'EUR', symbol: 'EUR/TRY', label: 'Euro', unit: '₺', decimals: 2 },
        { key: 'GBP', id: 'GBP', symbol: 'GBP/TRY', label: 'Sterlin', unit: '₺', decimals: 2 },
        { key: 'gram-altin', id: 'GAU', symbol: 'G.Altın', label: 'Gram Altın', unit: '₺', decimals: 0 },
        { key: 'ceyrek-altin', id: 'CEYREK', symbol: 'Çeyrek', label: 'Çeyrek Altın', unit: '₺', decimals: 0 },
        { key: 'ons', id: 'XAU', symbol: 'Ons', label: 'Ons Altın', unit: '$', decimals: 0 },
        { key: 'gumus', id: 'XAG', symbol: 'Gümüş', label: 'Gümüş (Gr)', unit: '₺', decimals: 2 },
      ];
      for (const s of specs) {
        const entry = data[s.key];
        if (!entry) continue;
        const price = parseTrNumber(entry['Satış'] ?? entry['Alış']);
        const change = parseTrNumber(entry['Değişim']);
        if (price == null || price <= 0) continue;
        items.push({ id: s.id, symbol: s.symbol, label: s.label, price, change, unit: s.unit, decimals: s.decimals, provider: 'Piyasa' });
      }
      if (items.length > 0) {
        sources.push('Truncgil Finans');
        providerDate = data.Update_Date || null;
      }
    } catch {
      // fall through to TCMB
    }
  }

  if (items.length === 0) {
    try {
      const tcmb = await safeEdgeFetch('https://www.tcmb.gov.tr/kurlar/today.xml', { timeoutMs: 6000, maxBytes: 256 * 1024 });
      if (tcmb.ok) {
        const parsed = parseTcmbXml(tcmb.text);
        if (parsed.length > 0) {
          items.push(...parsed);
          sources.push('TCMB');
        }
      }
    } catch {
      // ignore
    }
  }

  let hasCrypto = false;
  if (cryptoRes.status === 'fulfilled' && cryptoRes.value.ok) {
    try {
      const data = JSON.parse(cryptoRes.value.text);
      if (data.bitcoin?.usd) {
        items.push({
          id: 'BTC', symbol: 'BTC/USD', label: 'Bitcoin', price: data.bitcoin.usd,
          change: Number.isFinite(data.bitcoin.usd_24h_change) ? data.bitcoin.usd_24h_change : null,
          unit: '$', decimals: 0, provider: 'CoinGecko',
        });
        hasCrypto = true;
      }
      if (data.ethereum?.usd) {
        items.push({
          id: 'ETH', symbol: 'ETH/USD', label: 'Ethereum', price: data.ethereum.usd,
          change: Number.isFinite(data.ethereum.usd_24h_change) ? data.ethereum.usd_24h_change : null,
          unit: '$', decimals: 0, provider: 'CoinGecko',
        });
        hasCrypto = true;
      }
      if (hasCrypto) sources.push('CoinGecko');
    } catch {
      // fall through to Kraken
    }
  }

  // Fallback crypto source (Kraken public Ticker) when CoinGecko rate-limits edge IPs
  if (!hasCrypto) {
    try {
      const kraken = await safeEdgeFetch(
        'https://api.kraken.com/0/public/Ticker?pair=XBTUSD,ETHUSD',
        { timeoutMs: 5000, maxBytes: 128 * 1024 }
      );
      if (kraken.ok) {
        const kd = JSON.parse(kraken.text)?.result || {};
        const btc = kd.XXBTZUSD || kd.XBTUSD;
        const eth = kd.XETHZUSD || kd.ETHUSD;
        if (btc?.c?.[0]) {
          const price = Number(btc.c[0]);
          const open = Number(btc.o);
          const change = open > 0 ? ((price - open) / open) * 100 : null;
          if (Number.isFinite(price)) {
            items.push({ id: 'BTC', symbol: 'BTC/USD', label: 'Bitcoin', price, change, unit: '$', decimals: 0, provider: 'Kraken' });
            hasCrypto = true;
          }
        }
        if (eth?.c?.[0]) {
          const price = Number(eth.c[0]);
          const open = Number(eth.o);
          const change = open > 0 ? ((price - open) / open) * 100 : null;
          if (Number.isFinite(price)) {
            items.push({ id: 'ETH', symbol: 'ETH/USD', label: 'Ethereum', price, change, unit: '$', decimals: 0, provider: 'Kraken' });
            hasCrypto = true;
          }
        }
        if (hasCrypto) sources.push('Kraken');
      }
    } catch {
      // ignore gracefully
    }
  }

  const payload = { items, sources, providerDate, updatedAt: new Date().toISOString(), isStale: false };
  if (items.length > 0) writeCache(ctx, key, payload, MARKETS_TTL_SEC);
  return payload;
}

const REMOVE_SELECTORS = [
  'script', 'style', 'noscript', 'iframe', 'svg', 'form', 'button', 'input',
  'nav', 'header', 'footer', 'aside', 'figure figcaption', '.advertisement',
  '.ads', '.ad-container', '.related', '.related-news', '.related-articles',
  '.share', '.social-share', '.comments', '.comment-section', '.newsletter',
  '.breadcrumb', '.tags', '.cookie', '.modal', '[aria-hidden="true"]',
  '[role="navigation"]', '[role="banner"]', '[role="complementary"]',
].join(',');

const CONTENT_CANDIDATES = [
  '[itemprop="articleBody"]', 'article .article-body', 'article .article-content',
  '.news-detail-text', '.news-content', '.haber-metni', '.haber-icerik',
  '.story-body', '.entry-content', '.post-content', '.article-text',
  '.content-text', '.detail-content', 'main article', 'article', 'main',
];

const NOISE_LINE_RE =
  /^(paylaş|abone ol|bizi takip|haberlerimizi\s+google|google['’]?da\s+takip|yorum yap|ilgili haberler|son dakika haberleri|reklam|etiketler|çerez politikası|google news|whatsapp|facebook|twitter|telegram|haberleri\s+takip\s+et)/i;

function extractArticleFromHtml(html, baseUrl) {
  const $ = cheerio.load(html);
  const title = (
    $('meta[property="og:title"]').attr('content') ||
    $('h1').first().text() ||
    $('title').text() || ''
  ).replace(/\s+/g, ' ').trim();
  const description = (
    $('meta[property="og:description"]').attr('content') ||
    $('meta[name="description"]').attr('content') || ''
  ).replace(/\s+/g, ' ').trim();

  const rawImg = $('meta[property="og:image"], meta[name="twitter:image"]').first().attr('content') || '';
  let image = '';
  if (rawImg) {
    try { image = sanitizeHttpUrl(new URL(rawImg, baseUrl).toString()); } catch { image = ''; }
  }

  const author = (
    $('meta[name="author"]').attr('content') ||
    $('[rel="author"]').first().text() ||
    $('[itemprop="author"]').first().text() || ''
  ).replace(/\s+/g, ' ').trim().slice(0, 80);

  const publishedTime =
    $('meta[property="article:published_time"]').attr('content') ||
    $('time[datetime]').first().attr('datetime') || '';

  $(REMOVE_SELECTORS).remove();

  let bestContainer = null;
  let bestScore = 0;
  for (const selector of CONTENT_CANDIDATES) {
    $(selector).each((_, el) => {
      const $el = $(el);
      let textLen = 0;
      let pCount = 0;
      $el.find('p').each((__, p) => {
        const t = $(p).text().replace(/\s+/g, ' ').trim();
        if (t.length >= 40) { textLen += t.length; pCount += 1; }
      });
      const score = textLen + pCount * 60;
      if (score > bestScore) { bestScore = score; bestContainer = $el; }
    });
    if (bestScore >= 500) break;
  }

  const root = bestContainer || $('body');
  const blocks = [];
  const seen = new Set();

  root.find('h2, h3, p, blockquote').each((_, el) => {
    const tag = el.tagName?.toLowerCase();
    const text = $(el).text().replace(/\s+/g, ' ').trim();
    if (!text) return;
    if ((tag === 'h2' || tag === 'h3') && (text.length < 4 || text.length > 180)) return;
    if (tag === 'p' && text.length < 32) return;
    if (tag === 'blockquote' && text.length < 25) return;
    if (NOISE_LINE_RE.test(text)) return;
    if (/©|\btüm hakları saklıdır\b|\bizinsiz kullanılamaz\b|\bkaynak gösterilerek\b/i.test(text)) return;
    const key = text.slice(0, 120).toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    blocks.push({ type: tag, text });
  });

  const finalBlocks = blocks.slice(0, 90);
  const wordCount = finalBlocks.reduce((acc, b) => acc + b.text.split(/\s+/).length, 0);
  return {
    title,
    description,
    image,
    author,
    publishedTime,
    blocks: finalBlocks,
    wordCount,
    readingMinutes: Math.max(1, Math.round(wordCount / 210)),
    sourceUrl: baseUrl,
    extractedOk: finalBlocks.length >= 2 && wordCount >= 40,
  };
}

async function handleArticle(url, ctx) {
  const rawUrl = url.searchParams.get('url');
  if (!rawUrl) return jsonResponse({ error: 'Eksik URL parametresi.' }, { status: 400 });

  const key = `article-v1-${encodeURIComponent(rawUrl).slice(0, 180)}`;
  const cached = await readCache(key);
  if (cached) return jsonResponse(cached, { cacheSeconds: ARTICLE_TTL_SEC });

  try {
    const res = await safeEdgeFetch(rawUrl, {
      timeoutMs: 9000,
      maxBytes: 2.5 * 1024 * 1024,
      headers: {
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
        'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.6',
      },
    });
    if (!res.ok) throw new Error(`Kaynak sayfa yanıt vermedi (HTTP ${res.status}).`);
    if (!/(text\/html|application\/xhtml\+xml)/i.test(res.contentType)) {
      throw new Error('Bu bağlantı okunabilir bir haber sayfası değil.');
    }
    const data = extractArticleFromHtml(res.text, res.url);
    writeCache(ctx, key, data, ARTICLE_TTL_SEC);
    return jsonResponse(data, { cacheSeconds: ARTICLE_TTL_SEC });
  } catch (err) {
    return jsonResponse(
      { error: err.message || 'Tam metin yüklenemedi.', extractedOk: false, blocks: [] },
      { status: 400 }
    );
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;

    // Enforce HTTPS cleanly for custom domain so mobile Chrome never loads insecure HTTP
    if (url.protocol === 'http:' && url.hostname === 'haber.yildizhanpos.com') {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }

    if (!pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    try {
      if (pathname === '/api/meta' && request.method === 'GET') {
        return jsonResponse({
          runtime: 'cloudflare',
          batches: BATCH_NAMES,
          categories: CATEGORIES,
          groups: SOURCE_GROUPS,
          sources: UNIQUE_SOURCES,
          totalFeeds: BUILTIN_FEEDS.length,
        }, { cacheSeconds: 300 });
      }

      if (pathname === '/api/batch' && request.method === 'GET') {
        const name = url.searchParams.get('name') || 'flash';
        if (!BATCH_GROUPS[name]) {
          return jsonResponse({ error: 'Geçersiz batch parametresi.' }, { status: 400 });
        }
        const force = url.searchParams.get('force') === 'true';
        const data = await loadBatch(name, ctx, env, { force });
        return jsonResponse(data, { cacheSeconds: force ? 0 : CACHE_TTL_SEC });
      }

      if (pathname === '/api/snapshot' && request.method === 'GET') {
        // Single fast KV read returning all pre-warmed cron batches + extras
        const [b0, b1, b2, extras] = await Promise.all([
          readKvJson(env, 'batch-v1-flash'),
          readKvJson(env, 'batch-v1-world-biz'),
          readKvJson(env, 'batch-v1-tech-life'),
          readKvJson(env, 'extras-v1'),
        ]);
        const batches = [b0, b1, b2].filter(Boolean);
        return jsonResponse(
          {
            warm: batches.length === 3,
            batches,
            markets: extras?.markets || null,
            earthquakes: extras?.earthquakes || null,
          },
          { cacheSeconds: 45 }
        );
      }

      if (pathname === '/api/news' && request.method === 'GET') {
        // Standalone API endpoint: fetches flash batch fresh + merges any warm cached batches
        // (stays well below the 50-subrequest limit on Cloudflare Workers Free Plan)
        const flashData = await loadBatch('flash', ctx, env);
        const [wbCached, tlCached] = await Promise.all([
          readCache('batch-v1-world-biz'),
          readCache('batch-v1-tech-life'),
        ]);
        const rawItems = [
          ...flashData.items,
          ...(wbCached?.items || []),
          ...(tlCached?.items || []),
        ];
        const health = [
          ...flashData.health,
          ...(wbCached?.health || []),
          ...(tlCached?.health || []),
        ];
        const processed = processRawItems(rawItems);
        const limit = Math.max(1, Math.min(200, Number(url.searchParams.get('limit')) || 60));
        return jsonResponse({
          items: processed.clustered.slice(0, limit),
          total: processed.clustered.length,
          hasMore: processed.clustered.length > limit,
          counts: buildCounts(processed.clustered),
          clusters: processed.clustered.filter((a) => a.clusterSize >= 2).slice(0, 8),
          wire: processed.flat.slice(0, 25),
          lastUpdated: flashData.fetchedAt,
          isRefreshing: false,
          activeFeeds: health.filter((h) => h.status !== 'error').length,
          totalFeeds: health.length,
        }, { cacheSeconds: 30 });
      }

      if (pathname === '/api/health' && request.method === 'GET') {
        const cachedBatches = await Promise.all(
          BATCH_NAMES.map((name) => readCache(`batch-v1-${name}`))
        );
        let feeds = cachedBatches.flatMap((b) => b?.health || []);
        if (feeds.length === 0) {
          const flashData = await loadBatch('flash', ctx, env);
          feeds = flashData.health;
        }
        const ok = feeds.filter((h) => h.status === 'ok').length;
        const slow = feeds.filter((h) => h.status === 'slow').length;
        const error = feeds.filter((h) => h.status === 'error').length;
        return jsonResponse({
          summary: { total: feeds.length, ok, slow, error },
          lastUpdated: new Date().toISOString(),
          feeds,
        });
      }

      if (pathname === '/api/markets' && request.method === 'GET') {
        const force = url.searchParams.get('force') === 'true';
        const data = await loadMarkets(ctx, { force });
        return jsonResponse(data, { cacheSeconds: force ? 0 : MARKETS_TTL_SEC });
      }

      if (pathname === '/api/weather' && request.method === 'GET') {
        const city = (url.searchParams.get('city') || 'istanbul').toLowerCase();
        const key = `weather-v1-${city}`;
        const cached = await readCache(key);
        if (cached) return jsonResponse(cached, { cacheSeconds: 600 });
        try {
          const data = await fetchCityWeather(city);
          writeCache(ctx, key, data, 900);
          return jsonResponse(data, { cacheSeconds: 600 });
        } catch (err) {
          return jsonResponse({ error: err.message || 'Hava durumu alınamadı.' }, { status: 502 });
        }
      }

      if (pathname === '/api/earthquakes' && request.method === 'GET') {
        const key = 'earthquakes-v1';
        const cached = await readCache(key);
        if (cached) return jsonResponse(cached, { cacheSeconds: 120 });
        const data = await fetchTurkeyEarthquakes();
        if (data.items.length > 0) writeCache(ctx, key, data, 120);
        return jsonResponse(data, { cacheSeconds: 120 });
      }

      if (pathname === '/api/market-history' && request.method === 'GET') {
        const id = (url.searchParams.get('id') || 'USD').toUpperCase();
        const days = Math.max(7, Math.min(90, Number(url.searchParams.get('days')) || 30));
        const key = `mhist-v1-${id}-${days}`;
        const cached = await readCache(key);
        if (cached) return jsonResponse(cached, { cacheSeconds: 3600 });
        try {
          const data = await fetchMarketHistory(id, days);
          if (data.points.length > 0) writeCache(ctx, key, data, 21600);
          return jsonResponse(data, { cacheSeconds: 3600 });
        } catch (err) {
          return jsonResponse({ error: err.message, points: [] }, { status: 502 });
        }
      }

      if (pathname === '/api/sports' && request.method === 'GET') {
        const key = 'sports-v1';
        const cached = await readCache(key);
        if (cached) return jsonResponse(cached, { cacheSeconds: 300 });
        const data = await fetchSuperLig();
        if (data.standings.length > 0 || data.matches.length > 0) {
          writeCache(ctx, key, data, 300);
        }
        return jsonResponse(data, { cacheSeconds: 300 });
      }

      if (pathname === '/api/morning' && request.method === 'GET') {
        const city = (url.searchParams.get('city') || 'istanbul').toLowerCase();
        const key = `morning-v1-${city}`;
        const cached = await readCache(key);
        if (cached) return jsonResponse(cached, { cacheSeconds: 1800 });
        const data = await fetchMorningInfo(city);
        writeCache(ctx, key, data, 1800);
        return jsonResponse(data, { cacheSeconds: 1800 });
      }

      if (pathname === '/api/version' && request.method === 'GET') {
        return jsonResponse(
          {
            androidVersion: '1.0.3',
            versionCode: 4,
            apkUrl: 'https://github.com/h716043/nabiz-haber/releases/latest/download/NABIZ-Haber.apk',
            releaseUrl: 'https://github.com/h716043/nabiz-haber/releases/latest',
            notes: 'Araçlar menüsü sadeleştirmesi, gizlenen kelimeler, tam yedekleme, 59 kaynak ve release imzalı APK.',
          },
          { cacheSeconds: 300 }
        );
      }

      if (pathname === '/api/summarize' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const title = String(body.title || '').slice(0, 300);
        const text = String(body.text || '').slice(0, 4000);
        if (!title && !text) {
          return jsonResponse({ error: 'Özetlenecek metin bulunamadı.' }, { status: 400 });
        }
        const sumKey = `aisum-v2-${encodeURIComponent(title).slice(0, 110)}`;
        const cached = await readCache(sumKey);
        if (cached) return jsonResponse(cached, { cacheSeconds: 86400 });

        if (env?.AI) {
          const models = [
            '@cf/meta/llama-3.1-8b-instruct',
            '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
            '@cf/meta/llama-3.2-3b-instruct',
          ];
          for (const model of models) {
            try {
              const aiRes = await env.AI.run(model, {
                messages: [
                  {
                    role: 'system',
                    content:
                      'Sen tarafsız Türkçe haber editörüsün. Sadece 3 kısa madde ve 1 cümle "Neden önemli?" yaz. Format: {"bullets":["madde 1","madde 2","madde 3"],"whyItMatters":"...","tone":"Bilgilendirici"}. Uydurma bilgi ekleme.',
                  },
                  {
                    role: 'user',
                    content: `Başlık: ${title}\n\nMetin: ${text}`,
                  },
                ],
                max_tokens: 380,
              });
              let parsed = null;
              const rawVal = aiRes?.response ?? aiRes?.result?.response ?? '';
              if (rawVal && typeof rawVal === 'object' && Array.isArray(rawVal.bullets)) {
                parsed = rawVal;
              } else {
                const rawStr = String(rawVal || '').replace(/```json|```/gi, '').trim();
                const jsonMatch = rawStr.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                  try {
                    parsed = JSON.parse(jsonMatch[0]);
                  } catch {
                    parsed = null;
                  }
                }
                if (!parsed && rawStr.length > 20) {
                  const lines = rawStr
                    .split('\n')
                    .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
                    .filter((l) => l.length >= 18);
                  if (lines.length >= 2) {
                    parsed = {
                      bullets: lines.slice(0, 3),
                      whyItMatters: lines[3] || '',
                      tone: 'Bilgilendirici',
                    };
                  }
                }
              }
              if (parsed && Array.isArray(parsed.bullets) && parsed.bullets.length > 0) {
                const payload = {
                  bullets: parsed.bullets.slice(0, 3).map((b) => String(b).trim()).filter(Boolean),
                  whyItMatters: String(parsed.whyItMatters || '').trim(),
                  tone: String(parsed.tone || 'Bilgilendirici').trim(),
                  provider: 'Cloudflare Workers AI',
                  model,
                };
                writeCache(ctx, sumKey, payload, 86400);
                return jsonResponse(payload, { cacheSeconds: 86400 });
              }
            } catch (err) {
              logEvent('error', 'ai_summarize_err', { model, message: err?.message });
            }
          }
        }
        const fallback = extractiveSummary(title, text);
        return jsonResponse(fallback);
      }

      if (pathname === '/api/push/public-key' && request.method === 'GET') {
        return jsonResponse({ publicKey: env?.VAPID_PUBLIC_KEY || '' });
      }

      if (pathname === '/api/push/subscribe' && request.method === 'POST') {
        const sub = await request.json().catch(() => null);
        if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
          return jsonResponse({ error: 'Geçersiz bildirim aboneliği.' }, { status: 400 });
        }
        if (!env?.NABIZ_CACHE) {
          return jsonResponse({ error: 'Push deposu hazır değil.' }, { status: 503 });
        }
        const existing = (await readKvJson(env, 'push-subs-v1')) || [];
        const filtered = existing.filter((s) => s.endpoint !== sub.endpoint);
        filtered.unshift({ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } });
        await writeKvJson(env, 'push-subs-v1', filtered.slice(0, 200), 30 * 86400);
        return jsonResponse({ ok: true, count: Math.min(200, filtered.length) });
      }

      if (pathname === '/api/push/subscribe' && request.method === 'DELETE') {
        const body = await request.json().catch(() => ({}));
        if (env?.NABIZ_CACHE && body?.endpoint) {
          const existing = (await readKvJson(env, 'push-subs-v1')) || [];
          const next = existing.filter((s) => s.endpoint !== body.endpoint);
          await writeKvJson(env, 'push-subs-v1', next, 30 * 86400);
        }
        return jsonResponse({ ok: true });
      }

      if (pathname === '/api/refresh' && request.method === 'POST') {
        await Promise.all([
          ...BATCH_NAMES.map((name) => caches.default.delete(cacheKeyUrl(`batch-v1-${name}`)).catch(() => {})),
          caches.default.delete(cacheKeyUrl('markets-v1')).catch(() => {}),
        ]);
        return jsonResponse({ ok: true, cleared: true, lastUpdated: new Date().toISOString(), newCount: 0 });
      }

      if (pathname === '/api/article' && request.method === 'GET') {
        return handleArticle(url, ctx);
      }

      if (pathname === '/api/feeds/validate' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        if (!body.url || typeof body.url !== 'string') {
          return jsonResponse({ error: 'Lütfen geçerli bir RSS/Atom adresi girin.' }, { status: 400 });
        }
        const fetched = await safeEdgeFetch(body.url.trim(), {
          timeoutMs: 7000,
          maxBytes: 2 * 1024 * 1024,
          headers: { Accept: 'application/rss+xml, application/xml, text/xml, */*;q=0.8' },
        });
        if (!fetched.ok) {
          return jsonResponse({ error: `Kaynak HTTP ${fetched.status} yanıtı döndürdü.` }, { status: 400 });
        }
        const parsed = parseFeedXml(fetched.text, { source: body.name || 'Özel Kaynak' });
        if (parsed.items.length === 0) {
          return jsonResponse({ error: 'Bu adreste geçerli RSS veya Atom haberi bulunamadı.' }, { status: 400 });
        }
        return jsonResponse({
          ok: true,
          url: fetched.url,
          title: parsed.title || body.name || 'Özel Kaynak',
          itemCount: parsed.items.length,
          sample: parsed.items.slice(0, 3).map((i) => ({ title: i.title, publishedIso: i.publishedIso })),
        });
      }

      if (pathname === '/api/custom-feeds' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const feeds = Array.isArray(body.feeds) ? body.feeds.slice(0, 10) : [];
        const results = await Promise.all(
          feeds
            .filter((f) => f && typeof f.url === 'string')
            .map((f) =>
              fetchOneFeed({
                id: `custom-${String(f.name || f.url).slice(0, 20)}`,
                source: String(f.name || 'Özel Kaynak').slice(0, 40),
                short: String(f.short || f.name || 'RSS').slice(0, 3).toUpperCase(),
                url: f.url,
                category: f.category || 'gundem',
                group: 'ozel',
                color: '#0F766E',
                isFlashFeed: Boolean(f.isFlashFeed),
              })
            )
        );
        const items = results.flatMap((r) => r.items);
        const health = results.map((r) => r.health);
        const processed = processRawItems(items);
        return jsonResponse({ items: processed.clustered, health });
      }

      if (pathname === '/api/stream') {
        return jsonResponse({ mode: 'poll' });
      }

      return jsonResponse({ error: 'Endpoint bulunamadı.' }, { status: 404 });
    } catch (err) {
      logEvent('error', 'worker_api_error', { path: pathname, message: err?.message });
      return jsonResponse({ error: 'İstek işlenirken hata oluştu.', detail: err?.message }, { status: 500 });
    }
  },

  // Rotating 5-minute cron trigger: keeps all 54 feeds + markets + earthquakes warm in KV
  // Stays safely under Cloudflare Free Plan limits (<= 22 subrequests/run, ~384 KV writes/day)
  async scheduled(event, env, ctx) {
    const slot = Math.floor((event.scheduledTime || Date.now()) / 300_000) % 3;
    const batchName = BATCH_NAMES[slot];
    const work = (async () => {
      try {
        const data = await loadBatch(batchName, ctx, env, { force: true });
        if (data.items.length > 0) {
          await writeKvJson(env, `batch-v1-${batchName}`, data, 3600);
        }
        if (slot === 0) {
          const [markets, earthquakes] = await Promise.all([
            loadMarkets(ctx, { force: true }).catch(() => null),
            fetchTurkeyEarthquakes().catch(() => null),
          ]);
          await writeKvJson(
            env,
            'extras-v1',
            { markets, earthquakes, updatedAt: new Date().toISOString() },
            3600
          );
          // Send real Web Push alert for new M4.5+ earthquakes in Turkey
          const bigQuake = earthquakes?.items?.find(
            (q) => q.magnitude >= 4.5 && Date.now() - q.time < 30 * 60_000
          );
          if (bigQuake) {
            const lastId = await env.NABIZ_CACHE.get('last-pushed-quake');
            if (lastId !== bigQuake.id) {
              await env.NABIZ_CACHE.put('last-pushed-quake', bigQuake.id, { expirationTtl: 86400 });
              await sendWebPushBroadcast(env, {
                title: `DEPREM M${bigQuake.magnitude.toFixed(1)} — ${bigQuake.location}`,
                body: `Derinlik: ${bigQuake.depth.toFixed(1)} km · Kaynak: ${bigQuake.source}`,
                url: '/',
                tag: bigQuake.id,
              });
            }
          }
        }
        logEvent('info', 'cron_refresh_ok', {
          batch: batchName,
          items: data.items.length,
          healthy: data.health.filter((h) => h.status !== 'error').length,
        });
      } catch (err) {
        logEvent('error', 'cron_refresh_err', { batch: batchName, message: err?.message });
      }
    })();
    ctx.waitUntil(work);
  },
};
