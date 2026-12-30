import { safeEdgeFetch, sanitizeHttpUrl } from './safeUrl.js';
import { decodeEntities, normalizeTr } from './newsCore.js';

function classifyOfficialItem(title = '') {
  const n = normalizeTr(title);
  if (n.includes('atama') || n.includes('gorevden alma')) return 'Atama';
  if (n.includes('yonetmelik') || n.includes('yonetmeligi')) return 'Yönetmelik';
  if (n.includes('teblig')) return 'Tebliğ';
  if (n.includes('cumhurbaskani karari') || n.includes('karari') || n.includes('kararlar')) return 'Karar';
  if (n.includes('kanun')) return 'Kanun';
  if (n.includes('vergi') || n.includes('harclar') || n.includes('tarife') || n.includes('ucret')) return 'Vergi / Tarife';
  if (n.includes('ilan') || n.includes('ihale') || n.includes('yargi')) return 'İlan';
  return 'Genel';
}

export async function fetchResmiGazete() {
  try {
    const res = await safeEdgeFetch('https://www.resmigazete.gov.tr/', {
      timeoutMs: 7000,
      maxBytes: 512 * 1024,
      headers: {
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
        'Accept-Language': 'tr-TR,tr;q=0.9',
      },
    });
    if (!res.ok) {
      return {
        items: [],
        pdfUrl: 'https://www.resmigazete.gov.tr/',
        tbmmUrl: 'https://www.tbmm.gov.tr/yasama/kanun-teklifleri',
        error: `Resmi Gazete yanıt vermedi (HTTP ${res.status})`,
        updatedAt: new Date().toISOString(),
      };
    }

    const html = res.text;
    const issueMatch = html.match(/(\d{1,2}\s+(?:Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)\s+\d{4})[^<]{0,60}?Sayı\s*:\s*(\d+)/i);
    const pdfMatch = html.match(/href="([^"]*eskiler\/\d{4}\/\d{2}\/\d{8}\.pdf)"/i);

    const items = [];
    const seen = new Set();
    const linkRe = /<a[^>]+href="([^"]*eskiler\/[^"]+\.(?:htm|html|pdf))"[^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = linkRe.exec(html)) !== null && items.length < 30) {
      const rawHref = m[1];
      const rawText = decodeEntities(m[2].replace(/<[^>]+>/g, ' '))
        .replace(/^[\s–—-]+/, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!rawText || rawText.length < 14 || /^pdf\s+görüntüle$/i.test(rawText)) continue;
      let absUrl = '';
      try {
        absUrl = sanitizeHttpUrl(new URL(rawHref, 'https://www.resmigazete.gov.tr/').toString());
      } catch {
        continue;
      }
      if (!absUrl || seen.has(absUrl)) continue;
      seen.add(absUrl);
      items.push({
        id: absUrl,
        title: rawText.slice(0, 240),
        url: absUrl,
        category: classifyOfficialItem(rawText),
        isPdf: absUrl.toLowerCase().endsWith('.pdf'),
      });
    }

    return {
      issueLabel: issueMatch ? `${issueMatch[1]} · Sayı: ${issueMatch[2]}` : '',
      pdfUrl: pdfMatch
        ? sanitizeHttpUrl(new URL(pdfMatch[1], 'https://www.resmigazete.gov.tr/').toString())
        : 'https://www.resmigazete.gov.tr/',
      tbmmUrl: 'https://www.tbmm.gov.tr/yasama/kanun-teklifleri',
      items,
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    return {
      items: [],
      pdfUrl: 'https://www.resmigazete.gov.tr/',
      tbmmUrl: 'https://www.tbmm.gov.tr/yasama/kanun-teklifleri',
      error: err?.message || 'Resmi Gazete alınamadı.',
      updatedAt: new Date().toISOString(),
    };
  }
}
