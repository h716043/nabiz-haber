import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, CheckCheck, Download, Trash2 } from 'lucide-react';
import { Masthead } from './components/Masthead.jsx';
import { BreakingTicker } from './components/BreakingTicker.jsx';
import { NavAndFilters } from './components/NavAndFilters.jsx';
import { FrontPage } from './components/FrontPage.jsx';
import { CompactWireRow, EditorialCard } from './components/NewsCards.jsx';
import { ReaderDrawer } from './components/ReaderDrawer.jsx';
import { SourcesModal } from './components/SourcesModal.jsx';
import { KeywordsModal } from './components/KeywordsModal.jsx';
import { EmptyState, NewsSkeleton } from './components/EmptyAndError.jsx';
import { MobileBottomNav } from './components/MobileBottomNav.jsx';
import { RadioPlayer } from './components/RadioPlayer.jsx';
import { EarthquakeModal, EarthquakeStrip } from './components/EarthquakeStrip.jsx';
import { AlertsStrip } from './components/AlertsStrip.jsx';
import { MarketsModal } from './components/MarketsModal.jsx';
import { DailyBriefModal } from './components/DailyBriefModal.jsx';
import { LiveTvModal } from './components/LiveTvModal.jsx';
import { NewsWallModal } from './components/NewsWallModal.jsx';
import { AnalyticsModal } from './components/AnalyticsModal.jsx';
import { MorningModal } from './components/MorningModal.jsx';
import { LegalModal } from './components/LegalModal.jsx';
import { PortfolioModal } from './components/PortfolioModal.jsx';
import { DossiersModal } from './components/DossiersModal.jsx';
import { PrintEditionModal } from './components/PrintEditionModal.jsx';
import { HistoryModal } from './components/HistoryModal.jsx';
import { VideoModal } from './components/VideoModal.jsx';
import { PodcastModal } from './components/PodcastModal.jsx';
import { TurkeyMapModal } from './components/TurkeyMapModal.jsx';
import { SmartFoldersModal } from './components/SmartFoldersModal.jsx';
import { AccessibilityModal } from './components/AccessibilityModal.jsx';
import { SuperLigCard } from './components/SuperLigCard.jsx';
import { TR_CITIES } from './components/WeatherBadge.jsx';
import { useSpeechRadio } from './hooks/useSpeechRadio.js';
import { useLocalStorage } from './hooks/useLocalStorage.js';
import { extractTrendingTopics, processRawItems } from '../shared/newsCore.js';
import { analyzeNoise } from '../shared/noiseFilter.js';
import { findMatchingFactCheck } from '../shared/factCheck.js';
import { apiUrl, isNativeApp, openExternal, syncNativeBackState } from './utils/api.js';
import { APK_URL, APP_VERSION, APP_VERSION_CODE } from '../shared/version.js';
import {
  findMatchingKeywords,
  getCategoryLabel,
  normalizeTr,
} from './utils/format.js';

const PAGE_STEP = 36;

