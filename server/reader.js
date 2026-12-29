import * as cheerio from 'cheerio';
import { safeFetch, sanitizeHttpUrl } from './security.js';

const ARTICLE_CACHE = new Map();
const ARTICLE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 120;

const REMOVE_SELECTORS = [
  'script',
  'style',
  'noscript',
  'iframe',
  'svg',
  'form',
  'button',
  'input',
  'nav',
  'header',
  'footer',
  'aside',
  'figure figcaption',
  '.advertisement',
  '.ads',
  '.ad-container',
  '.related',
  '.related-news',
  '.related-articles',
  '.share',
  '.social-share',
  '.comments',
  '.comment-section',
  '.newsletter',
  '.breadcrumb',
  '.tags',
  '.cookie',
  '.modal',
  '[aria-hidden="true"]',
  '[role="navigation"]',
  '[role="banner"]',
  '[role="complementary"]',
].join(',');

const CONTENT_CANDIDATES = [
  '[itemprop="articleBody"]',
  'article .article-body',
  'article .article-content',
  '.news-detail-text',
  '.news-content',
  '.haber-metni',
  '.haber-icerik',
  '.story-body',
  '.entry-content',
  '.post-content',
  '.article-text',
  '.content-text',
  '.detail-content',
  'main article',
  'article',
  'main',
];

const NOISE_LINE_RE =
  /^(paylaş|abone ol|bizi takip|haberlerimizi\s+google|google['’]?da\s+takip|yorum yap|ilgili haberler|son dakika haberleri|reklam|etiketler|çerez politikası|google news|whatsapp|facebook|twitter|telegram|haberleri\s+takip\s+et)/i;

function resolveImg($el, baseUrl) {
  const src =
    $el.attr('content') ||
    $el.attr('data-src') ||
    $el.attr('data-original') ||
    $el.attr('src') ||
    '';
  if (!src) return '';
  try {
    return sanitizeHttpUrl(new URL(src, baseUrl).toString());
  } catch {
    return '';
  }
}

export function extractArticleFromHtml(html, baseUrl) {
  const $ = cheerio.load(html);

  const title = (
    $('meta[property="og:title"]').attr('content') ||
    $('h1').first().text() ||
    $('title').text() ||
    ''
  )
    .replace(/\s+/g, ' ')
    .trim();

  const description = (
    $('meta[property="og:description"]').attr('content') ||
    $('meta[name="description"]').attr('content') ||
    ''
  )
    .replace(/\s+/g, ' ')
    .trim();

  const image = resolveImg(
    $('meta[property="og:image"], meta[name="twitter:image"]').first(),
    baseUrl
  );

  const author = (
    $('meta[name="author"]').attr('content') ||
    $('[rel="author"]').first().text() ||
    $('[itemprop="author"]').first().text() ||
    ''
  )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);

  const publishedTime =
    $('meta[property="article:published_time"]').attr('content') ||
    $('time[datetime]').first().attr('datetime') ||
    '';

  $(REMOVE_SELECTORS).remove();

  // Score candidate containers by paragraph text density
  let bestContainer = null;
  let bestScore = 0;

  for (const selector of CONTENT_CANDIDATES) {
    $(selector).each((_, el) => {
      const $el = $(el);
      let textLen = 0;
      let pCount = 0;
      $el.find('p').each((__, p) => {
        const t = $(p).text().replace(/\s+/g, ' ').trim();
        if (t.length >= 40) {
          textLen += t.length;
          pCount += 1;
        }
      });
      const score = textLen + pCount * 60;
      if (score > bestScore) {
        bestScore = score;
        bestContainer = $el;
      }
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

    // Avoid copyright/footer boilerplate
    if (/©|\btüm hakları saklıdır\b|\bizinsiz kullanılamaz\b|\bkaynak gösterilerek\b/i.test(text)) {
      return;
    }

    const key = text.slice(0, 120).toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);

    blocks.push({ type: tag, text });
  });

  // Cap article length reasonably
  const finalBlocks = blocks.slice(0, 90);
  const wordCount = finalBlocks.reduce((acc, b) => acc + b.text.split(/\s+/).length, 0);
  const readingMinutes = Math.max(1, Math.round(wordCount / 210));

  return {
    title,
    description,
    image,
    author,
    publishedTime,
    blocks: finalBlocks,
    wordCount,
    readingMinutes,
    sourceUrl: baseUrl,
    extractedOk: finalBlocks.length >= 2 && wordCount >= 40,
  };
}

export async function fetchReadableArticle(rawUrl) {
  const cached = ARTICLE_CACHE.get(rawUrl);
  if (cached && Date.now() - cached.ts < ARTICLE_TTL_MS) {
    return cached.data;
  }

  const res = await safeFetch(rawUrl, {
    timeoutMs: 9000,
    maxBytes: 2.5 * 1024 * 1024,
    headers: {
      Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
      'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.6',
    },
  });

  if (!res.ok) {
    throw new Error(`Kaynak sayfa yanıt vermedi (HTTP ${res.status}).`);
  }

  if (!/(text\/html|application\/xhtml\+xml)/i.test(res.contentType)) {
    throw new Error('Bu bağlantı okunabilir bir haber sayfası değil.');
  }

  const data = extractArticleFromHtml(res.text, res.url);

  if (ARTICLE_CACHE.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ARTICLE_CACHE.keys().next().value;
    ARTICLE_CACHE.delete(oldestKey);
  }
  ARTICLE_CACHE.set(rawUrl, { ts: Date.now(), data });

  return data;
}
