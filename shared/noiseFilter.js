import { normalizeTr } from './newsCore.js';

const OFFICIAL_NOTICE_RE =
  /(asliye\s+hukuk|asliye\s+ticaret|asliye\s+ceza|sulh\s+hukuk|agir\s+ceza|icra\s+dairesi|belediye\s+baskanligi|tapu\s+mudurlugu|resmi\s+ilan|ihale\s+ilani|ilanen\s+tebligat|gaiplik\s+ilani|satis\s+ilani|vergi\s+dairesi\s+baskanligi|mahkemesi)/;

const SEO_SPAM_RE =
  /(duali\s+ve\s+dini|cuma\s+mesajlari|yeni\s+yil\s+mesajlari|kandil\s+mesajlari|bayram\s+mesajlari|gunaydin\s+mesajlari|resimli\s+mesajlar|ayetli\s+ve\s+hadisli|anlamli\s+sozler|ruya\s+tabiri|ruyada\s+.+\s+gormek|gunluk\s+burc|burc\s+yorumlari|hangi\s+kanalda|saat\s+kacta\s+baslayacak|ne\s+zaman\s+cekildi|kac\s+para|ne\s+kadar\s+kazandi)/;

const CLICKBAIT_RE =
  /(sok\s+karar|sok\s+gelisme|sok\s+iddia|flas\s+iddia|iste\s+o\s+isim|iste\s+yeni\s+fiyatlar|iste\s+detaylar|herkes\s+sasti|herkesi\s+sasirtti|merak\s+konusu\s+oldu|akilalmaz|yok\s+artik|gozler\s+o\s+tarihe|belli\s+oldu|aciklandi\s+mi|ne\s+zaman\s+yatacak)/;

export function analyzeNoise(article) {
  const title = String(article?.title || '');
  const summary = String(article?.summary || '');
  const normTitle = normalizeTr(title);
  const normAll = normalizeTr(`${title} ${summary}`);

  const letters = title.replace(/[^A-Za-zÇĞİÖŞÜçğıöşü]/g, '');
  const upperLetters = title.replace(/[^A-ZÇĞİÖŞÜ]/g, '');
  const isAllCaps = letters.length >= 12 && upperLetters.length / letters.length >= 0.9;

  if (
    OFFICIAL_NOTICE_RE.test(normAll) ||
    (isAllCaps && /(mahkeme|belediye|baskanligi|mudurlugu|ilan)/.test(normTitle))
  ) {
    return { isNoise: true, type: 'ilan', label: 'Resmi İlan', clickbaitScore: 85 };
  }

  if (SEO_SPAM_RE.test(normTitle)) {
    return { isNoise: true, type: 'seo', label: 'SEO / Liste', clickbaitScore: 78 };
  }

  let clickbaitScore = 0;
  const exclamations = (title.match(/!/g) || []).length;
  const questions = (title.match(/\?/g) || []).length;
  if (CLICKBAIT_RE.test(normTitle)) clickbaitScore += 45;
  if (exclamations >= 1) clickbaitScore += Math.min(25, exclamations * 15);
  if (questions >= 2) clickbaitScore += 25;
  if (isAllCaps) clickbaitScore += 20;
  if (/\.{3}$/.test(title.trim())) clickbaitScore += 15;

  if (clickbaitScore >= 60) {
    return { isNoise: true, type: 'clickbait', label: 'Tık Tuzağı', clickbaitScore: Math.min(100, clickbaitScore) };
  }

  return { isNoise: false, type: null, label: null, clickbaitScore: Math.min(100, clickbaitScore) };
}
