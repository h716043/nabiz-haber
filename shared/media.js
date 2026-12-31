import { safeEdgeFetch, sanitizeHttpUrl } from './safeUrl.js';
import { decodeEntities, stripHtml } from './newsCore.js';

export const YOUTUBE_CHANNELS = [
  { id: 'UCVbZYhcirOke2vipxs4lT2w', source: 'Anadolu Ajansı', short: 'AA', color: '#1E3A8A' },
  { id: 'UCBgTP2LOFVPmq15W-RH-WXA', source: 'TRT Haber', short: 'TRT', color: '#B91C1C' },
  { id: 'UC9TDTjbOjFB9jADmPhSAPsw', source: 'NTV', short: 'NTV', color: '#0369A1' },
  { id: 'UCeMQiXmFNTtN3OHlNJxnnUw', source: 'BBC Türkçe', short: 'BBC', color: '#991B1B' },
  { id: 'UCpi_jv70749NkAmkdugyiPQ', source: 'DW Türkçe', short: 'DW', color: '#0E7490' },
];

export const PODCAST_FEEDS = [
  {
    id: 'kisa-dalga-bulten',
    source: 'Kısa Dalga Bülten',
    url: 'https://feeds.megaphone.fm/kisa-dalga-bulten',
    color: '#4F46E5',
  },
  {
    id: 'aa-analiz',
    source: 'Anadolu Ajansı Analiz',
    url: 'https://feeds.transistor.fm/anadolu-ajansi',
    color: '#1E3A8A',
  },
  {
    id: 'birgun-podcast',
    source: 'BirGün Podcast',
    url: 'https://anchor.fm/s/5d7d19d4/podcast/rss',
    color: '#7F1D1D',
  },
  {
    id: 'kisa-dalga',
    source: 'Kısa Dalga Podcast',
    url: 'https://feeds.megaphone.fm/kisa-dalga',
    color: '#0D9488',
  },
];

function parseYouTubeXml(xml, meta) {
  const entries = xml.match(/<entry\b[^>]*>[\s\S]*?<\/entry>/gi) || [];
  const items = [];
  for (const entry of entries.slice(0, 6)) {
    const vid = (entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i) || [])[1]?.trim();
    const rawTitle = (entry.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
    const pub = (entry.match(/<published>([^<]+)<\/published>/i) || [])[1]?.trim();
    if (!vid || !/^[A-Za-z0-9_-]{6,20}$/.test(vid)) continue;
    const title = decodeEntities(rawTitle.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).trim();
    if (!title) continue;
    items.push({
      id: `yt-${vid}`,
      videoId: vid,
      title,
      source: meta.source,
      short: meta.short,
      color: meta.color,
      thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
      url: `https://www.youtube.com/watch?v=${vid}`,
      publishedAt: pub ? Date.parse(pub) || Date.now() : Date.now(),
    });
  }
  return items;
}

// Stream only the top bytes of large podcast RSS files so Workers stay fast and low-memory
async function fetchHeadText(url, maxBytes = 280 * 1024, timeoutMs = 6500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'NabizHaber/1.0 (+https://haber.yildizhanpos.com)',
        Accept: 'application/rss+xml, application/xml, text/xml, */*;q=0.8',
      },
    });
    if (!res.ok || !res.body) return '';
    const reader = res.body.getReader();
    const chunks = [];
    let total = 0;
    while (total < maxBytes) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
    }
    try { await reader.cancel(); } catch {}
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(merged);
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

function parsePodcastHeadXml(xml, meta) {
  if (!xml) return [];
  const items = [];
  const re = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let m;
  while ((m = re.exec(xml)) !== null && items.length < 5) {
    const block = m[1];
    const enc = block.match(/<enclosure\b([^>]*)\/?>/i);
    const audioUrl = enc ? sanitizeHttpUrl(decodeEntities((enc[1].match(/\burl=["']([^"']+)["']/i) || [])[1] || '')) : '';
    if (!audioUrl) continue;
    const rawTitle = (block.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
    const title = stripHtml(rawTitle.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'));
    const rawDesc = (block.match(/<description[^>]*>([\s\S]*?)<\/description>/i) || [])[1] || '';
    const summary = stripHtml(rawDesc.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).slice(0, 180);
    const pub = (block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1]?.trim();
    const dur = (block.match(/<itunes:duration[^>]*>([\s\S]*?)<\/itunes:duration>/i) || [])[1]?.trim() || '';
    if (!title) continue;
    items.push({
      id: `${meta.id}-${items.length}-${(pub || '').slice(0, 16)}`,
      title,
      summary,
      audioUrl,
      duration: dur,
      source: meta.source,
      color: meta.color,
      publishedAt: pub ? Date.parse(decodeEntities(pub)) || Date.now() : Date.now(),
    });
  }
  return items;
}

export async function fetchNewsVideos() {
  const results = await Promise.allSettled(
    YOUTUBE_CHANNELS.map(async (ch) => {
      const res = await safeEdgeFetch(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${ch.id}`,
        { timeoutMs: 6500, maxBytes: 200 * 1024 }
      );
      if (!res.ok) return [];
      return parseYouTubeXml(res.text, ch);
    })
  );
  const items = results
    .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0))
    .slice(0, 25);
  return {
    items,
    channels: YOUTUBE_CHANNELS.map((c) => c.source),
    updatedAt: new Date().toISOString(),
  };
}

export async function fetchNewsPodcasts() {
  const results = await Promise.allSettled(
    PODCAST_FEEDS.map(async (p) => {
      const xml = await fetchHeadText(p.url, 320 * 1024, 6500);
      return parsePodcastHeadXml(xml, p);
    })
  );
  const items = results
    .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0))
    .slice(0, 20);
  return {
    items,
    sources: PODCAST_FEEDS.map((p) => p.source),
    updatedAt: new Date().toISOString(),
  };
}
