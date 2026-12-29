import { safeFetch } from './security.js';

const CACHE_TTL_MS = 60_000;
let cachedMarkets = null;
let lastFetchAt = 0;
let inFlight = null;

function parseTrNumber(str) {
  if (typeof str === 'number') return str;
  if (!str || typeof str !== 'string') return null;
  const cleaned = str
    .replace(/[$₺€£%\s]/g, '')
    .replace(/\./g, '')
    .replace(',', '.');
  const val = Number(cleaned);
  return Number.isFinite(val) ? val : null;
}

function parseTcmbXml(xml) {
  const items = [];
  for (const code of ['USD', 'EUR', 'GBP']) {
    const re = new RegExp(
      `<Currency[^>]*CurrencyCode="${code}"[^>]*>([\\s\\S]*?)<\\/Currency>`,
      'i'
    );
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

async function fetchTruncgil() {
  const res = await safeFetch('https://finans.truncgil.com/today.json', {
    timeoutMs: 6000,
    maxBytes: 512 * 1024,
  });
  if (!res.ok) throw new Error(`Truncgil HTTP ${res.status}`);
  const data = JSON.parse(res.text);
  const specs = [
    { key: 'USD', id: 'USD', symbol: 'USD/TRY', label: 'Dolar', unit: '₺', decimals: 2 },
    { key: 'EUR', id: 'EUR', symbol: 'EUR/TRY', label: 'Euro', unit: '₺', decimals: 2 },
    { key: 'GBP', id: 'GBP', symbol: 'GBP/TRY', label: 'Sterlin', unit: '₺', decimals: 2 },
    { key: 'gram-altin', id: 'GAU', symbol: 'G.Altın', label: 'Gram Altın', unit: '₺', decimals: 0 },
    { key: 'ceyrek-altin', id: 'CEYREK', symbol: 'Çeyrek', label: 'Çeyrek Altın', unit: '₺', decimals: 0 },
    { key: 'ons', id: 'XAU', symbol: 'Ons', label: 'Ons Altın', unit: '$', decimals: 0 },
    { key: 'gumus', id: 'XAG', symbol: 'Gümüş', label: 'Gümüş (Gr)', unit: '₺', decimals: 2 },
  ];

  const items = [];
  for (const s of specs) {
    const entry = data[s.key];
    if (!entry) continue;
    const price = parseTrNumber(entry['Satış'] ?? entry['Alış']);
    const change = parseTrNumber(entry['Değişim']);
    if (price == null || price <= 0) continue;
    items.push({
      id: s.id,
      symbol: s.symbol,
      label: s.label,
      price,
      change,
      unit: s.unit,
      decimals: s.decimals,
      provider: 'Piyasa',
    });
  }
  return { items, updateDate: data.Update_Date || null };
}

async function fetchCrypto() {
  const res = await safeFetch(
    'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd,try&include_24hr_change=true',
    { timeoutMs: 6000, maxBytes: 128 * 1024 }
  );
  if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status}`);
  const data = JSON.parse(res.text);
  const items = [];
  if (data.bitcoin?.usd) {
    items.push({
      id: 'BTC',
      symbol: 'BTC/USD',
      label: 'Bitcoin',
      price: data.bitcoin.usd,
      change: Number.isFinite(data.bitcoin.usd_24h_change) ? data.bitcoin.usd_24h_change : null,
      unit: '$',
      decimals: 0,
      provider: 'CoinGecko',
    });
  }
  if (data.ethereum?.usd) {
    items.push({
      id: 'ETH',
      symbol: 'ETH/USD',
      label: 'Ethereum',
      price: data.ethereum.usd,
      change: Number.isFinite(data.ethereum.usd_24h_change) ? data.ethereum.usd_24h_change : null,
      unit: '$',
      decimals: 0,
      provider: 'CoinGecko',
    });
  }
  return items;
}

async function fetchTcmbFallback() {
  const res = await safeFetch('https://www.tcmb.gov.tr/kurlar/today.xml', {
    timeoutMs: 6000,
    maxBytes: 256 * 1024,
  });
  if (!res.ok) throw new Error(`TCMB HTTP ${res.status}`);
  return parseTcmbXml(res.text);
}

async function loadMarkets() {
  const [truncgilRes, cryptoRes] = await Promise.allSettled([
    fetchTruncgil(),
    fetchCrypto(),
  ]);

  let items = [];
  const sources = [];
  let providerDate = null;

  if (truncgilRes.status === 'fulfilled' && truncgilRes.value.items.length > 0) {
    items.push(...truncgilRes.value.items);
    sources.push('Truncgil Finans');
    providerDate = truncgilRes.value.updateDate;
  } else {
    try {
      const tcmbItems = await fetchTcmbFallback();
      if (tcmbItems.length > 0) {
        items.push(...tcmbItems);
        sources.push('TCMB');
      }
    } catch {
      // leave empty gracefully
    }
  }

  if (cryptoRes.status === 'fulfilled' && cryptoRes.value.length > 0) {
    items.push(...cryptoRes.value);
    sources.push('CoinGecko');
  }

  if (items.length === 0 && cachedMarkets) {
    return { ...cachedMarkets, isStale: true };
  }

  const payload = {
    items,
    sources,
    providerDate,
    updatedAt: new Date().toISOString(),
    isStale: false,
  };

  cachedMarkets = payload;
  lastFetchAt = Date.now();
  return payload;
}

export async function getMarkets({ force = false } = {}) {
  if (!force && cachedMarkets && Date.now() - lastFetchAt < CACHE_TTL_MS) {
    return cachedMarkets;
  }
  if (!inFlight) {
    inFlight = loadMarkets().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}
