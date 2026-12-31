import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BUILTIN_FEEDS, CATEGORIES, INTL_FEEDS, SOURCE_GROUPS, UNIQUE_SOURCES } from './feeds.js';
import { aggregator } from './aggregator.js';
import { getMarkets } from './markets.js';
import { fetchReadableArticle } from './reader.js';
import { parseFeedXml } from './rssParser.js';
import { safeFetch } from './security.js';
import { fetchCityWeather } from '../shared/weather.js';
import { fetchTurkeyEarthquakes } from '../shared/earthquakes.js';
import { fetchMarketHistory } from '../shared/marketHistory.js';
import { fetchSuperLig } from '../shared/sports.js';
import { fetchMorningInfo } from '../shared/morning.js';
import { analyzeNoise } from '../shared/noiseFilter.js';
import { extractLiveAlerts } from '../shared/alerts.js';
import { fetchResmiGazete } from '../shared/official.js';
import { fetchFactChecks } from '../shared/factCheck.js';
import { fetchNewsPodcasts, fetchNewsVideos } from '../shared/media.js';
import { extractTrendingTopics, processRawItems } from '../shared/newsCore.js';
import { APK_URL, APP_VERSION, APP_VERSION_CODE, RELEASE_URL } from '../shared/version.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT) || 3456;

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

// Basic security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

app.get('/api/meta', (req, res) => {
  res.json({
    categories: CATEGORIES,
    groups: SOURCE_GROUPS,
    sources: UNIQUE_SOURCES,
    totalFeeds: BUILTIN_FEEDS.length,
  });
});

app.get('/api/news', async (req, res) => {
  try {
    await aggregator.ensureLoaded();
    const {
      category = 'tumu',
      q = '',
      sources = '',
      window: windowKey = 'all',
      sort = 'newest',
      cluster = 'true',
      flashOnly = 'false',
      limit = '60',
      offset = '0',
    } = req.query;

    const sourceList =
      typeof sources === 'string' && sources.trim()
        ? sources.split(',').map((s) => s.trim()).filter(Boolean)
        : null;

    const safeLimit = Math.max(1, Math.min(200, Number(limit) || 60));
    const safeOffset = Math.max(0, Number(offset) || 0);

    const payload = aggregator.query({
      category: String(category),
      q: String(q).slice(0, 120),
      sources: sourceList,
      windowKey: String(windowKey),
      sort: String(sort),
      cluster: cluster !== 'false',
      flashOnly: flashOnly === 'true',
      limit: safeLimit,
      offset: safeOffset,
    });

    res.json({
      ...payload,
      clusters: safeOffset === 0 ? aggregator.getTopClusters(8) : [],
      wire: safeOffset === 0 ? aggregator.getWire(25) : [],
    });
  } catch (err) {
    res.status(500).json({ error: 'Haber akışı alınırken hata oluştu.', detail: err.message });
  }
});

app.post('/api/custom-feeds', async (req, res) => {
  try {
    const { feeds } = req.body || {};
    const result = await aggregator.fetchCustomFeeds(feeds);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Özel kaynaklar alınamadı.' });
  }
});

app.post('/api/feeds/validate', async (req, res) => {
  try {
    const { url, name } = req.body || {};
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'Lütfen geçerli bir RSS/Atom adresi girin.' });
    }
    const fetched = await safeFetch(url.trim(), {
      timeoutMs: 7000,
      maxBytes: 2 * 1024 * 1024,
      headers: {
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5',
      },
    });
    if (!fetched.ok) {
      return res.status(400).json({ error: `Kaynak HTTP ${fetched.status} yanıtı döndürdü.` });
    }
    const parsed = parseFeedXml(fetched.text, { source: name || 'Özel Kaynak' });
    if (parsed.items.length === 0) {
      return res.status(400).json({ error: 'Bu adreste geçerli RSS veya Atom haberi bulunamadı.' });
    }
    res.json({
      ok: true,
      url: fetched.url,
      title: parsed.title || name || 'Özel Kaynak',
      itemCount: parsed.items.length,
      sample: parsed.items.slice(0, 3).map((i) => ({ title: i.title, publishedIso: i.publishedIso })),
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'RSS adresi doğrulanamadı.' });
  }
});

