import { normalizeTr } from './newsCore.js';

const FUEL_KEYWORDS = ['benzin', 'motorin', 'mazot', 'lpg', 'otogaz', 'akaryakit'];
const FUEL_ACTION = ['zam', 'indirim', 'fiyat', 'pompa', 'litresine', 'litre', 'brent', 'tabela'];

const WEATHER_SEVERITY_PATTERNS = [
  { level: 'red', label: 'Kırmızı Kod', re: /kirmizi\s+kod/ },
  { level: 'orange', label: 'Turuncu Kod', re: /turuncu\s+kod/ },
  { level: 'yellow', label: 'Sarı Kod', re: /sari\s+kod/ },
];
const WEATHER_TERMS = [
  'meteoroloji', 'mgm', 'kuvvetli yagis', 'saganak', 'firtina', 'kar yagisi',
  'buzlanma', 'sel uyarisi', 'lodos', 'cig tehlikesi', 'siddetli ruzgar', 'hortum',
];

export function extractLiveAlerts(articles = [], nowMs = Date.now()) {
  const maxAgeMs = 36 * 3600_000;
  const fuel = [];
  const weather = [];
  const seenFuel = new Set();
  const seenWeather = new Set();

  for (const a of articles) {
    if (!a || !a.title) continue;
    if (a.publishedAt && nowMs - a.publishedAt > maxAgeMs) continue;
    const norm = normalizeTr(`${a.title} ${a.summary || ''}`);
    const titleNorm = normalizeTr(a.title);

    // Fuel price changes (require fuel noun + price/action term in title to keep high signal)
    const hasFuel = FUEL_KEYWORDS.some((k) => titleNorm.includes(k));
    const hasFuelAction = FUEL_ACTION.some((k) => titleNorm.includes(k));
    if (hasFuel && hasFuelAction && fuel.length < 6) {
      const key = titleNorm.slice(0, 48);
      if (!seenFuel.has(key)) {
        seenFuel.add(key);
        const dir = titleNorm.includes('indirim')
          ? 'down'
          : titleNorm.includes('zam') || titleNorm.includes('artis')
          ? 'up'
          : 'info';
        fuel.push({
          id: a.id,
          title: a.title,
          source: a.source,
          link: a.link,
          publishedAt: a.publishedAt,
          direction: dir,
        });
      }
    }

    // MGM / severe weather warnings
    const sevMatch = WEATHER_SEVERITY_PATTERNS.find((p) => p.re.test(norm));
    const hasWeatherWarn =
      Boolean(sevMatch) ||
      (titleNorm.includes('uyari') && WEATHER_TERMS.some((k) => titleNorm.includes(k))) ||
      (norm.includes('meteoroloji') && titleNorm.includes('alarm'));
    if (hasWeatherWarn && weather.length < 6) {
      const key = titleNorm.slice(0, 48);
      if (!seenWeather.has(key)) {
        seenWeather.add(key);
        weather.push({
          id: a.id,
          title: a.title,
          source: a.source,
          link: a.link,
          publishedAt: a.publishedAt,
          level: sevMatch?.level || 'yellow',
          levelLabel: sevMatch?.label || 'Meteoroloji Uyarısı',
        });
      }
    }
  }

  return {
    fuel,
    weather,
    mgmUrl: 'https://www.mgm.gov.tr/tahmin/uyari-goster.aspx',
    epdkUrl: 'https://www.epdk.gov.tr/Detay/Icerik/3-0-104/akaryakit-fiyatlari',
    updatedAt: new Date(nowMs).toISOString(),
  };
}
