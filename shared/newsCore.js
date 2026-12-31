import { sanitizeHttpUrl } from './safeUrl.js';

export const BATCH_GROUPS = {
  flash: ['sondakika', 'gundem'],
  'world-biz': ['dunya', 'ekonomi'],
  'tech-life': ['teknoloji', 'spor', 'saglik', 'kultur'],
};

const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', sbquo: '‚',
  ldquo: '“', rdquo: '”', bdquo: '„', hellip: '…', copy: '©',
  reg: '®', trade: '™', deg: '°', plusmn: '±', times: '×',
  euro: '€', pound: '£', yen: '¥', cent: '¢', laquo: '«',
  raquo: '»', bull: '•', middot: '·', ouml: 'ö', Ouml: 'Ö',
  uuml: 'ü', Uuml: 'Ü', ccedil: 'ç', Ccedil: 'Ç', scedil: 'ş',
  Scedil: 'Ş', gbreve: 'ğ', Gbreve: 'Ğ', imath: 'ı', Idot: 'İ',
  acirc: 'â', Acirc: 'Â', icirc: 'î', Icirc: 'Î', ucirc: 'û', Ucirc: 'Û',
};

export function decodeEntities(input = '') {
  if (!input) return '';
  return String(input)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&([a-zA-Z]+);/g, (full, name) =>
      Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, name) ? NAMED_ENTITIES[name] : full
    );
}

function unwrapCdata(raw = '') {
  return String(raw)
    .replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/i, '$1')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1');
}

export function stripHtml(raw = '') {
  const withoutComments = String(raw).replace(/<!--[\s\S]*?-->/g, ' ');
  const withoutScripts = withoutComments.replace(
    /<(script|style|noscript|section)[\s\S]*?<\/\1>/gi,
    ' '
  );
  const withoutTags = withoutScripts.replace(/<[^>]+>/g, ' ');
  return decodeEntities(withoutTags).replace(/\s+/g, ' ').trim();
}

function extractTagContent(block, tagNames) {
  for (const tag of tagNames) {
    const escaped = tag.replace(':', '\\:');
    const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i');
    const match = block.match(re);
    if (match) {
      const val = unwrapCdata(match[1]).trim();
      if (val) return val;
    }
  }
  return '';
}

function extractAllTagContents(block, tagName) {
  const escaped = tagName.replace(':', '\\:');
  const re = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'gi');
  const results = [];
  let match;
  while ((match = re.exec(block)) !== null) {
    const val = stripHtml(unwrapCdata(match[1]));
    if (val) results.push(val);
  }
  return results;
}