app.get('/api/health', async (req, res) => {
  await aggregator.ensureLoaded();
  res.json(aggregator.getHealth());
});

app.get('/api/markets', async (req, res) => {
  try {
    const force = req.query.force === 'true';
    const data = await getMarkets({ force });
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: 'Piyasa verileri alınamadı.', items: [] });
  }
});

const weatherCache = new Map();
app.get('/api/weather', async (req, res) => {
  const city = String(req.query.city || 'istanbul').toLowerCase();
  const cached = weatherCache.get(city);
  if (cached && Date.now() - cached.ts < 15 * 60_000) {
    return res.json(cached.data);
  }
  try {
    const data = await fetchCityWeather(city);
    weatherCache.set(city, { ts: Date.now(), data });
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err.message || 'Hava durumu alınamadı.' });
  }
});

let quakeCache = null;
let quakeTs = 0;
app.get('/api/earthquakes', async (req, res) => {
  if (quakeCache && Date.now() - quakeTs < 120_000) {
    return res.json(quakeCache);
  }
  const data = await fetchTurkeyEarthquakes();
  if (data.items.length > 0) {
    quakeCache = data;
    quakeTs = Date.now();
  }
  res.json(data);
});

const historyCache = new Map();
app.get('/api/market-history', async (req, res) => {
  const id = String(req.query.id || 'USD').toUpperCase();
  const days = Number(req.query.days) || 30;
  const key = `${id}-${days}`;
  const cached = historyCache.get(key);
  if (cached && Date.now() - cached.ts < 6 * 3600_000) {
    return res.json(cached.data);
  }
  try {
    const data = await fetchMarketHistory(id, days);
    historyCache.set(key, { ts: Date.now(), data });
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err.message, points: [] });
  }
});

let sportsCache = new Map();
app.get('/api/sports', async (req, res) => {
  const league = String(req.query.league || 'superlig').toLowerCase() === 'ucl' ? 'ucl' : 'superlig';
  const cached = sportsCache.get(league);
  if (cached && Date.now() - cached.ts < 300_000) return res.json(cached.data);
  const data = await fetchSuperLig({ footballDataKey: process.env.FOOTBALL_DATA_KEY || '', league });
  if (data.standings.length > 0 || data.matches.length > 0) {
    sportsCache.set(league, { ts: Date.now(), data });
  }
  res.json(data);
});

let officialCache = null;
let officialTs = 0;
app.get('/api/official', async (req, res) => {
  if (officialCache && Date.now() - officialTs < 3600_000) return res.json(officialCache);
  const data = await fetchResmiGazete();
  if (data.items.length > 0) {
    officialCache = data;
    officialTs = Date.now();
  }
  res.json(data);
});

let videosCache = null;
let videosTs = 0;
app.get('/api/videos', async (req, res) => {
  if (videosCache && Date.now() - videosTs < 900_000) return res.json(videosCache);
  const data = await fetchNewsVideos();
  if (data.items.length > 0) { videosCache = data; videosTs = Date.now(); }
  res.json(data);
});

let podcastsCache = null;
let podcastsTs = 0;
app.get('/api/podcasts', async (req, res) => {
  if (podcastsCache && Date.now() - podcastsTs < 1800_000) return res.json(podcastsCache);
  const data = await fetchNewsPodcasts();
  if (data.items.length > 0) { podcastsCache = data; podcastsTs = Date.now(); }
  res.json(data);
});

let factCache = null;
let factTs = 0;
app.get('/api/factcheck', async (req, res) => {
  if (factCache && Date.now() - factTs < 1800_000) return res.json(factCache);
  const data = await fetchFactChecks();
  if (data.items.length > 0) {
    factCache = data;
    factTs = Date.now();
  }
  res.json(data);
});

app.post('/api/ai-declickbait', (req, res) => {
  const title = String(req.body?.title || '').slice(0, 200);
  const text = String(req.body?.text || '').slice(0, 600);
  res.json({
    plainHeadline: text.split(/(?<=[.!?])\s+/)[0]?.slice(0, 180) || title,
    provider: 'Yerel Özet',
  });
});