export default function App() {
  // Persistent user preferences
  const [theme, setTheme] = useLocalStorage('nabiz_theme', 'light');
  const [viewMode, setViewMode] = useLocalStorage('nabiz_view', 'manset');
  const [refreshInterval, setRefreshInterval] = useLocalStorage('nabiz_refresh_ms', 60000);
  const [bookmarks, setBookmarks] = useLocalStorage('nabiz_bookmarks', []);
  const [readList, setReadList] = useLocalStorage('nabiz_read_ids', []);
  const [disabledSources, setDisabledSources] = useLocalStorage('nabiz_disabled_sources', []);
  const [customFeeds, setCustomFeeds] = useLocalStorage('nabiz_custom_feeds', []);
  const [keywords, setKeywords] = useLocalStorage('nabiz_keywords', []);
  const [mutedKeywords, setMutedKeywords] = useLocalStorage('nabiz_muted_keywords', []);
  const [notificationsEnabled, setNotificationsEnabled] = useLocalStorage('nabiz_notif', false);
  const [weatherCity, setWeatherCity] = useLocalStorage('nabiz_weather_city', 'istanbul');
  const [soundEnabled, setSoundEnabled] = useLocalStorage('nabiz_sound', false);
  const [readerFont, setReaderFont] = useLocalStorage('nabiz_reader_font', 'serif');
  const [offlineArticles, setOfflineArticles] = useLocalStorage('nabiz_offline_articles', {});
  const [bookmarkTags, setBookmarkTags] = useLocalStorage('nabiz_bookmark_tags', {});
  const [categoryStats, setCategoryStats] = useLocalStorage('nabiz_cat_stats', {});
  const [hideNoise, setHideNoise] = useLocalStorage('nabiz_hide_noise', true);
  const [pushPrefs, setPushPrefs] = useLocalStorage('nabiz_push_prefs', {
    quakes: true,
    flash: false,
    morningBrief: false,
    priceAlerts: [],
    webhook: { discordUrl: '', telegramToken: '', telegramChatId: '' },
    quietStart: '23:00',
    quietEnd: '07:30',
  });
  const [holdings, setHoldings] = useLocalStorage('nabiz_holdings', []);
  const [readHistory, setReadHistory] = useLocalStorage('nabiz_read_history', []);
  const [articleNotes, setArticleNotes] = useLocalStorage('nabiz_notes', {});
  const [articleHighlights, setArticleHighlights] = useLocalStorage('nabiz_highlights', {});
  const [smartFolders, setSmartFolders] = useLocalStorage('nabiz_smart_folders', []);
  const [rgKeywords, setRgKeywords] = useLocalStorage('nabiz_rg_keywords', []);
  const [a11y, setA11y] = useLocalStorage('nabiz_a11y', {
    scale: 100,
    relaxed: false,
    highContrast: false,
    dyslexia: false,
    autoSunTheme: false,
  });
  const [savedFolder, setSavedFolder] = useState('tumu');
  const [sportsLeague, setSportsLeague] = useState('superlig');
  const [intlItems, setIntlItems] = useState([]);
  const [intlLoading, setIntlLoading] = useState(false);
  const [factChecks, setFactChecks] = useState([]);
  const [factLoading, setFactLoading] = useState(false);
  const [pullDist, setPullDist] = useState(0);

  // Navigation & filters
  const [activeCategory, setActiveCategory] = useState('tumu');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [timeWindow, setTimeWindow] = useState('all');
  const [sortMode, setSortMode] = useState('newest');
  const [selectedSources, setSelectedSources] = useState([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);

  // Server data (SWR: hydrate last snapshot instantly from localStorage for 0ms cold open)
  const initialSwr = useMemo(() => {
    try {
      const raw = localStorage.getItem('nabiz_swr_cache_v1');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed?.items) && parsed.items.length > 0 ? parsed : null;
    } catch {
      return null;
    }
  }, []);
  const [meta, setMeta] = useState({ runtime: null, batches: [], categories: [], groups: [], sources: [], totalFeeds: 0 });
  const [overviewItems, setOverviewItems] = useState(() => initialSwr?.items || []);
  const [edgeHealth, setEdgeHealth] = useState(null);
  const [feedItems, setFeedItems] = useState(() => initialSwr?.items || []);
  const [customItems, setCustomItems] = useState([]);
  const [wireItems, setWireItems] = useState(() => initialSwr?.wire || []);
  const [clusters, setClusters] = useState(() => initialSwr?.clusters || []);
  const [counts, setCounts] = useState(() => initialSwr?.counts || {});
  const [lastUpdated, setLastUpdated] = useState(() => initialSwr?.lastUpdated || null);
  const [activeFeeds, setActiveFeeds] = useState(() => initialSwr?.activeFeeds || 0);
  const [totalFeeds, setTotalFeeds] = useState(() => initialSwr?.totalFeeds || 0);
  const [markets, setMarkets] = useState(null);
  const [earthquakes, setEarthquakes] = useState(null);
  const [sports, setSports] = useState(null);
  const [loading, setLoading] = useState(() => !initialSwr);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingNewCount, setPendingNewCount] = useState(0);

  // UI overlays
  const [readerArticle, setReaderArticle] = useState(null);
  const [sourcesModalOpen, setSourcesModalOpen] = useState(false);
  const [keywordsModalOpen, setKeywordsModalOpen] = useState(false);
  const [marketsModalId, setMarketsModalId] = useState(null);
  const [quakeModalOpen, setQuakeModalOpen] = useState(false);
  const [briefModalOpen, setBriefModalOpen] = useState(false);
  const [liveTvModalOpen, setLiveTvModalOpen] = useState(false);
  const [wallModalOpen, setWallModalOpen] = useState(false);
  const [analyticsModalOpen, setAnalyticsModalOpen] = useState(false);
  const [morningModalOpen, setMorningModalOpen] = useState(false);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [portfolioModalOpen, setPortfolioModalOpen] = useState(false);
  const [dossiersModalOpen, setDossiersModalOpen] = useState(false);
  const [editionModalOpen, setEditionModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [videosModalOpen, setVideosModalOpen] = useState(false);
  const [podcastsModalOpen, setPodcastsModalOpen] = useState(false);
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [foldersModalOpen, setFoldersModalOpen] = useState(false);
  const [a11yModalOpen, setA11yModalOpen] = useState(false);
  const [apkUpdate, setApkUpdate] = useState(null);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [toast, setToast] = useState('');

  const radio = useSpeechRadio();

  const searchInputRef = useRef(null);
  const notifiedIdsRef = useRef(new Set());
  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2800);
  }, []);

  const playFlashChime = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.24);
    } catch {
      // ignore audio autoplay restrictions
    }
  }, [soundEnabled]);

  // Theme sync (light / dark / oled) + Accessibility prefs
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.fontSize = `${Math.max(85, Math.min(130, a11y.scale || 100))}%`;
    document.documentElement.toggleAttribute('data-relaxed', Boolean(a11y.relaxed));
    document.documentElement.toggleAttribute('data-contrast', Boolean(a11y.highContrast));
    document.documentElement.toggleAttribute('data-dyslexia', Boolean(a11y.dyslexia));
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        theme === 'oled' ? '#000000' : theme === 'dark' ? '#0d1015' : '#C81E1E'
      );
    }
  }, [theme, a11y]);

  // Automatic theme switching using Diyanet sunrise/sunset times when enabled
  useEffect(() => {
    if (!a11y.autoSunTheme) return;
    fetch(apiUrl(`/api/morning?city=${encodeURIComponent(weatherCity)}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const pt = d?.prayerTimes;
        if (!pt?.gunes || !pt?.aksam) return;
        const now = new Date();
        const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const isDay = hhmm >= pt.gunes && hhmm < pt.aksam;
        setTheme(isDay ? 'light' : 'dark');
      })
      .catch(() => {});
  }, [a11y.autoSunTheme, weatherCity, setTheme]);

  // Persist compact SWR cache for 0ms instant open next time
  useEffect(() => {
    if (overviewItems.length === 0) return;
    try {
      const compact = overviewItems.slice(0, 220).map((a) => ({
        ...a,
        summary: (a.summary || '').slice(0, 220),
        related: (a.related || []).slice(0, 4),
      }));
      localStorage.setItem(
        'nabiz_swr_cache_v1',
        JSON.stringify({
          items: compact,
          wire: wireItems.slice(0, 20),
          clusters: clusters.slice(0, 6),
          counts,
          lastUpdated,
          activeFeeds,
          totalFeeds,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [overviewItems, wireItems, clusters, counts, lastUpdated, activeFeeds, totalFeeds]);

  // Debounce search
  useEffect(() => {
    const id = setTimeout(() => setDebouncedQuery(searchQuery), 180);
    return () => clearTimeout(id);
  }, [searchQuery]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleCount(PAGE_STEP);
  }, [activeCategory, debouncedQuery, timeWindow, sortMode, selectedSources, unreadOnly]);

  const savedIds = useMemo(() => new Set(bookmarks.map((b) => b.id)), [bookmarks]);
  const readIds = useMemo(() => new Set(readList), [readList]);
  const disabledSet = useMemo(() => new Set(disabledSources), [disabledSources]);

  const allSourcesList = useMemo(() => {
    const customNames = customFeeds.map((f) => ({
      name: f.name,
      short: f.short || f.name.slice(0, 3).toUpperCase(),
      color: '#0f766e',
      group: 'ozel',
      feedCount: 1,
      categories: [f.category || 'gundem'],
    }));
    const seen = new Set();
    return [...meta.sources, ...customNames].filter((s) => {
      if (seen.has(s.name)) return false;
      seen.add(s.name);
      return true;
    });
  }, [meta.sources, customFeeds]);

  const runtimeRef = useRef('node');
  const batchesRef = useRef(['flash', 'world-biz', 'tech-life']);

  const fetchMeta = useCallback(async () => {
    try {
      const res = await fetch(apiUrl('/api/meta'));
      if (res.ok) {
        const data = await res.json();
        runtimeRef.current = data.runtime || 'node';
        if (Array.isArray(data.batches) && data.batches.length > 0) {
          batchesRef.current = data.batches;
        }
        setMeta(data);
        return data;
      }
    } catch {
      // silent
    }
    return null;
  }, []);

  const fetchMarkets = useCallback(async (force = false) => {
    try {
      const res = await fetch(apiUrl(`/api/markets${force ? '?force=true' : ''}`));
      if (res.ok) setMarkets(await res.json());
    } catch {
      // silent
    }
  }, []);

  const fetchEarthquakes = useCallback(async () => {
    try {
      const res = await fetch(apiUrl('/api/earthquakes'));
      if (res.ok) setEarthquakes(await res.json());
    } catch {
      // silent
    }
  }, []);

  const fetchSports = useCallback(async (league = 'superlig') => {
    try {
      const res = await fetch(apiUrl(`/api/sports?league=${encodeURIComponent(league)}`));
      if (res.ok) setSports(await res.json());
    } catch {
      // silent
    }
  }, []);

  const fetchIntl = useCallback(async () => {
    setIntlLoading(true);
    try {
      const res = await fetch(apiUrl('/api/intl'));
      if (res.ok) {
        const d = await res.json();
        setIntlItems(d.items || []);
      }
    } catch {
      // silent
    } finally {
      setIntlLoading(false);
    }
  }, []);

  const ensureFactChecks = useCallback(async () => {
    if (factChecks.length > 0 || factLoading) return;
    setFactLoading(true);
    try {
      const res = await fetch(apiUrl('/api/factcheck'));
      if (res.ok) {
        const d = await res.json();
        setFactChecks(d.items || []);
      }
    } catch {
      // silent
    } finally {
      setFactLoading(false);
    }
  }, [factChecks.length, factLoading]);

  const fetchCustom = useCallback(async (feedsToLoad) => {
    if (!feedsToLoad || feedsToLoad.length === 0) {
      setCustomItems([]);
      return;
    }
    try {
      const res = await fetch(apiUrl('/api/custom-feeds'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feeds: feedsToLoad }),
      });
      if (res.ok) {
        const data = await res.json();
        setCustomItems(data.items || []);
      }
    } catch {
      // silent
    }
  }, []);

  const applyBatchResults = useCallback((batches, fallbackFetchedAt = null) => {
    const rawItems = [];
    const healthList = [];
    let fetchedAt = fallbackFetchedAt;
    for (const b of batches) {
      rawItems.push(...(b.items || []));
      healthList.push(...(b.health || []));
      fetchedAt = b.fetchedAt || fetchedAt;
    }
    if (rawItems.length === 0) return [];
    const processed = processRawItems(rawItems);
    const ok = healthList.filter((h) => h.status === 'ok').length;
    const slow = healthList.filter((h) => h.status === 'slow').length;
    const error = healthList.filter((h) => h.status === 'error').length;
    setOverviewItems(processed.clustered);
    setFeedItems(processed.clustered);
    setWireItems(processed.flat.slice(0, 25));
    setClusters(processed.clustered.filter((a) => (a.clusterSize || 1) >= 2).slice(0, 8));
    setCounts(processed.counts);
    setLastUpdated(fetchedAt || new Date().toISOString());
    setActiveFeeds(ok + slow);
    setTotalFeeds(healthList.length);
    setEdgeHealth({
      summary: { total: healthList.length, ok, slow, error },
      lastUpdated: fetchedAt || new Date().toISOString(),
      feeds: healthList,
    });
    setErrorMsg('');
    return processed.clustered;
  }, []);

  const fetchOverview = useCallback(async ({ silent = false, force = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      if (runtimeRef.current === 'cloudflare') {
        // Fast single KV snapshot path on cold load when not forcing refresh
        if (!force) {
          try {
            const snapRes = await fetch(apiUrl('/api/snapshot'));
            if (snapRes.ok) {
              const snap = await snapRes.json();
              if (snap.warm && snap.batches?.length === 3) {
                if (snap.markets?.items?.length) setMarkets(snap.markets);
                if (snap.earthquakes?.items?.length) setEarthquakes(snap.earthquakes);
                const result = applyBatchResults(snap.batches);
                if (result.length > 0) return result;
              }
            }
          } catch {
            // fall through to live parallel batch fetch
          }
        }

        const batchNames = batchesRef.current;
        const responses = await Promise.allSettled(
          batchNames.map((name) =>
            fetch(apiUrl(`/api/batch?name=${encodeURIComponent(name)}${force ? '&force=true' : ''}`)).then((r) => {
              if (!r.ok) throw new Error(`HTTP ${r.status}`);
              return r.json();
            })
          )
        );
        const batches = responses
          .filter((r) => r.status === 'fulfilled')
          .map((r) => r.value);
        const result = applyBatchResults(batches);
        if (result.length === 0) throw new Error('Canlı haber batch verisi alınamadı');
        return result;
      }

      const res = await fetch(apiUrl('/api/news?category=tumu&limit=200'));
      if (!res.ok) throw new Error('API yanıt vermedi');
      const data = await res.json();
      setOverviewItems(data.items || []);
      setWireItems(data.wire || []);
      setClusters(data.clusters || []);
      setCounts(data.counts || {});
      setLastUpdated(data.lastUpdated);
      setActiveFeeds(data.activeFeeds || 0);
      setTotalFeeds(data.totalFeeds || 0);
      setErrorMsg('');
      return data.items || [];
    } catch (err) {
      if (!silent) setErrorMsg('Haber sunucusuna bağlanılamadı. Sunucunun çalıştığından emin olun.');
      return [];
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const fetchCategoryFeed = useCallback(async () => {
    if (activeCategory === 'kaydedilenler' || activeCategory === 'takiptekiler') {
      return;
    }
    if (runtimeRef.current === 'cloudflare') {
      // On Cloudflare Workers, all 54 feeds are already clustered in overviewItems!
      return;
    }
    const params = new URLSearchParams({
      category: activeCategory,
      limit: '180',
      sort: sortMode,
      window: timeWindow,
    });
    if (debouncedQuery.trim()) params.set('q', debouncedQuery.trim());
    try {
      const res = await fetch(apiUrl(`/api/news?${params.toString()}`));
      if (!res.ok) return;
      const data = await res.json();
      setFeedItems(data.items || []);
      if (data.counts) setCounts(data.counts);
      if (data.lastUpdated) setLastUpdated(data.lastUpdated);
      if (data.activeFeeds != null) setActiveFeeds(data.activeFeeds);
      if (data.totalFeeds != null) setTotalFeeds(data.totalFeeds);
    } catch {
      // fallback silently to overviewItems
    }
  }, [activeCategory, debouncedQuery, sortMode, timeWindow]);

  // Initial load: fetch meta first so we know whether running on Cloudflare Workers or Node
  useEffect(() => {
    let active = true;
    (async () => {
      await fetchMeta();
      if (!active) return;
      fetchOverview();
      fetchMarkets();
      fetchEarthquakes();
      fetchSports();
    })();
    return () => { active = false; };
  }, [fetchMeta, fetchOverview, fetchMarkets, fetchEarthquakes, fetchSports]);

  // Fetch custom RSS feeds whenever list changes
  useEffect(() => {
    fetchCustom(customFeeds);
  }, [customFeeds, fetchCustom]);

  // Fetch targeted category/search feed
  useEffect(() => {
    if (activeCategory === 'tumu' && !debouncedQuery.trim() && timeWindow === 'all' && sortMode === 'newest') {
      setFeedItems(overviewItems);
      return;
    }
    fetchCategoryFeed();
  }, [activeCategory, debouncedQuery, timeWindow, sortMode, fetchCategoryFeed, overviewItems]);

  // Notify on watched keyword flash matches
  const checkWatchNotifications = useCallback(
    (items) => {
      if (!notificationsEnabled || !keywords.length || typeof Notification === 'undefined') return;
      if (Notification.permission !== 'granted') return;
      const now = Date.now();
      for (const item of items) {
        if (notifiedIdsRef.current.has(item.id)) continue;
        if (now - item.publishedAt > 20 * 60_000) continue;
        const matches = findMatchingKeywords(item, keywords);
        if (matches.length > 0) {
          notifiedIdsRef.current.add(item.id);
          try {
            new Notification(`NABIZ · Takip: ${matches[0]}`, {
              body: `${item.source}: ${item.title}`,
              tag: item.id,
            });
          } catch {
            // ignore notification errors
          }
        }
      }
    },
    [notificationsEnabled, keywords]
  );

  // Lazy-load international English feeds only when user opens Dünya (EN)
  useEffect(() => {
    if (activeCategory === 'intl' && intlItems.length === 0 && !intlLoading) {
      fetchIntl();
    }
  }, [activeCategory, intlItems.length, intlLoading, fetchIntl]);

  // Refetch sports table when league switcher changes
  useEffect(() => {
    fetchSports(sportsLeague);
  }, [sportsLeague, fetchSports]);

  // Handle Android Share Intent URL ("NABIZ'da Oku") & web ?url= / ?sync= deep links
  const openSharedUrl = useCallback(async (rawUrl) => {
    const clean = String(rawUrl || '').trim();
    if (!/^https?:\/\//i.test(clean)) return;
    let host = clean;
    try { host = new URL(clean).hostname.replace(/^www\./, ''); } catch {}
    const placeholder = {
      id: `shared-${Date.now()}`,
      title: `Paylaşılan haber yükleniyor (${host})…`,
      summary: '',
      link: clean,
      source: host,
      short: host.slice(0, 3).toUpperCase(),
      sourceColor: '#1e3a8a',
      publishedAt: Date.now(),
      category: 'gundem',
      categories: ['gundem'],
    };
    setReaderArticle(placeholder);
    try {
      const res = await fetch(apiUrl(`/api/article?url=${encodeURIComponent(clean)}`));
      const data = await res.json();
      if (res.ok && data?.title) {
        setReaderArticle({
          ...placeholder,
          title: data.title,
          summary: data.description || '',
          image: data.image || '',
        });
      }
    } catch {
      showToast('Paylaşılan bağlantı okuyucuda açılamadı.');
    }
  }, [showToast]);

  // Check for newer Android APK release inside the native app
  useEffect(() => {
    if (!isNativeApp()) return;
    fetch(apiUrl('/api/version'))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Number(d.versionCode) > APP_VERSION_CODE) {
          setApkUpdate(d);
        }
      })
      .catch(() => {});
  }, []);

  // Check existing Web Push subscription on load
  useEffect(() => {
    if (isNativeApp() || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager?.getSubscription?.())
      .then((sub) => setPushSubscribed(Boolean(sub)))
      .catch(() => {});
  }, []);

  // Live SSE pulse stream (Node runtime only; wait until meta resolves so Cloudflare never opens EventSource)
  useEffect(() => {
    if (meta.runtime !== 'node' || isNativeApp()) return;
    let es;
    try {
      es = new EventSource('/api/stream');
      es.onmessage = (evt) => {
        try {
          const payload = JSON.parse(evt.data);
          if (payload.type === 'update') {
            if (payload.lastUpdated) setLastUpdated(payload.lastUpdated);
            if (payload.newCount > 0) {
              setPendingNewCount((prev) => prev + payload.newCount);
              playFlashChime();
            }
          }
        } catch {
          // ignore
        }
      };
    } catch {
      // ignore if EventSource unavailable
    }
    return () => es?.close();
  }, [meta.runtime, playFlashChime]);

  const handleManualRefresh = useCallback(
    async ({ silent = false } = {}) => {
      setIsRefreshing(true);
      try {
        await fetch(apiUrl('/api/refresh'), { method: 'POST' });
        const fresh = await fetchOverview({ silent: true, force: runtimeRef.current === 'cloudflare' });
        await fetchCategoryFeed();
        await fetchMarkets(true);
        await fetchEarthquakes();
        if (customFeeds.length > 0) await fetchCustom(customFeeds);
        setPendingNewCount(0);
        checkWatchNotifications(fresh);
        if (!silent) showToast('Haber akışı ve piyasalar güncellendi.');
      } catch {
        if (!silent) showToast('Yenileme sırasında bağlantı hatası oluştu.');
      } finally {
        setIsRefreshing(false);
      }
    },
    [fetchOverview, fetchCategoryFeed, fetchMarkets, fetchEarthquakes, fetchCustom, customFeeds, checkWatchNotifications, showToast]
  );

  // Configurable client auto-refresh polling
  useEffect(() => {
    if (!refreshInterval || refreshInterval <= 0) return;
    const id = setInterval(() => {
      handleManualRefresh({ silent: true });
    }, refreshInterval);
    return () => clearInterval(id);
  }, [refreshInterval, handleManualRefresh]);

  const handleLoadPending = useCallback(async () => {
    setPendingNewCount(0);
    await fetchOverview({ silent: true });
    await fetchCategoryFeed();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('En yeni haberler yüklendi.');
  }, [fetchOverview, fetchCategoryFeed, showToast]);

  const isMutedByUser = useCallback(
    (article) => {
      if (!mutedKeywords.length || !article) return false;
      const hay = normalizeTr(`${article.title || ''} ${article.summary || ''}`);
      return mutedKeywords.some((mk) => {
        const n = normalizeTr(mk);
        return n && hay.includes(n);
      });
    },
    [mutedKeywords]
  );

  // Combined overview + custom items for counts, ticker, spotlights + noise metadata
  const noiseStats = useMemo(() => {
    let hidden = 0;
    const raw = [...overviewItems, ...customItems].filter((a) => !disabledSet.has(a.source));
    for (const a of raw) {
      if (analyzeNoise(a).isNoise || isMutedByUser(a)) hidden += 1;
    }
    return { hidden };
  }, [overviewItems, customItems, disabledSet, isMutedByUser]);

  const mergedOverview = useMemo(() => {
    const active = [...overviewItems, ...customItems].filter((a) => {
      if (disabledSet.has(a.source)) return false;
      if (isMutedByUser(a)) return false;
      if (hideNoise && analyzeNoise(a).isNoise) return false;
      return true;
    });
    active.sort((a, b) => b.publishedAt - a.publishedAt);
    return active;
  }, [overviewItems, customItems, disabledSet, hideNoise, isMutedByUser]);

  const watchMatches = useMemo(() => {
    if (!keywords.length) return [];
    return mergedOverview.filter((a) => findMatchingKeywords(a, keywords).length > 0);
  }, [mergedOverview, keywords]);

  const breakingTickerItems = useMemo(() => {
    const flash = mergedOverview.filter((a) => a.isFlash);
    return (flash.length >= 6 ? flash : mergedOverview).slice(0, 12);
  }, [mergedOverview]);

  const trendingTopics = useMemo(
    () => extractTrendingTopics(mergedOverview, 10),
    [mergedOverview]
  );

  const allByCategory = useMemo(() => {
    const map = { ekonomi: [], dunya: [], teknoloji: [], spor: [] };
    for (const item of mergedOverview) {
      for (const c of item.categories || [item.category]) {
        if (map[c] && map[c].length < 4) {
          map[c].push(item);
        }
      }
    }
    return map;
  }, [mergedOverview]);

  const activeCityObj = useMemo(
    () => TR_CITIES.find((c) => c.id === weatherCity) || TR_CITIES[0],
    [weatherCity]
  );

  const cityMatches = useMemo(() => {
    const escaped = activeCityObj.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const upper = activeCityObj.name.toLocaleUpperCase('tr-TR').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:['’][\\p{L}]+)?(?=$|[^\\p{L}\\p{N}])`, 'u');
    const upperRe = new RegExp(`(?:^|[^\\p{L}\\p{N}])${upper}(?:['’][\\p{L}]+)?(?=$|[^\\p{L}\\p{N}])`, 'u');
    return mergedOverview.filter((a) => {
      const text = `${a.title || ''} ${a.summary || ''}`;
      return re.test(text) || upperRe.test(text);
    });
  }, [mergedOverview, activeCityObj.name]);

  const personalMatches = useMemo(() => {
    const scored = mergedOverview.map((a) => {
      let score = 0;
      const catWeight = Number(categoryStats[a.category] || 0);
      score += Math.min(catWeight * 2, 12);
      if (a.isFlash) score += 4;
      if ((a.clusterSize || 1) >= 2) score += Math.min(a.clusterSize * 2, 8);
      if (keywords.length && findMatchingKeywords(a, keywords).length > 0) score += 10;
      const ageHr = (Date.now() - a.publishedAt) / 3600_000;
      score += Math.max(0, 6 - ageHr * 0.5);
      return { article: a, score };
    });
    scored.sort((a, b) => b.score - a.score || b.article.publishedAt - a.article.publishedAt);
    return scored.map((s) => s.article);
  }, [mergedOverview, categoryStats, keywords]);

  // Final filtered article list for active view
  const filteredArticles = useMemo(() => {
    let base;
    if (activeCategory.startsWith('folder:')) {
      const fid = activeCategory.slice(7);
      const folder = smartFolders.find((f) => f.id === fid);
      base = folder
        ? mergedOverview.filter((a) => {
            if (folder.category && a.category !== folder.category) return false;
            const hay = normalizeTr(`${a.title} ${a.summary || ''}`);
            return folder.keywords.some((k) => {
              const nk = normalizeTr(k);
              return nk && hay.includes(nk);
            });
          })
        : [];
    } else if (activeCategory === 'kaydedilenler') {
      base =
        savedFolder === 'tumu'
          ? bookmarks
          : bookmarks.filter((b) => (bookmarkTags[b.id] || 'okunacak') === savedFolder);
    } else if (activeCategory === 'intl') {
      base = intlItems;
    } else if (activeCategory === 'takiptekiler') {
      base = watchMatches;
    } else if (activeCategory === 'sehrim') {
      base = cityMatches;
    } else if (activeCategory === 'banaozel') {
      base = personalMatches;
    } else if (
      runtimeRef.current === 'cloudflare' ||
      (activeCategory === 'tumu' && !debouncedQuery.trim() && timeWindow === 'all' && sortMode === 'newest')
    ) {
      base = mergedOverview.filter((a) => {
        if (activeCategory === 'sondakika') {
          return a.isFlash || (a.categories || [a.category]).includes('sondakika');
        }
        if (activeCategory !== 'tumu') {
          return (a.categories || [a.category]).includes(activeCategory);
        }
        return true;
      });
    } else {
      // Include matching custom items alongside targeted server query
      const qNorm = normalizeTr(debouncedQuery);
      const matchingCustom = customItems.filter((a) => {
        if (activeCategory !== 'tumu' && activeCategory !== 'sondakika' && a.category !== activeCategory) {
          return false;
        }
        if (activeCategory === 'sondakika' && !a.isFlash) return false;
        if (qNorm && !normalizeTr(`${a.title} ${a.summary} ${a.source}`).includes(qNorm)) return false;
        return true;
      });
      const seen = new Set();
      base = [...feedItems, ...matchingCustom].filter((a) => {
        if (seen.has(a.id)) return false;
        seen.add(a.id);
        return true;
      });
    }

    // Apply client-side source disable/selection, unread, and search on local tabs
    let list = base.filter((a) => {
      if (activeCategory !== 'kaydedilenler' && disabledSet.has(a.source)) return false;
      if (activeCategory !== 'kaydedilenler' && isMutedByUser(a)) return false;
      if (activeCategory !== 'kaydedilenler' && hideNoise && analyzeNoise(a).isNoise) return false;
      if (selectedSources.length > 0) {
        const matchesSrc =
          selectedSources.includes(a.source) ||
          (a.related || []).some((r) => selectedSources.includes(r.source));
        if (!matchesSrc) return false;
      }
      if (unreadOnly && readIds.has(a.id)) return false;
      if (timeWindow !== 'all' && runtimeRef.current === 'cloudflare') {
        const nowMs = Date.now();
        const map = {
          '30m': 30 * 60_000,
          '1h': 60 * 60_000,
          '6h': 6 * 60 * 60_000,
          '24h': 24 * 60 * 60_000,
          today: nowMs - new Date(nowMs).setHours(0, 0, 0, 0),
        };
        if (map[timeWindow] != null && nowMs - a.publishedAt > map[timeWindow]) return false;
      }
      if (debouncedQuery.trim() && (runtimeRef.current === 'cloudflare' || activeCategory === 'kaydedilenler' || activeCategory === 'takiptekiler')) {
        const hay = normalizeTr(`${a.title} ${a.summary} ${a.source}`);
        const terms = normalizeTr(debouncedQuery).split(' ').filter(Boolean);
        if (!terms.every((t) => hay.includes(t))) return false;
      }
      return true;
    });

    if (sortMode === 'clustered') {
      list = [...list].sort((a, b) => (b.clusterSize || 1) - (a.clusterSize || 1) || b.publishedAt - a.publishedAt);
    } else if (sortMode === 'flash') {
      list = [...list].sort((a, b) => Number(b.isFlash) - Number(a.isFlash) || b.publishedAt - a.publishedAt);
    } else {
      list = [...list].sort((a, b) => b.publishedAt - a.publishedAt);
    }

    return list;
  }, [
    activeCategory,
    smartFolders,
    bookmarks,
    intlItems,
    savedFolder,
    bookmarkTags,
    watchMatches,
    cityMatches,
    personalMatches,
    mergedOverview,
    feedItems,
    customItems,
    disabledSet,
    isMutedByUser,
    hideNoise,
    selectedSources,
    unreadOnly,
    readIds,
    debouncedQuery,
    timeWindow,
    sortMode,
  ]);

  const visibleArticles = useMemo(
    () => filteredArticles.slice(0, visibleCount),
    [filteredArticles, visibleCount]
  );

  const visibleWire = useMemo(
    () => wireItems.filter((a) => !disabledSet.has(a.source)),
    [wireItems, disabledSet]
  );

  const visibleClusters = useMemo(
    () => clusters.filter((a) => !disabledSet.has(a.source)),
    [clusters, disabledSet]
  );

  // Actions
  const markRead = useCallback(
    (id) => {
      setReadList((prev) => {
        if (prev.includes(id)) return prev;
        const next = [id, ...prev];
        return next.length > 600 ? next.slice(0, 600) : next;
      });
    },
    [setReadList]
  );

  const openArticle = useCallback(
    (article) => {
      setReaderArticle(article);
      markRead(article.id);
      if (article.category && article.category !== 'sondakika') {
        setCategoryStats((prev) => ({
          ...prev,
          [article.category]: Math.min(50, (prev[article.category] || 0) + 1),
        }));
      }
      setReadHistory((prev) => {
        const cutoff = Date.now() - 30 * 86400_000;
        const entry = {
          id: article.id,
          title: article.title,
          summary: (article.summary || '').slice(0, 260),
          link: article.link,
          source: article.source,
          short: article.short,
          sourceColor: article.sourceColor,
          category: article.category || 'gundem',
          publishedAt: article.publishedAt || Date.now(),
          readAt: Date.now(),
        };
        const rest = prev.filter((x) => x.id !== article.id && (x.readAt || 0) >= cutoff);
        return [entry, ...rest].slice(0, 300);
      });
    },
    [markRead, setCategoryStats, setReadHistory]
  );

  const handleSaveNote = useCallback((id, text) => {
    setArticleNotes((prev) => {
      const next = { ...prev };
      if (text) next[id] = text;
      else delete next[id];
      return next;
    });
  }, [setArticleNotes]);

  const handleToggleHighlight = useCallback((id, paragraph) => {
    setArticleHighlights((prev) => {
      const list = prev[id] || [];
      const exists = list.includes(paragraph);
      const nextList = exists ? list.filter((p) => p !== paragraph) : [...list, paragraph].slice(-12);
      return { ...prev, [id]: nextList };
    });
    showToast('Vurgu güncellendi.');
  }, [setArticleHighlights, showToast]);

  const handleSaveOffline = useCallback(
    (article, fullData) => {
      if (!article || !fullData?.blocks?.length) return;
      setOfflineArticles((prev) => {
        const next = {
          ...prev,
          [article.id]: { ...fullData, savedAt: Date.now() },
        };
        const keys = Object.keys(next);
        if (keys.length > 25) {
          keys.sort((a, b) => (next[a].savedAt || 0) - (next[b].savedAt || 0));
          delete next[keys[0]];
        }
        return next;
      });
      setBookmarks((prev) => (prev.some((b) => b.id === article.id) ? prev : [article, ...prev]));
      showToast('Tam metin çevrimdışı okuma için kaydedildi.');
    },
    [setOfflineArticles, setBookmarks, showToast]
  );

  const handleStartRadio = useCallback(
    (items, label = 'Son Dakika Radyo') => {
      const list = (items && items.length ? items : breakingTickerItems).slice(0, 12);
      const ok = radio.playQueue(
        list.map((a) => ({
          id: a.id,
          title: a.title,
          speechText: `${a.source}. ${a.title}. ${a.summary || ''}`,
        })),
        label
      );
      if (!ok) showToast('Bu tarayıcı sesli okumayı desteklemiyor.');
    },
    [breakingTickerItems, radio, showToast]
  );

  const handleListenArticle = useCallback(
    (article, fullData) => {
      const bodyText = fullData?.blocks?.length
        ? fullData.blocks.slice(0, 18).map((b) => b.text).join('. ')
        : article.summary || '';
      const ok = radio.playQueue(
        [{ id: article.id, title: article.title, speechText: `${article.title}. ${bodyText}` }],
        'Haber Okuma'
      );
      if (!ok) showToast('Bu tarayıcı sesli okumayı desteklemiyor.');
    },
    [radio, showToast]
  );

  const toggleSave = useCallback(
    (article) => {
      setBookmarks((prev) => {
        const exists = prev.some((b) => b.id === article.id);
        if (exists) {
          showToast('Kaydedilenlerden çıkarıldı.');
          return prev.filter((b) => b.id !== article.id);
        }
        showToast('Kaydedilenlere eklendi.');
        return [article, ...prev];
      });
    },
    [setBookmarks, showToast]
  );

  const readerIndex = readerArticle
    ? filteredArticles.findIndex((a) => a.id === readerArticle.id)
    : -1;

  // Global external link interceptor on native APK so external pages open in Chrome Custom Tabs
  // and NEVER hijack NABIZ's own WebView (hardware Back always returns right back to NABIZ).
  useEffect(() => {
    if (!isNativeApp()) return;
    const onClick = (e) => {
      const anchor = e.target?.closest?.('a[href]');
      if (!anchor) return;
      const href = anchor.getAttribute('href') || '';
      if (!/^https?:\/\//i.test(href)) return;
      try {
        const parsed = new URL(href);
        if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') return;
      } catch {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      openExternal(href);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  // History stack + Android hardware/gesture Back button integration
  const closeTopOverlay = useCallback(() => {
    if (readerArticle && viewMode !== 'split') { setReaderArticle(null); return true; }
    if (videosModalOpen) { setVideosModalOpen(false); return true; }
    if (podcastsModalOpen) { setPodcastsModalOpen(false); return true; }
    if (mapModalOpen) { setMapModalOpen(false); return true; }
    if (foldersModalOpen) { setFoldersModalOpen(false); return true; }
    if (a11yModalOpen) { setA11yModalOpen(false); return true; }
    if (historyModalOpen) { setHistoryModalOpen(false); return true; }
    if (editionModalOpen) { setEditionModalOpen(false); return true; }
    if (dossiersModalOpen) { setDossiersModalOpen(false); return true; }
    if (portfolioModalOpen) { setPortfolioModalOpen(false); return true; }
    if (wallModalOpen) { setWallModalOpen(false); return true; }
    if (analyticsModalOpen) { setAnalyticsModalOpen(false); return true; }
    if (morningModalOpen) { setMorningModalOpen(false); return true; }
    if (legalModalOpen) { setLegalModalOpen(false); return true; }
    if (liveTvModalOpen) { setLiveTvModalOpen(false); return true; }
    if (briefModalOpen) { setBriefModalOpen(false); return true; }
    if (quakeModalOpen) { setQuakeModalOpen(false); return true; }
    if (marketsModalId) { setMarketsModalId(null); return true; }
    if (sourcesModalOpen) { setSourcesModalOpen(false); return true; }
    if (keywordsModalOpen) { setKeywordsModalOpen(false); return true; }
    if (activeCategory !== 'tumu') { setActiveCategory('tumu'); return true; }
    return false;
  }, [
    readerArticle, viewMode, videosModalOpen, podcastsModalOpen, mapModalOpen, foldersModalOpen, a11yModalOpen,
    historyModalOpen, editionModalOpen, dossiersModalOpen,
    portfolioModalOpen, wallModalOpen, analyticsModalOpen, morningModalOpen,
    legalModalOpen, liveTvModalOpen, briefModalOpen, quakeModalOpen,
    marketsModalId, sourcesModalOpen, keywordsModalOpen, activeCategory,
  ]);

  const anyModalOpen = Boolean(
    (readerArticle && viewMode !== 'split') ||
    videosModalOpen || podcastsModalOpen || mapModalOpen || foldersModalOpen || a11yModalOpen ||
    historyModalOpen || editionModalOpen || dossiersModalOpen || portfolioModalOpen ||
    wallModalOpen || analyticsModalOpen || morningModalOpen || legalModalOpen ||
    liveTvModalOpen || briefModalOpen || quakeModalOpen || marketsModalId ||
    sourcesModalOpen || keywordsModalOpen
  );

  useEffect(() => {
    syncNativeBackState(anyModalOpen || activeCategory !== 'tumu');
  }, [anyModalOpen, activeCategory]);

  const prevModalOpenRef = useRef(false);
  useEffect(() => {
    if (anyModalOpen && !prevModalOpenRef.current) {
      window.history.pushState({ nabizOverlay: true }, '');
    }
    prevModalOpenRef.current = anyModalOpen;
  }, [anyModalOpen]);

  useEffect(() => {
    const onPopState = () => {
      closeTopOverlay();
    };
    const onNativeBack = () => {
      closeTopOverlay();
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('nabiz-back-button', onNativeBack);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('nabiz-back-button', onNativeBack);
    };
  }, [closeTopOverlay]);

  // Android App Shortcuts & Quick Settings Tile actions
  useEffect(() => {
    const runAction = (action) => {
      if (action === 'flash') setActiveCategory('sondakika');
      else if (action === 'quakes') setQuakeModalOpen(true);
      else if (action === 'saved') setActiveCategory('kaydedilenler');
      else if (action === 'portfolio') setPortfolioModalOpen(true);
    };
    const onActionEvt = (e) => {
      if (e?.detail) runAction(e.detail);
    };
    window.addEventListener('nabiz-action', onActionEvt);
    if (window.__NABIZ_ACTION__) {
      const a = window.__NABIZ_ACTION__;
      window.__NABIZ_ACTION__ = '';
      runAction(a);
    }
    const params = new URLSearchParams(window.location.search);
    const aq = params.get('action');
    if (aq) {
      runAction(aq);
      params.delete('action');
      window.history.replaceState({}, '', `${window.location.pathname}${params.toString() ? `?${params}` : ''}`);
    }
    return () => window.removeEventListener('nabiz-action', onActionEvt);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e) {
      const tag = e.target?.tagName?.toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

      if (e.key === 'Escape') {
        if (readerArticle) setReaderArticle(null);
        else if (wallModalOpen) setWallModalOpen(false);
        else if (analyticsModalOpen) setAnalyticsModalOpen(false);
        else if (morningModalOpen) setMorningModalOpen(false);
        else if (legalModalOpen) setLegalModalOpen(false);
        else if (sourcesModalOpen) setSourcesModalOpen(false);
        else if (keywordsModalOpen) setKeywordsModalOpen(false);
        return;
      }

      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'r' || e.key === 'R') {
        handleManualRefresh();
      } else if (e.key === 'j' && filteredArticles.length > 0) {
        const nextIdx = readerIndex < 0 ? 0 : Math.min(filteredArticles.length - 1, readerIndex + 1);
        openArticle(filteredArticles[nextIdx]);
      } else if (e.key === 'k' && readerIndex > 0) {
        openArticle(filteredArticles[readerIndex - 1]);
      } else if ((e.key === 'b' || e.key === 'B') && readerArticle) {
        toggleSave(readerArticle);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    readerArticle,
    readerIndex,
    sourcesModalOpen,
    keywordsModalOpen,
    wallModalOpen,
    analyticsModalOpen,
    morningModalOpen,
    legalModalOpen,
    filteredArticles,
    handleManualRefresh,
    openArticle,
    toggleSave,
  ]);

  const toggleSourceEnabled = (sourceName) => {
    setDisabledSources((prev) =>
      prev.includes(sourceName) ? prev.filter((s) => s !== sourceName) : [...prev, sourceName]
    );
  };

  const toggleGroupSources = (_, names) => {
    setDisabledSources((prev) => {
      const allDisabled = names.every((n) => prev.includes(n));
      if (allDisabled) {
        return prev.filter((n) => !names.includes(n));
      }
      return Array.from(new Set([...prev, ...names]));
    });
  };

  const toggleSelectedSource = (name) => {
    setSelectedSources((prev) =>
      prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name]
    );
  };

  const handleToggleNotifications = async () => {
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      showToast('Bildirimler kapatıldı.');
      return;
    }
    if (typeof Notification === 'undefined') {
      showToast('Bu tarayıcı bildirimleri desteklemiyor.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      setNotificationsEnabled(true);
      showToast('Takip kelimesi bildirimleri açıldı.');
    } else {
      showToast('Bildirim izni verilmedi.');
    }
  };

  const handleTogglePush = async () => {
    if (isNativeApp()) {
      showToast('Web Push tarayıcıda kullanılabilir.');
      return;
    }
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      showToast('Bu tarayıcı arka plan push bildirimini desteklemiyor.');
      return;
    }
    setPushBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        await fetch(apiUrl('/api/push/subscribe'), {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: existing.endpoint }),
        }).catch(() => {});
        await existing.unsubscribe();
        setPushSubscribed(false);
        showToast('Arka plan deprem bildirimleri kapatıldı.');
        return;
      }

      const keyRes = await fetch(apiUrl('/api/push/public-key'));
      const { publicKey } = await keyRes.json();
      if (!publicKey) {
        showToast('Bu sunucuda arka plan push anahtarı yapılandırılmamış.');
        return;
      }

      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        showToast('Bildirim izni verilmedi.');
        return;
      }

      const padding = '='.repeat((4 - (publicKey.length % 4)) % 4);
      const b64 = (publicKey + padding).replace(/-/g, '+').replace(/_/g, '/');
      const raw = atob(b64);
      const keyBytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) keyBytes[i] = raw.charCodeAt(i);

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyBytes,
      });
      const saveRes = await fetch(apiUrl('/api/push/subscribe'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...sub.toJSON(),
          prefs: { ...pushPrefs, keywords },
        }),
      });
      if (!saveRes.ok) throw new Error('Abonelik kaydedilemedi');
      setPushSubscribed(true);
      showToast('Arka plan bildirimleri açıldı!');
    } catch (err) {
      showToast(err?.message || 'Push aboneliği sırasında hata oluştu.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleSavePushPrefs = useCallback(async (nextPrefs) => {
    setPushPrefs(nextPrefs);
    if (isNativeApp() || !('serviceWorker' in navigator)) return;
    try {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager?.getSubscription?.();
      if (existing) {
        await fetch(apiUrl('/api/push/prefs'), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: existing.endpoint, prefs: { ...nextPrefs, keywords } }),
        });
      }
      showToast('Bildirim / alarm tercihi kaydedildi.');
    } catch {
      // already stored locally
    }
  }, [setPushPrefs, keywords, showToast]);

  const applySyncData = useCallback((data) => {
    if (!data || data.app !== 'NABIZ') throw new Error('Geçersiz NABIZ eşitleme verisi.');
    if (['light', 'dark', 'oled'].includes(data.theme)) setTheme(data.theme);
    if (['manset', 'grid', 'list'].includes(data.viewMode)) setViewMode(data.viewMode);
    if (typeof data.refreshInterval === 'number') setRefreshInterval(data.refreshInterval);
    if (typeof data.weatherCity === 'string') setWeatherCity(data.weatherCity);
    if (['serif', 'sans'].includes(data.readerFont)) setReaderFont(data.readerFont);
    if (typeof data.hideNoise === 'boolean') setHideNoise(data.hideNoise);
    if (Array.isArray(data.bookmarks)) setBookmarks(data.bookmarks);
    if (data.bookmarkTags && typeof data.bookmarkTags === 'object') setBookmarkTags(data.bookmarkTags);
    if (Array.isArray(data.disabledSources)) setDisabledSources(data.disabledSources);
    if (Array.isArray(data.customFeeds)) setCustomFeeds(data.customFeeds);
    if (Array.isArray(data.keywords)) setKeywords(data.keywords);
    if (Array.isArray(data.mutedKeywords)) setMutedKeywords(data.mutedKeywords);
    if (data.pushPrefs && typeof data.pushPrefs === 'object') setPushPrefs(data.pushPrefs);
  }, [setTheme, setViewMode, setRefreshInterval, setWeatherCity, setReaderFont, setHideNoise, setBookmarks, setBookmarkTags, setDisabledSources, setCustomFeeds, setKeywords, setMutedKeywords, setPushPrefs]);

  const handleCreateSync = useCallback(async (existingCode) => {
    const res = await fetch(apiUrl('/api/sync'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: existingCode,
        theme, viewMode, refreshInterval, weatherCity, readerFont, hideNoise,
        bookmarks, bookmarkTags, disabledSources, customFeeds, keywords, mutedKeywords, pushPrefs,
      }),
    });
    const d = await res.json();
    if (!res.ok || !d.code) throw new Error(d.error || 'Eşitleme kodu oluşturulamadı.');
    showToast(`Eşitleme kodu hazır: ${d.code}`);
    return d.code;
  }, [theme, viewMode, refreshInterval, weatherCity, readerFont, hideNoise, bookmarks, bookmarkTags, disabledSources, customFeeds, keywords, mutedKeywords, pushPrefs, showToast]);

  const handlePullSync = useCallback(async (code) => {
    const res = await fetch(apiUrl(`/api/sync?code=${encodeURIComponent(code)}`));
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || 'Kod bulunamadı.');
    applySyncData(d);
    showToast('Cihaz ayarları başarıyla eşitlendi!');
  }, [applySyncData, showToast]);

  // Listen for Android Share Intent URL + web ?url= / ?sync= query params
  useEffect(() => {
    const onShareEvt = (e) => {
      if (e?.detail) openSharedUrl(e.detail);
    };
    window.addEventListener('nabiz-share-url', onShareEvt);
    if (window.__NABIZ_SHARED_URL__) {
      const pending = window.__NABIZ_SHARED_URL__;
      window.__NABIZ_SHARED_URL__ = '';
      openSharedUrl(pending);
    }
    const params = new URLSearchParams(window.location.search);
    const sharedQ = params.get('url');
    const syncQ = params.get('sync');
    if (sharedQ) {
      openSharedUrl(sharedQ);
      params.delete('url');
      window.history.replaceState({}, '', `${window.location.pathname}${params.toString() ? `?${params}` : ''}`);
    } else if (syncQ && /^[A-HJ-NP-Z2-9]{6}$/i.test(syncQ)) {
      handlePullSync(syncQ.toUpperCase()).catch(() => {});
      params.delete('sync');
      window.history.replaceState({}, '', `${window.location.pathname}${params.toString() ? `?${params}` : ''}`);
    }
    return () => window.removeEventListener('nabiz-share-url', onShareEvt);
  }, [openSharedUrl, handlePullSync]);

  // Mobile pull-to-refresh touch gesture with haptic pulse
  const pullStartRef = useRef(0);
  useEffect(() => {
    const onStart = (e) => {
      if (readerArticle || sourcesModalOpen || keywordsModalOpen || morningModalOpen || analyticsModalOpen) return;
      if (window.scrollY <= 0 && e.touches?.length === 1) {
        pullStartRef.current = e.touches[0].clientY;
      } else {
        pullStartRef.current = 0;
      }
    };
    const onMove = (e) => {
      if (!pullStartRef.current || window.scrollY > 0) return;
      const dy = e.touches[0].clientY - pullStartRef.current;
      if (dy > 16) setPullDist(Math.min(82, Math.round(dy * 0.5)));
    };
    const onEnd = () => {
      if (pullDist >= 60 && !isRefreshing) {
        navigator.vibrate?.(12);
        handleManualRefresh();
      }
      pullStartRef.current = 0;
      setPullDist(0);
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
    };
  }, [pullDist, isRefreshing, readerArticle, sourcesModalOpen, keywordsModalOpen, morningModalOpen, analyticsModalOpen, handleManualRefresh]);

  const exportFullBackup = () => {
    const payload = {
      app: 'NABIZ',
      exportedAt: new Date().toISOString(),
      theme,
      viewMode,
      refreshInterval,
      weatherCity,
      readerFont,
      hideNoise,
      bookmarks,
      bookmarkTags,
      disabledSources,
      customFeeds,
      keywords,
      mutedKeywords,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nabiz-tam-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Tüm ayarlar ve kayıtlar yedeklendi.');
  };

  const importFullBackup = async (file) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data || data.app !== 'NABIZ') throw new Error('Geçersiz NABIZ yedek dosyası.');
      if (['light', 'dark', 'oled'].includes(data.theme)) setTheme(data.theme);
      if (['manset', 'grid', 'list'].includes(data.viewMode)) setViewMode(data.viewMode);
      if (typeof data.refreshInterval === 'number') setRefreshInterval(data.refreshInterval);
      if (typeof data.weatherCity === 'string') setWeatherCity(data.weatherCity);
      if (['serif', 'sans'].includes(data.readerFont)) setReaderFont(data.readerFont);
      if (typeof data.hideNoise === 'boolean') setHideNoise(data.hideNoise);
      if (Array.isArray(data.bookmarks)) setBookmarks(data.bookmarks);
      if (data.bookmarkTags && typeof data.bookmarkTags === 'object') setBookmarkTags(data.bookmarkTags);
      if (Array.isArray(data.disabledSources)) setDisabledSources(data.disabledSources);
      if (Array.isArray(data.customFeeds)) setCustomFeeds(data.customFeeds);
      if (Array.isArray(data.keywords)) setKeywords(data.keywords);
      if (Array.isArray(data.mutedKeywords)) setMutedKeywords(data.mutedKeywords);
      showToast('Yedek başarıyla geri yüklendi!');
    } catch (err) {
      showToast(err?.message || 'Yedek dosyası okunamadı.');
    }
  };

  const exportBookmarks = () => {
    const blob = new Blob([JSON.stringify(bookmarks, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nabiz-kaydedilenler-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const markAllVisibleRead = () => {
    setReadList((prev) => {
      const next = new Set(prev);
      for (const a of filteredArticles.slice(0, 200)) next.add(a.id);
      return Array.from(next).slice(0, 600);
    });
    showToast('Görünen haberler okundu işaretlendi.');
  };

  const useFrontPage =
    viewMode === 'manset' &&
    !debouncedQuery.trim() &&
    activeCategory !== 'kaydedilenler' &&
    activeCategory !== 'takiptekiler' &&
    filteredArticles.length >= 5;

  return (
    <div>
      <Masthead
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchInputRef={searchInputRef}
        activeFeeds={activeFeeds}
        totalFeeds={totalFeeds}
        lastUpdated={lastUpdated}
        isRefreshing={isRefreshing}
        onRefresh={() => handleManualRefresh()}
        refreshInterval={refreshInterval}
        onRefreshIntervalChange={setRefreshInterval}
        theme={theme}
        onToggleTheme={() =>
          setTheme((t) => (t === 'light' ? 'dark' : t === 'dark' ? 'oled' : 'light'))
        }
        bookmarkCount={bookmarks.length}
        onOpenBookmarks={() => setActiveCategory('kaydedilenler')}
        watchCount={keywords.length}
        watchMatchCount={watchMatches.length}
        onOpenKeywords={() => setKeywordsModalOpen(true)}
        onOpenSources={() => setSourcesModalOpen(true)}
        onGoHome={() => {
          setActiveCategory('tumu');
          setSearchQuery('');
          setSelectedSources([]);
          setTimeWindow('all');
          setUnreadOnly(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        markets={markets}
        weatherCity={weatherCity}
        onWeatherCityChange={(city) => {
          setWeatherCity(city);
          showToast('Hava durumu şehri güncellendi.');
        }}
        soundEnabled={soundEnabled}
        onToggleSound={() => {
          setSoundEnabled((prev) => {
            const next = !prev;
            showToast(next ? 'Flaş sesli uyarısı açıldı.' : 'Flaş sesli uyarısı kapatıldı.');
            return next;
          });
        }}
        onOpenMarket={(id) => setMarketsModalId(id)}
        onOpenBrief={() => setBriefModalOpen(true)}
        onStartRadio={() => handleStartRadio(breakingTickerItems, 'Son Dakika Radyo')}
        onOpenLiveTv={() => setLiveTvModalOpen(true)}
        onOpenWall={() => setWallModalOpen(true)}
        onOpenAnalytics={() => setAnalyticsModalOpen(true)}
        onOpenMorning={() => setMorningModalOpen(true)}
        onOpenLegal={() => setLegalModalOpen(true)}
        onOpenDossiers={() => { setDossiersModalOpen(true); ensureFactChecks(); }}
        onOpenPortfolio={() => setPortfolioModalOpen(true)}
        onOpenPrintEdition={() => setEditionModalOpen(true)}
        onOpenHistory={() => setHistoryModalOpen(true)}
        onOpenVideos={() => setVideosModalOpen(true)}
        onOpenPodcasts={() => setPodcastsModalOpen(true)}
        onOpenMap={() => setMapModalOpen(true)}
        onOpenFolders={() => setFoldersModalOpen(true)}
        onOpenA11y={() => setA11yModalOpen(true)}
      />

      {apkUpdate && (
        <div
          style={{
            background: 'var(--accent-crimson)',
            color: '#fff',
            fontSize: 12.5,
            padding: '7px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <span><strong>Yeni sürüm mevcut:</strong> NABIZ v{apkUpdate.androidVersion}</span>
          <a
            href={apkUpdate.apkUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              background: '#fff',
              color: '#c81e1e',
              padding: '2px 10px',
              borderRadius: 999,
              fontWeight: 700,
              fontSize: 12,
            }}
          >
            Güncelle
          </a>
        </div>
      )}

      <BreakingTicker items={breakingTickerItems} onSelectArticle={openArticle} />
      <EarthquakeStrip data={earthquakes} onOpenModal={() => setQuakeModalOpen(true)} />
      <AlertsStrip articles={mergedOverview} onOpenArticle={openArticle} />

      {pullDist > 8 && (
        <div className="pull-refresh-pill" style={{ height: pullDist }}>
          <span>{pullDist >= 60 ? 'Bırak ve yenile ↓' : 'Yenilemek için çek…'}</span>
        </div>
      )}

      <NavAndFilters
        activeCategory={activeCategory}
        onCategoryChange={(cat) => {
          setActiveCategory(cat);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        counts={counts}
        watchMatchCount={watchMatches.length}
        bookmarkCount={bookmarks.length}
        timeWindow={timeWindow}
        onTimeWindowChange={setTimeWindow}
        sortMode={sortMode}
        onSortModeChange={setSortMode}
        viewMode={viewMode}
        onViewModeChange={(mode) => {
          if (viewMode === 'split' && mode !== 'split') setReaderArticle(null);
          setViewMode(mode);
        }}
        smartFolders={smartFolders}
        unreadOnly={unreadOnly}
        onToggleUnreadOnly={() => setUnreadOnly((u) => !u)}
        hideNoise={hideNoise}
        onToggleHideNoise={() => {
          setHideNoise((h) => {
            const next = !h;
            showToast(next ? 'Resmi ilan ve tık tuzağı haberler gizlendi.' : 'Tüm haberler gösteriliyor.');
            return next;
          });
        }}
        noiseHiddenCount={hideNoise ? noiseStats.hidden : 0}
        sources={allSourcesList}
        selectedSources={selectedSources}
        onToggleSelectedSource={toggleSelectedSource}
        onClearSelectedSources={() => setSelectedSources([])}
        totalFiltered={filteredArticles.length}
        trendingTopics={trendingTopics}
        onSelectTopic={(term) => {
          setSearchQuery(term);
          setActiveCategory('tumu');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        cityName={activeCityObj.name}
        cityCount={cityMatches.length}
        onOpenBrief={() => setBriefModalOpen(true)}
        onStartRadio={() => handleStartRadio(breakingTickerItems, 'Son Dakika Radyo')}
        onOpenLiveTv={() => setLiveTvModalOpen(true)}
        onOpenQuakes={() => setQuakeModalOpen(true)}
        onOpenWall={() => setWallModalOpen(true)}
        onOpenAnalytics={() => setAnalyticsModalOpen(true)}
        onOpenMorning={() => setMorningModalOpen(true)}
        onOpenLegal={() => setLegalModalOpen(true)}
        onOpenDossiers={() => { setDossiersModalOpen(true); ensureFactChecks(); }}
        onOpenPortfolio={() => setPortfolioModalOpen(true)}
        onOpenPrintEdition={() => setEditionModalOpen(true)}
        onOpenHistory={() => setHistoryModalOpen(true)}
        onOpenVideos={() => setVideosModalOpen(true)}
        onOpenPodcasts={() => setPodcastsModalOpen(true)}
        onOpenMap={() => setMapModalOpen(true)}
        onOpenFolders={() => setFoldersModalOpen(true)}
        onOpenA11y={() => setA11yModalOpen(true)}
      />

      {pendingNewCount > 0 && (
        <div className="new-pill-wrap">
          <button type="button" className="new-pill" onClick={handleLoadPending}>
            <ArrowUp size={14} />
            <span>{pendingNewCount} yeni haber geldi · Göster</span>
          </button>
        </div>
      )}

      <main className="main-area">
        <div className="container">
          {/* Active filter / special tab context strip */}
          {(activeCategory === 'kaydedilenler' ||
            activeCategory === 'takiptekiler' ||
            activeCategory === 'banaozel' ||
            activeCategory === 'sehrim' ||
            debouncedQuery.trim() ||
            selectedSources.length > 0 ||
            disabledSources.length > 0) && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
                marginBottom: 16,
                padding: '10px 14px',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                fontSize: 13,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ color: 'var(--ink-strong)' }}>
                  {activeCategory === 'kaydedilenler'
                    ? 'Kaydedilen Haberler'
                    : activeCategory === 'takiptekiler'
                    ? 'Anahtar Kelime Takiptekiler'
                    : activeCategory === 'banaozel'
                    ? 'Bana Özel Akış'
                    : activeCategory === 'sehrim'
                    ? `${activeCityObj.name} Haberleri`
                    : getCategoryLabel(activeCategory)}
                </strong>
                {activeCategory === 'banaozel' && (
                  <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                    Okuma tercihlerine göre tamamen tarayıcında sıralanır
                  </span>
                )}
                {activeCategory === 'kaydedilenler' && (
                  <div className="segmented">
                    {[
                      ['tumu', 'Tümü'],
                      ['okunacak', 'Okunacak'],
                      ['onemli', 'Önemli'],
                      ['arsiv', 'Arşiv'],
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        className={`seg-btn ${savedFolder === id ? 'active' : ''}`}
                        onClick={() => setSavedFolder(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                {debouncedQuery.trim() && (
                  <span className="src-pill">Arama: “{debouncedQuery.trim()}”</span>
                )}
                {selectedSources.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="src-pill"
                    style={{ border: '1px solid var(--border-strong)', cursor: 'pointer' }}
                    onClick={() => toggleSelectedSource(s)}
                  >
                    {s} ×
                  </button>
                ))}
                {disabledSources.length > 0 && (
                  <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                    ({disabledSources.length} kaynak gizli)
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {activeCategory === 'takiptekiler' && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                    onClick={() => setKeywordsModalOpen(true)}
                  >
                    Kelimeleri Yönet
                  </button>
                )}
                {activeCategory === 'kaydedilenler' && bookmarks.length > 0 && (
                  <>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                      onClick={exportBookmarks}
                    >
                      <Download size={13} />
                      JSON Dışa Aktar
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ height: 30, padding: '0 10px', fontSize: 12, color: 'var(--down)' }}
                      onClick={() => {
                        setBookmarks([]);
                        showToast('Kaydedilenler temizlendi.');
                      }}
                    >
                      <Trash2 size={13} />
                      Temizle
                    </button>
                  </>
                )}
                {unreadOnly && filteredArticles.length > 0 && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                    onClick={markAllVisibleRead}
                  >
                    <CheckCheck size={13} />
                    Hepsini Okundu İşaretle
                  </button>
                )}
              </div>
            </div>
          )}

          {activeCategory === 'spor' && (
            <SuperLigCard
              data={sports}
              league={sportsLeague}
              onLeagueChange={setSportsLeague}
            />
          )}

          {loading || (activeCategory === 'intl' && intlLoading && intlItems.length === 0) ? (
            <NewsSkeleton />
          ) : errorMsg && overviewItems.length === 0 ? (
            <EmptyState
              title="Canlı akışa ulaşılamıyor"
              description={errorMsg}
              actionLabel="Tekrar Dene"
              onAction={() => handleManualRefresh()}
            />
          ) : visibleArticles.length === 0 ? (
            <EmptyState
              title={
                activeCategory === 'kaydedilenler'
                  ? 'Henüz kaydedilmiş haber yok'
                  : activeCategory === 'takiptekiler'
                  ? keywords.length === 0
                    ? 'Takip kelimesi eklenmedi'
                    : 'Eşleşen haber bulunamadı'
                  : 'Filtreye uygun haber bulunamadı'
              }
              description={
                activeCategory === 'kaydedilenler'
                  ? 'Daha sonra okumak istediğin haberlerdeki yer imi simgesine tıklayarak buraya ekleyebilirsin.'
                  : activeCategory === 'takiptekiler'
                  ? 'İlgilendiğin konu, şehir veya takım adlarını ekleyerek anlık eşleşmeleri burada görebilirsin.'
                  : 'Arama terimini, zaman aralığını veya seçili kaynak filtrelerini genişletmeyi dene.'
              }
              actionLabel={
                activeCategory === 'takiptekiler'
                  ? 'Takip Kelimesi Ekle'
                  : 'Filtreleri Sıfırla'
              }
              onAction={() => {
                if (activeCategory === 'takiptekiler') {
                  setKeywordsModalOpen(true);
                } else {
                  setSearchQuery('');
                  setTimeWindow('all');
                  setSelectedSources([]);
                  setUnreadOnly(false);
                  setActiveCategory('tumu');
                }
              }}
            />
          ) : useFrontPage ? (
            <FrontPage
              articles={visibleArticles}
              wireItems={visibleWire}
              clusters={activeCategory === 'tumu' ? visibleClusters : []}
              showSpotlights={activeCategory === 'tumu'}
              allByCategory={allByCategory}
              searchQuery={debouncedQuery}
              savedIds={savedIds}
              readIds={readIds}
              keywords={keywords}
              onOpenArticle={openArticle}
              onToggleSave={toggleSave}
              onSelectCategory={(cat) => {
                setActiveCategory(cat);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          ) : viewMode === 'split' ? (
            <div className="split-layout">
              <div className="split-list">
                {visibleArticles.map((item) => (
                  <CompactWireRow
                    key={item.id}
                    article={item}
                    query={debouncedQuery}
                    isSaved={savedIds.has(item.id)}
                    isRead={readIds.has(item.id)}
                    keywords={keywords}
                    onOpen={openArticle}
                    onToggleSave={toggleSave}
                  />
                ))}
              </div>
              <div className="split-reader">
                <ReaderDrawer
                  isInline
                  article={readerArticle || visibleArticles[0]}
                  isSaved={savedIds.has((readerArticle || visibleArticles[0]).id)}
                  bookmarkTag={bookmarkTags[(readerArticle || visibleArticles[0]).id] || 'okunacak'}
                  onSetBookmarkTag={(id, tag) => {
                    setBookmarkTags((prev) => ({ ...prev, [id]: tag }));
                    showToast('Kayıt klasörü güncellendi.');
                  }}
                  offlineEntry={offlineArticles[(readerArticle || visibleArticles[0]).id] || null}
                  readerFont={readerFont}
                  onToggleReaderFont={() => setReaderFont((f) => (f === 'serif' ? 'sans' : 'serif'))}
                  onSaveOffline={handleSaveOffline}
                  onListenArticle={handleListenArticle}
                  hasPrev={readerIndex > 0}
                  hasNext={readerIndex >= 0 && readerIndex < filteredArticles.length - 1}
                  onPrev={() => readerIndex > 0 && openArticle(filteredArticles[readerIndex - 1])}
                  onNext={() => readerIndex >= 0 && readerIndex < filteredArticles.length - 1 && openArticle(filteredArticles[readerIndex + 1])}
                  onClose={() => setViewMode('manset')}
                  onToggleSave={toggleSave}
                  onToast={showToast}
                  note={articleNotes[(readerArticle || visibleArticles[0]).id] || ''}
                  onSaveNote={handleSaveNote}
                  highlights={articleHighlights[(readerArticle || visibleArticles[0]).id] || []}
                  onToggleHighlight={handleToggleHighlight}
                  factCheck={findMatchingFactCheck(readerArticle || visibleArticles[0], factChecks)}
                />
              </div>
            </div>
          ) : viewMode === 'list' ? (
            <div className="compact-list">
              {visibleArticles.map((item) => (
                <CompactWireRow
                  key={item.id}
                  article={item}
                  query={debouncedQuery}
                  isSaved={savedIds.has(item.id)}
                  isRead={readIds.has(item.id)}
                  keywords={keywords}
                  onOpen={openArticle}
                  onToggleSave={toggleSave}
                />
              ))}
            </div>
          ) : (
            <div className="news-grid">
              {visibleArticles.map((item) => (
                <EditorialCard
                  key={item.id}
                  article={item}
                  query={debouncedQuery}
                  isSaved={savedIds.has(item.id)}
                  isRead={readIds.has(item.id)}
                  keywords={keywords}
                  onOpen={openArticle}
                  onToggleSave={toggleSave}
                />
              ))}
            </div>
          )}

          {!loading && visibleArticles.length < filteredArticles.length && (
            <div className="load-more-wrap">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setVisibleCount((c) => c + PAGE_STEP)}
              >
                Daha Fazla Haber Göster ({filteredArticles.length - visibleArticles.length} kaldı)
              </button>
            </div>
          )}
        </div>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <span>
              <strong style={{ color: 'var(--ink-strong)' }}>NABIZ</strong> — Açık RSS kaynaklarından anlık derlenen bağımsız haber takip arayüzü. Tüm haberler orijinal yayıncılarına aittir.
            </span>
            {!isNativeApp() && (
              <a
                href={APK_URL}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  color: 'var(--accent-crimson)',
                  fontWeight: 700,
                }}
              >
                <Download size={13} />
                Android APK İndir (v{APP_VERSION})
              </a>
            )}
            <button
              type="button"
              onClick={() => setLegalModalOpen(true)}
              style={{ background: 'none', border: 0, padding: 0, color: 'var(--ink-secondary)', textDecoration: 'underline', fontSize: 12.5 }}
            >
              Künye & Gizlilik
            </button>
            <a
              href="https://github.com/h716043/nabiz-haber/issues/new"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--ink-secondary)', textDecoration: 'underline', fontSize: 12.5 }}
            >
              Hata Bildir
            </a>
          </div>
          <div className="shortcuts-hint">
            <span><kbd className="kbd">/</kbd> Ara</span>
            <span><kbd className="kbd">J</kbd>/<kbd className="kbd">K</kbd> Gezin</span>
            <span><kbd className="kbd">B</kbd> Kaydet</span>
            <span><kbd className="kbd">R</kbd> Yenile</span>
            <span><kbd className="kbd">Esc</kbd> Kapat</span>
          </div>
        </div>
      </footer>

      {viewMode !== 'split' && (
      <ReaderDrawer
        article={readerArticle}
        isSaved={readerArticle ? savedIds.has(readerArticle.id) : false}
        bookmarkTag={readerArticle ? bookmarkTags[readerArticle.id] || 'okunacak' : 'okunacak'}
        onSetBookmarkTag={(id, tag) => {
          setBookmarkTags((prev) => ({ ...prev, [id]: tag }));
          showToast('Kayıt klasörü güncellendi.');
        }}
        offlineEntry={readerArticle ? offlineArticles[readerArticle.id] || null : null}
        readerFont={readerFont}
        onToggleReaderFont={() => setReaderFont((f) => (f === 'serif' ? 'sans' : 'serif'))}
        onSaveOffline={handleSaveOffline}
        onListenArticle={handleListenArticle}
        hasPrev={readerIndex > 0}
        hasNext={readerIndex >= 0 && readerIndex < filteredArticles.length - 1}
        onPrev={() => readerIndex > 0 && openArticle(filteredArticles[readerIndex - 1])}
        onNext={() =>
          readerIndex >= 0 &&
          readerIndex < filteredArticles.length - 1 &&
          openArticle(filteredArticles[readerIndex + 1])
        }
        onClose={() => setReaderArticle(null)}
        onToggleSave={toggleSave}
        onToast={showToast}
        note={readerArticle ? articleNotes[readerArticle.id] || '' : ''}
        onSaveNote={handleSaveNote}
        highlights={readerArticle ? articleHighlights[readerArticle.id] || [] : []}
        onToggleHighlight={handleToggleHighlight}
        factCheck={readerArticle ? findMatchingFactCheck(readerArticle, factChecks) : null}
      />
      )}

      <SourcesModal
        open={sourcesModalOpen}
        onClose={() => setSourcesModalOpen(false)}
        sources={meta.sources}
        groups={meta.groups}
        disabledSources={disabledSources}
        onToggleSource={toggleSourceEnabled}
        onEnableAll={() => setDisabledSources([])}
        onDisableGroup={toggleGroupSources}
        customFeeds={customFeeds}
        onAddCustomFeed={(feed) => {
          setCustomFeeds((prev) => (prev.some((f) => f.url === feed.url) ? prev : [feed, ...prev]));
          showToast(`${feed.name} kaynaklara eklendi.`);
        }}
        onRemoveCustomFeed={(url) => {
          setCustomFeeds((prev) => prev.filter((f) => f.url !== url));
          showToast('Özel kaynak kaldırıldı.');
        }}
        edgeHealth={edgeHealth}
        onExportBackup={exportFullBackup}
        onImportBackup={importFullBackup}
        onCreateSync={handleCreateSync}
        onPullSync={handlePullSync}
      />

      <KeywordsModal
        open={keywordsModalOpen}
        onClose={() => setKeywordsModalOpen(false)}
        keywords={keywords}
        onAddKeyword={(kw) => {
          setKeywords((prev) =>
            prev.some((k) => normalizeTr(k) === normalizeTr(kw)) ? prev : [...prev, kw]
          );
          showToast(`"${kw}" takibe alındı.`);
        }}
        onRemoveKeyword={(kw) => setKeywords((prev) => prev.filter((k) => k !== kw))}
        mutedKeywords={mutedKeywords}
        onAddMutedKeyword={(mk) => {
          setMutedKeywords((prev) =>
            prev.some((k) => normalizeTr(k) === normalizeTr(mk)) ? prev : [...prev, mk]
          );
          showToast(`"${mk}" gizlenenlere eklendi.`);
        }}
        onRemoveMutedKeyword={(mk) => setMutedKeywords((prev) => prev.filter((k) => k !== mk))}
        notificationsEnabled={notificationsEnabled}
        onToggleNotifications={handleToggleNotifications}
        pushSubscribed={pushSubscribed}
        pushBusy={pushBusy}
        onTogglePush={handleTogglePush}
        pushPrefs={pushPrefs}
        onSavePushPrefs={handleSavePushPrefs}
      />

      <MobileBottomNav
        activeCategory={activeCategory}
        viewMode={viewMode}
        bookmarkCount={bookmarks.length}
        onSelectHome={() => {
          setActiveCategory('tumu');
          setViewMode('manset');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectFlash={() => {
          setActiveCategory('sondakika');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectWire={() => {
          setActiveCategory('tumu');
          setViewMode('list');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onFocusSearch={() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          setTimeout(() => searchInputRef.current?.focus(), 200);
        }}
        onSelectSaved={() => {
          setActiveCategory('kaydedilenler');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <MarketsModal
        open={Boolean(marketsModalId)}
        onClose={() => setMarketsModalId(null)}
        markets={markets}
        selectedId={marketsModalId || 'USD'}
      />

      <EarthquakeModal
        open={quakeModalOpen}
        onClose={() => setQuakeModalOpen(false)}
        data={earthquakes}
      />

      <DailyBriefModal
        open={briefModalOpen}
        onClose={() => setBriefModalOpen(false)}
        articles={mergedOverview}
        activeFeeds={activeFeeds}
        totalFeeds={totalFeeds}
        onOpenArticle={openArticle}
        onListenBrief={(items) => handleStartRadio(items, 'Günün Özeti')}
        onListenScript={(script, label) => {
          const ok = radio.playQueue([{ id: `brief-${Date.now()}`, title: label, speechText: script }], label);
          if (!ok) showToast('Bu tarayıcı sesli okumayı desteklemiyor.');
        }}
        onToast={showToast}
      />

      <LiveTvModal
        open={liveTvModalOpen}
        onClose={() => setLiveTvModalOpen(false)}
      />

      <NewsWallModal
        open={wallModalOpen}
        onClose={() => setWallModalOpen(false)}
        articles={mergedOverview}
        markets={markets}
        earthquakes={earthquakes}
        onOpenArticle={openArticle}
      />

      <AnalyticsModal
        open={analyticsModalOpen}
        onClose={() => setAnalyticsModalOpen(false)}
        articles={[...overviewItems, ...customItems].filter((a) => !disabledSet.has(a.source))}
        readHistory={readHistory}
      />

      <PortfolioModal
        open={portfolioModalOpen}
        onClose={() => setPortfolioModalOpen(false)}
        markets={markets}
        holdings={holdings}
        onSaveHoldings={(next) => {
          setHoldings(next);
          showToast('Portföy güncellendi.');
        }}
      />

      <DossiersModal
        open={dossiersModalOpen}
        onClose={() => setDossiersModalOpen(false)}
        articles={mergedOverview}
        factChecks={factChecks}
        factLoading={factLoading}
        onEnsureFactChecks={ensureFactChecks}
        onOpenArticle={openArticle}
      />

      <PrintEditionModal
        open={editionModalOpen}
        onClose={() => setEditionModalOpen(false)}
        articles={mergedOverview}
      />

      <HistoryModal
        open={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        history={readHistory}
        notes={articleNotes}
        highlights={articleHighlights}
        onClearHistory={() => {
          setReadHistory([]);
          showToast('Okuma geçmişi temizlendi.');
        }}
        onOpenArticle={openArticle}
      />

      <MorningModal
        open={morningModalOpen}
        onClose={() => setMorningModalOpen(false)}
        cityId={weatherCity}
        cityName={activeCityObj.name}
        rgKeywords={rgKeywords}
        onSaveRgKeywords={setRgKeywords}
      />

      <VideoModal open={videosModalOpen} onClose={() => setVideosModalOpen(false)} />
      <PodcastModal open={podcastsModalOpen} onClose={() => setPodcastsModalOpen(false)} />
      <TurkeyMapModal
        open={mapModalOpen}
        onClose={() => setMapModalOpen(false)}
        articles={mergedOverview}
        onSelectCity={(cityId) => {
          setWeatherCity(cityId);
          setActiveCategory('sehrim');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
      <SmartFoldersModal
        open={foldersModalOpen}
        onClose={() => setFoldersModalOpen(false)}
        folders={smartFolders}
        onSaveFolders={(next) => {
          setSmartFolders(next);
          showToast('Akıllı klasörler güncellendi.');
        }}
      />
      <AccessibilityModal
        open={a11yModalOpen}
        onClose={() => setA11yModalOpen(false)}
        prefs={a11y}
        onChange={setA11y}
      />

      <LegalModal
        open={legalModalOpen}
        onClose={() => setLegalModalOpen(false)}
        totalFeeds={totalFeeds || meta.totalFeeds || 59}
      />

      <RadioPlayer radio={radio} />

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