function extractAtomLink(block) {
  const relAlt = block.match(
    /<(?:atom:)?link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["'][^>]*\/?>/i
  );
  if (relAlt) return decodeEntities(relAlt[1]);
  const hrefFirst = block.match(
    /<(?:atom:)?link[^>]*href=["']([^"']+)["'][^>]*rel=["']alternate["'][^>]*\/?>/i
  );
  if (hrefFirst) return decodeEntities(hrefFirst[1]);
  const anyHref = block.match(/<(?:atom:)?link[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
  if (anyHref) return decodeEntities(anyHref[1]);
  return '';
}

function extractRssLink(block) {
  const direct = decodeEntities(extractTagContent(block, ['link']));
  if (direct && /^https?:\/\//i.test(direct.trim())) return direct.trim();
  const atomLink = extractAtomLink(block);
  if (atomLink && /^https?:\/\//i.test(atomLink.trim())) return atomLink.trim();
  const guid = decodeEntities(extractTagContent(block, ['guid']));
  if (guid && /^https?:\/\//i.test(guid.trim())) return guid.trim();
  return '';
}

function looksLikeValidImageUrl(url) {
  const clean = sanitizeHttpUrl(decodeEntities(url));
  if (!clean) return '';
  if (/(1x1|pixel|spacer|tracker|blank\.gif|favicon\.ico|logo_small)/i.test(clean)) return '';
  return clean;
}

function extractImage(block, htmlBodies) {
  const mediaMatches = Array.from(block.matchAll(/<media:content\b([^>]*)\/?>/gi));
  let bestMedia = { url: '', width: 0 };
  for (const m of mediaMatches) {
    const attrs = m[1];
    const urlMatch = attrs.match(/\burl=["']([^"']+)["']/i);
    if (!urlMatch) continue;
    const typeMatch = attrs.match(/\btype=["']([^"']+)["']/i);
    const mediumMatch = attrs.match(/\bmedium=["']([^"']+)["']/i);
    if (typeMatch && !/image/i.test(typeMatch[1])) continue;
    if (mediumMatch && /video|audio/i.test(mediumMatch[1])) continue;
    const widthMatch = attrs.match(/\bwidth=["'](\d+)["']/i);
    const w = widthMatch ? Number(widthMatch[1]) : 1;
    const candidate = looksLikeValidImageUrl(urlMatch[1]);
    if (candidate && w >= bestMedia.width) bestMedia = { url: candidate, width: w };
  }
  if (bestMedia.url) return bestMedia.url;

  const enclosureMatch = block.match(/<enclosure\b([^>]*)\/?>/i);
  if (enclosureMatch) {
    const attrs = enclosureMatch[1];
    const urlMatch = attrs.match(/\burl=["']([^"']+)["']/i);
    const typeMatch = attrs.match(/\btype=["']([^"']+)["']/i);
    if (urlMatch && (!typeMatch || /image/i.test(typeMatch[1]))) {
      const candidate = looksLikeValidImageUrl(urlMatch[1]);
      if (candidate) return candidate;
    }
  }

  const imageUrlTag = extractTagContent(block, ['imageUrl', 'imageurl']);
  if (imageUrlTag) {
    const candidate = looksLikeValidImageUrl(imageUrlTag);
    if (candidate) return candidate;
  }

  const imageTag = block.match(/<image(?:\s[^>]*)?>([\s\S]*?)<\/image>/i);
  if (imageTag) {
    const inner = unwrapCdata(imageTag[1]).trim();
    const nestedUrl = inner.match(/<url[^>]*>([\s\S]*?)<\/url>/i);
    const candidate = looksLikeValidImageUrl(nestedUrl ? unwrapCdata(nestedUrl[1]) : inner);
    if (candidate) return candidate;
  }

  const thumbMatches = Array.from(block.matchAll(/<media:thumbnail\b([^>]*)\/?>/gi));
  let bestThumb = { url: '', width: 0 };
  for (const m of thumbMatches) {
    const attrs = m[1];
    const urlMatch = attrs.match(/\burl=["']([^"']+)["']/i);
    if (!urlMatch) continue;
    const widthMatch = attrs.match(/\bwidth=["'](\d+)["']/i);
    const w = widthMatch ? Number(widthMatch[1]) : 1;
    const candidate = looksLikeValidImageUrl(urlMatch[1]);
    if (candidate && w >= bestThumb.width) bestThumb = { url: candidate, width: w };
  }
  if (bestThumb.url) {
    return bestThumb.url.replace(/\/standard\/240\//, '/standard/800/');
  }

  for (const body of htmlBodies) {
    if (!body) continue;
    const decoded = decodeEntities(body);
    const imgMatch = decoded.match(/<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/i);
    if (imgMatch) {
      const candidate = looksLikeValidImageUrl(imgMatch[1]);
      if (candidate) return candidate;
    }
  }

  return '';
}

function parseDateSafe(rawDate) {
  if (!rawDate) return null;
  const cleaned = decodeEntities(unwrapCdata(rawDate))
    .replace(/\s+/g, ' ')
    .replace(/\s+Z$/i, 'Z')
    .trim();
  if (!cleaned) return null;

  const direct = Date.parse(cleaned);
  if (!Number.isNaN(direct)) return new Date(direct);

  const dmy = cleaned.match(
    /(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:[\sT]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/
  );
  if (dmy) {
    const [, dd, mm, yyyy, hh = '00', min = '00', sec = '00'] = dmy;
    const iso = `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}T${hh.padStart(2, '0')}:${min}:${sec}+03:00`;
    const parsed = Date.parse(iso);
    if (!Number.isNaN(parsed)) return new Date(parsed);
  }
  return null;
}

// Fast deterministic non-crypto ID hash (works in Node, Workers, Browser)
function stableId(str) {
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `n_${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function parseFeedXml(xmlText, feedMeta = {}) {
  if (!xmlText || typeof xmlText !== 'string') return { title: '', items: [] };
  const isAtom = /<feed\b[^>]*>/i.test(xmlText) && !/<rss\b[^>]*>/i.test(xmlText);
  const feedTitleMatch = xmlText.match(/<title(?:\s[^>]*)?>([\s\S]*?)<\/title>/i);
  const feedTitle = feedTitleMatch ? stripHtml(unwrapCdata(feedTitleMatch[1])) : '';

  const blockRegex = isAtom
    ? /<entry\b[^>]*>([\s\S]*?)<\/entry>/gi
    : /<item\b[^>]*>([\s\S]*?)<\/item>/gi;

  const items = [];
  let match;
  while ((match = blockRegex.exec(xmlText)) !== null) {
    const block = match[1];
    const title = stripHtml(extractTagContent(block, ['title']));
    if (!title) continue;

    const rawLink = isAtom ? extractAtomLink(block) : extractRssLink(block);
    const link = sanitizeHttpUrl(rawLink);
    if (!link) continue;

    const rawDesc = extractTagContent(block, ['description', 'summary']);
    const rawContent = extractTagContent(block, ['content:encoded', 'content']);

    const cleanedDesc = stripHtml(decodeEntities(rawDesc));
    const cleanedContent = stripHtml(decodeEntities(rawContent));
    let summary = cleanedDesc || cleanedContent;

    if (summary && summary.toLowerCase() === title.toLowerCase()) {
      summary = cleanedContent && cleanedContent.toLowerCase() !== title.toLowerCase()
        ? cleanedContent
        : '';
    }
    if (summary.length > 360) {
      summary = `${summary.slice(0, 357).replace(/\s+\S*$/, '')}…`;
    }

    const rawDate = extractTagContent(block, ['pubDate', 'dc:date', 'published', 'updated']);
    const parsedDate = parseDateSafe(rawDate);
    const nowMs = Date.now();
    let publishedAt = parsedDate ? parsedDate.getTime() : nowMs;
    if (publishedAt > nowMs + 15 * 60 * 1000) publishedAt = nowMs;

    const image = extractImage(block, [rawDesc, rawContent]);
    const tags = extractAllTagContents(block, 'category').slice(0, 4);
    const author = stripHtml(extractTagContent(block, ['dc:creator', 'author']));

    items.push({
      id: stableId(`${link}|${title}|${feedMeta.source || feedTitle || 'rss'}`),
      title,
      summary,
      link,
      image,
      publishedAt,
      publishedIso: new Date(publishedAt).toISOString(),
      hasRealDate: Boolean(parsedDate),
      tags,
      author,
      source: feedMeta.source || feedTitle || 'Özel Kaynak',
      short: feedMeta.short || (feedMeta.source || feedTitle || 'RSS').slice(0, 3).toUpperCase(),
      sourceColor: feedMeta.color || '#334155',
      sourceGroup: feedMeta.group || 'ozel',
      feedId: feedMeta.id || 'custom',
      category: feedMeta.category || 'gundem',
      isFlashFeed: Boolean(feedMeta.isFlashFeed),
    });
  }

  return { title: feedTitle, items };
}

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
  const tokens = [];
  for (const w of norm.split(' ')) {
    if (w.length < 3 || TURKISH_STOPWORDS.has(w) || /^\d+$/.test(w)) continue;
    tokens.push(w);
  }
  return Array.from(new Set(tokens));
}

function jaccardSimilarity(tokensA, tokensB) {
  if (tokensA.length < 3 || tokensB.length < 3) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersect = 0;
  for (const t of setA) if (setB.has(t)) intersect += 1;
  if (intersect < 2) return 0;
  return intersect / (setA.size + setB.size - intersect);
}

function overlapCoefficient(tokensA, tokensB) {
  if (tokensA.length < 3 || tokensB.length < 3) return 0;
  const setB = new Set(tokensB);
  let intersect = 0;
  for (const t of tokensA) if (setB.has(t)) intersect += 1;
  return intersect / Math.min(tokensA.length, tokensB.length);
}

export function computeFlashMeta(item, nowMs = Date.now()) {
  const ageMin = (nowMs - item.publishedAt) / 60_000;
  if (FLASH_KEYWORD_RE.test(item.title) && ageMin <= 180) {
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
  const byKey = new Map();
  const byTitleSource = new Map();
  const urlToCanon = new Map();
  const titleToCanon = new Map();

  for (const item of rawItems) {
    const cleanUrl = item.link.replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
    const coreTitle = normalizeTr(item.title).replace(/\b(guncellendi|son dakika|canli|iste detaylar|flas)\b/g, '').replace(/\s+/g, ' ').trim();
    const titleSourceKey = `${item.source}|${coreTitle || normalizeTr(item.title)}`;
    const canonKey = urlToCanon.get(cleanUrl) || titleToCanon.get(titleSourceKey);
    const existing = canonKey ? byKey.get(canonKey) : null;
    if (!existing) {
      byKey.set(cleanUrl, item);
      urlToCanon.set(cleanUrl, cleanUrl);
      titleToCanon.set(titleSourceKey, cleanUrl);
      byTitleSource.set(titleSourceKey, cleanUrl);
      continue;
    }

    const existingScore =
      (existing.image ? 3 : 0) +
      (existing.summary.length > 60 ? 2 : 0) +
      (existing.category !== 'sondakika' ? 1 : 0);
    const newScore =
      (item.image ? 3 : 0) +
      (item.summary.length > 60 ? 2 : 0) +
      (item.category !== 'sondakika' ? 1 : 0);

    const winner = newScore > existingScore ? { ...item } : { ...existing };
    winner.isFlashFeed = existing.isFlashFeed || item.isFlashFeed;
    winner.categories = Array.from(
      new Set([...(existing.categories || [existing.category]), ...(item.categories || [item.category])])
    );
    if (!winner.image) winner.image = existing.image || item.image;
    if (!winner.summary) winner.summary = existing.summary || item.summary;
    if (winner.category === 'sondakika') {
      const specificCat = [existing.category, item.category].find((c) => c && c !== 'sondakika');
      if (specificCat) winner.category = specificCat;
    }
    byKey.set(canonKey, winner);
    urlToCanon.set(cleanUrl, canonKey);
    titleToCanon.set(titleSourceKey, canonKey);
  }

  return Array.from(byKey.values()).map((a) => ({
    ...a,
    categories: a.categories || [a.category],
  }));
}

export function clusterArticles(articles) {
  const indexed = articles.map((a) => ({ article: a, tokens: extractTokens(a.title) }));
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

    for (const tok of base.tokens) {
      const bucket = inverted.get(tok);
      if (!bucket || bucket.length > 80) continue;
      for (const j of bucket) {
        if (j <= i || assigned[j] !== -1) continue;
        candidateCounts.set(j, (candidateCounts.get(j) || 0) + 1);
      }
    }

    for (const [j, shared] of candidateCounts.entries()) {
      if (shared < 3) continue;
      const other = indexed[j];
      if (Math.abs(base.article.publishedAt - other.article.publishedAt) > 24 * 60 * 60 * 1000) {
        continue;
      }
      const jac = jaccardSimilarity(base.tokens, other.tokens);
      const ov = overlapCoefficient(base.tokens, other.tokens);
      if (jac >= 0.42 || (shared >= 4 && ov >= 0.62)) {
        assigned[j] = clusterIdx;
        members.push(other.article);
      }
    }
    clusters.push(members);
  }

  const results = [];
  for (const members of clusters) {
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
    const seenSources = new Set([lead.source]);
    const related = [];
    for (const m of members) {
      if (m.id === lead.id || seenSources.has(m.source)) continue;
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
    });
  }

  results.sort((a, b) => b.publishedAt - a.publishedAt);
  return results;
}

export function buildCounts(items) {
  const counts = {
    tumu: items.length,
    sondakika: items.filter((a) => a.isFlash).length,
    gundem: 0,
    ekonomi: 0,
    dunya: 0,
    teknoloji: 0,
    spor: 0,
    saglik: 0,
    kultur: 0,
  };
  for (const a of items) {
    for (const c of a.categories || [a.category]) {
      if (c !== 'sondakika' && c !== 'tumu' && counts[c] != null) counts[c] += 1;
    }
  }
  return counts;
}

export function processRawItems(rawItems, nowMs = Date.now(), maxItems = 1800) {
  const deduped = deduplicateArticles(rawItems).map((item) => ({
    ...item,
    ...computeFlashMeta(item, nowMs),
  }));
  deduped.sort((a, b) => b.publishedAt - a.publishedAt);
  const trimmed = deduped.slice(0, maxItems);
  const clustered = clusterArticles(trimmed);
  return { flat: trimmed, clustered, counts: buildCounts(clustered) };
}

const TREND_STOPWORDS = new Set([
  ...TURKISH_STOPWORDS,
  'aciklama', 'aciklamasi', 'ilk', 'buyuk', 'yuzde', 'milyar', 'milyon', 'tl',
  'basladi', 'tamamlandi', 'geldi', 'dikkat', 'iste', 'neler', 'nerede', 'ne',
  'zaman', 'kac', 'hangisi', 'neden', 'kim', 'belli', 'ortalik', 'savas', 'yıl',
  'yil', 'yili', 'yilin', 'yeni', 'eski', 'olan', 'olacak', 'oldu', 'edildi',
  'yapilan', 'yapti', 'iliskin', 'hakkinda', 'yonelik', 'sonrasi', 'oncesi',
  'gore', 'karsi', 'aralik', 'ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran',
  'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', '2025', '2026', '2027',
  'resmi', 'kritik', 'onemli', 'karar', 'karari', 'uyari', 'uyarisi', 'mesaji',
  'video', 'foto', 'detay', 'detaylar', 'detaylari', 'ozel', 'transfer',
]);

export function extractTrendingTopics(articles = [], limit = 10) {
  const freq = new Map();
  const display = new Map();

  for (const a of articles.slice(0, 500)) {
    const rawWords = String(a.title || '')
      .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
      .split(/\s+/)
      .filter(Boolean);
    const seenInTitle = new Set();

    for (const raw of rawWords) {
      const cleaned = raw.replace(/['’].*$/, '').trim();
      if (cleaned.length < 4) continue;
      const norm = normalizeTr(cleaned);
      if (!norm || norm.length < 4 || /^\d+$/.test(norm)) continue;
      if (TREND_STOPWORDS.has(norm) || seenInTitle.has(norm)) continue;
      seenInTitle.add(norm);
      freq.set(norm, (freq.get(norm) || 0) + 1);
      if (!display.has(norm) || /^[A-ZÇĞİÖŞÜ]/.test(cleaned)) {
        display.set(norm, cleaned);
      }
    }
  }

  return Array.from(freq.entries())
    .filter(([, count]) => count >= 4)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([norm, count]) => ({
      term: display.get(norm) || norm,
      count,
    }));
}