app.post('/api/webhook-test', async (req, res) => {
  const discordUrl = String(req.body?.discordUrl || '').trim();
  const tgToken = String(req.body?.telegramToken || '').trim();
  const tgChatId = String(req.body?.telegramChatId || '').trim();
  let sent = 0;
  if (/^https:\/\/(?:ptb\.|canary\.)?discord\.com\/api\/webhooks\/\d{5,30}\/[A-Za-z0-9_-]{20,150}$/.test(discordUrl)) {
    const r = await fetch(discordUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: '**NABIZ Test Bildirimi**\nDiscord bağlantısı aktif.' }),
    }).catch(() => null);
    if (r?.ok) sent += 1;
  }
  if (/^\d{5,15}:[A-Za-z0-9_-]{20,80}$/.test(tgToken) && /^-?\d{4,20}$/.test(tgChatId)) {
    const r = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: tgChatId, text: 'NABIZ Test Bildirimi\nTelegram bağlantısı aktif.' }),
    }).catch(() => null);
    if (r?.ok) sent += 1;
  }
  if (!sent) return res.status(400).json({ error: 'Geçerli webhook veya bot bilgisi girin.' });
  res.json({ ok: true, sent });
});

app.get('/api/alerts', async (req, res) => {
  await aggregator.ensureLoaded();
  res.json(extractLiveAlerts(aggregator.articles));
});

app.get('/api/intl', async (req, res) => {
  const results = await Promise.allSettled(
    INTL_FEEDS.map(async (f) => {
      const r = await safeFetch(f.url, { timeoutMs: 7000, maxBytes: 2 * 1024 * 1024 });
      return r.ok ? parseFeedXml(r.text, f).items : [];
    })
  );
  const raw = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  const processed = processRawItems(raw, Date.now(), 400);
  res.json({
    items: processed.clustered.slice(0, 100).map((a) => ({ ...a, lang: 'en' })),
    sources: INTL_FEEDS.map((f) => f.source),
    fetchedAt: new Date().toISOString(),
  });
});

app.get('/api/widget', async (req, res) => {
  await aggregator.ensureLoaded();
  const top = aggregator.articles[0] || null;
  const m = await getMarkets().catch(() => null);
  const usd = m?.items?.find((i) => i.id === 'USD');
  const gold = m?.items?.find((i) => i.id === 'GAU');
  res.json({
    headline: top?.title || 'NABIZ canlı haber akışı hazır',
    source: top?.source || 'NABIZ',
    link: top?.link || 'http://localhost:3456',
    usd: usd ? `${usd.price.toFixed(2)} ₺` : '—',
    gold: gold ? `${Math.round(gold.price).toLocaleString('tr-TR')} ₺` : '—',
    quake: '',
    updatedAt: new Date().toISOString(),
  });
});

app.get('/api/archive', async (req, res) => {
  await aggregator.ensureLoaded();
  const topics = extractTrendingTopics(aggregator.articles, 10);
  const snapshot = {
    ts: new Date().toISOString(),
    total: aggregator.articles.length,
    flashCount: aggregator.articles.filter((a) => a.isFlash).length,
    topTopics: topics,
    topHeadlines: aggregator.articles.slice(0, 6).map((a) => ({
      id: a.id, title: a.title, source: a.source, link: a.link, clusterSize: a.clusterSize || 1,
    })),
  };
  res.json({
    snapshots: [snapshot],
    trends: topics.slice(0, 8).map((t) => ({ term: t.term, total: t.count, points: [{ ts: snapshot.ts, count: t.count }] })),
  });
});

app.post('/api/ai-ask', (req, res) => {
  const text = String(req.body?.text || '').slice(0, 600);
  res.json({ answer: text.slice(0, 280) || 'Yerel modda özet gösteriliyor.', provider: 'Yerel Özet' });
});

app.post('/api/ai-compare', (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  res.json({
    analysis: `${items.length} farklı kaynak aynı olayı aktarıyor. Başlıkları yan yana inceleyerek vurgu farklarını görebilirsiniz.`,
    provider: 'Yerel Özet',
  });
});

