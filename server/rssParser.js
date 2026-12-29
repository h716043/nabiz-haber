import crypto from 'node:crypto';
import { sanitizeHttpUrl } from './security.js';

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  sbquo: '‚',
  ldquo: '“',
  rdquo: '”',
  bdquo: '„',
  hellip: '…',
  copy: '©',
  reg: '®',
  trade: '™',
  deg: '°',
  plusmn: '±',
  times: '×',
  euro: '€',
  pound: '£',
  yen: '¥',
  cent: '¢',
  laquo: '«',
  raquo: '»',
  bull: '•',
  middot: '·',
  ouml: 'ö',
  Ouml: 'Ö',
  uuml: 'ü',
  Uuml: 'Ü',
  ccedil: 'ç',
  Ccedil: 'Ç',
  scedil: 'ş',
  Scedil: 'Ş',
  gbreve: 'ğ',
  Gbreve: 'Ğ',
  imath: 'ı',
  Idot: 'İ',
  acirc: 'â',
  Acirc: 'Â',
  icirc: 'î',
  Icirc: 'Î',
  ucirc: 'û',
  Ucirc: 'Û',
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

function extractRssLink(block) {
  const direct = decodeEntities(extractTagContent(block, ['link']));
  if (direct && /^https?:\/\//i.test(direct.trim())) return direct.trim();
  const atomLink = extractAtomLink(block);
  if (atomLink && /^https?:\/\//i.test(atomLink.trim())) return atomLink.trim();
  const guid = decodeEntities(extractTagContent(block, ['guid']));
  if (guid && /^https?:\/\//i.test(guid.trim())) return guid.trim();
  return '';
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

function looksLikeValidImageUrl(url) {
  const clean = sanitizeHttpUrl(decodeEntities(url));
  if (!clean) return '';
  if (/(1x1|pixel|spacer|tracker|blank\.gif|favicon\.ico|logo_small)/i.test(clean)) return '';
  return clean;
}

function extractImage(block, htmlBodies) {
  // 1. Direct media:content (prefer highest width or image type)
  const mediaMatches = Array.from(
    block.matchAll(/<media:content\b([^>]*)\/?>/gi)
  );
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
    if (candidate && w >= bestMedia.width) {
      bestMedia = { url: candidate, width: w };
    }
  }
  if (bestMedia.url) return bestMedia.url;

  // 2. enclosure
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

  // 3. TRT <imageUrl>...</imageUrl>
  const imageUrlTag = extractTagContent(block, ['imageUrl', 'imageurl']);
  if (imageUrlTag) {
    const candidate = looksLikeValidImageUrl(imageUrlTag);
    if (candidate) return candidate;
  }

  // 4. AA / Haberturk <image>https://...</image> or <image><url>...</url></image>
  const imageTag = block.match(/<image(?:\s[^>]*)?>([\s\S]*?)<\/image>/i);
  if (imageTag) {
    const inner = unwrapCdata(imageTag[1]).trim();
    const nestedUrl = inner.match(/<url[^>]*>([\s\S]*?)<\/url>/i);
    const candidate = looksLikeValidImageUrl(nestedUrl ? unwrapCdata(nestedUrl[1]) : inner);
    if (candidate) return candidate;
  }

  // 5. media:thumbnail (prefer largest width)
  const thumbMatches = Array.from(block.matchAll(/<media:thumbnail\b([^>]*)\/?>/gi));
  let bestThumb = { url: '', width: 0 };
  for (const m of thumbMatches) {
    const attrs = m[1];
    const urlMatch = attrs.match(/\burl=["']([^"']+)["']/i);
    if (!urlMatch) continue;
    const widthMatch = attrs.match(/\bwidth=["'](\d+)["']/i);
    const w = widthMatch ? Number(widthMatch[1]) : 1;
    const candidate = looksLikeValidImageUrl(urlMatch[1]);
    if (candidate && w >= bestThumb.width) {
      bestThumb = { url: candidate, width: w };
    }
  }
  if (bestThumb.url) {
    // Upgrade BBC small standard thumbnails cleanly when pattern matches
    return bestThumb.url.replace(/\/standard\/240\//, '/standard/800/');
  }

  // 6. Embedded <img src="..."> inside description / content:encoded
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

  // Common Turkish / DD.MM.YYYY HH:mm(:ss) format fallback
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

function makeItemId(link, title, source) {
  const hash = crypto
    .createHash('sha1')
    .update(`${link || ''}|${title}|${source}`)
    .digest('hex')
    .slice(0, 14);
  return `n_${hash}`;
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

    const rawTitle = extractTagContent(block, ['title']);
    const title = stripHtml(rawTitle);
    if (!title) continue;

    const rawLink = isAtom ? extractAtomLink(block) : extractRssLink(block);
    const link = sanitizeHttpUrl(rawLink);
    if (!link) continue;

    const rawDesc = extractTagContent(block, ['description', 'summary']);
    const rawContent = extractTagContent(block, ['content:encoded', 'content']);

    // Check double-encoded HTML inside description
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

    const rawDate = extractTagContent(block, [
      'pubDate',
      'dc:date',
      'published',
      'updated',
    ]);
    const parsedDate = parseDateSafe(rawDate);
    const nowMs = Date.now();
    // Clamp absurd future timestamps slightly (> 15 min in future -> treat as now)
    let publishedAt = parsedDate ? parsedDate.getTime() : nowMs;
    if (publishedAt > nowMs + 15 * 60 * 1000) publishedAt = nowMs;

    const image = extractImage(block, [rawDesc, rawContent]);
    const tags = extractAllTagContents(block, 'category').slice(0, 4);
    const author = stripHtml(extractTagContent(block, ['dc:creator', 'author']));

    items.push({
      id: makeItemId(link, title, feedMeta.source || feedTitle || 'rss'),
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