app.post('/api/ai-brief', (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 6) : [];
  res.json({
    script: `Merhaba, NABIZ gündem özeti. ${items.map((i) => `${i.source} aktarıyor: ${i.title}.`).join(' ')}`,
    provider: 'Yerel Özet',
  });
});

app.put('/api/push/prefs', (req, res) => res.json({ ok: true }));

app.post('/api/sync', (req, res) => res.status(503).json({ error: 'QR eşitleme yalnızca canlı Cloudflare sunucusunda aktiftir.' }));
app.get('/api/sync', (req, res) => res.status(503).json({ error: 'QR eşitleme yalnızca canlı Cloudflare sunucusunda aktiftir.' }));

const morningCache = new Map();
app.get('/api/morning', async (req, res) => {
  const city = String(req.query.city || 'istanbul').toLowerCase();
  const cached = morningCache.get(city);
  if (cached && Date.now() - cached.ts < 30 * 60_000) return res.json(cached.data);
  const data = await fetchMorningInfo(city);
  morningCache.set(city, { ts: Date.now(), data });
  res.json(data);
});

app.post('/api/summarize', (req, res) => {
  const title = String(req.body?.title || '').slice(0, 300);
  const text = String(req.body?.text || '').slice(0, 4000);
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 30 && s.length <= 260);
  const bullets = sentences.slice(0, 3);
  if (!bullets.length && title) bullets.push(title);
  const noise = analyzeNoise({ title, summary: text });
  res.json({
    bullets,
    whyItMatters: sentences[3] || 'Gelişme birden fazla kaynak tarafından yakından izleniyor.',
    tone: noise.isNoise ? noise.label : 'Bilgilendirici',
    provider: 'Yerel Özet',
  });
});

app.get('/api/push/public-key', (req, res) => {
  res.json({ publicKey: '' });
});

app.get('/api/version', (req, res) => {
  res.json({
    androidVersion: APP_VERSION,
    versionCode: APP_VERSION_CODE,
    apkUrl: APK_URL,
    releaseUrl: RELEASE_URL,
  });
});

let lastManualRefresh = 0;
app.post('/api/refresh', async (req, res) => {
  const now = Date.now();
  if (now - lastManualRefresh < 8000) {
    return res.json({
      throttled: true,
      total: aggregator.articles.length,
      lastUpdated: aggregator.lastUpdated,
      newCount: 0,
    });
  }
  lastManualRefresh = now;
  try {
    const result = await aggregator.refresh({ force: true });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/article', async (req, res) => {
  const rawUrl = req.query.url;
  if (!rawUrl || typeof rawUrl !== 'string') {
    return res.status(400).json({ error: 'Eksik URL parametresi.' });
  }
  try {
    const data = await fetchReadableArticle(rawUrl);
    res.json(data);
  } catch (err) {
    res.status(400).json({
      error: err.message || 'Tam metin yüklenemedi.',
      extractedOk: false,
      blocks: [],
    });
  }
});

// Server-Sent Events stream for real-time refresh pulses
app.get('/api/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`data: ${JSON.stringify({ type: 'connected', lastUpdated: aggregator.lastUpdated })}\n\n`);

  const unsubscribe = aggregator.subscribe((evt) => {
    res.write(`data: ${JSON.stringify(evt)}\n\n`);
  });

  const keepAlive = setInterval(() => {
    res.write(': ping\n\n');
  }, 25_000);

  req.on('close', () => {
    clearInterval(keepAlive);
    unsubscribe();
  });
});

// Serve static production build when dist exists
if (fs.existsSync(DIST_DIR)) {
  app.use(
    express.static(DIST_DIR, {
      maxAge: '1h',
      setHeaders(res, filePath) {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    })
  );
  app.get('/{*splat}', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'Endpoint bulunamadı.' });
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`NABIZ sunucusu çalışıyor: http://localhost:${PORT}`);
  // Warm up news + markets immediately on start
  aggregator.startAutoRefresh();
  aggregator.refresh({ force: true }).then((s) => {
    console.log(`İlk tarama tamamlandı: ${s.total} haber kümesi (${s.durationMs}ms)`);
  }).catch((e) => {
    console.error('İlk tarama hatası:', e.message);
  });
  getMarkets().catch(() => {});
});
