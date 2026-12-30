import { safeEdgeFetch } from './safeUrl.js';
import { WEATHER_CITIES } from './weather.js';

function getAsciiCity(cityId) {
  const map = {
    istanbul: 'Istanbul',
    ankara: 'Ankara',
    izmir: 'Izmir',
    bursa: 'Bursa',
    antalya: 'Antalya',
    adana: 'Adana',
    gaziantep: 'Gaziantep',
    konya: 'Konya',
    trabzon: 'Trabzon',
    diyarbakir: 'Diyarbakir',
    kayseri: 'Kayseri',
    eskisehir: 'Eskisehir',
    samsun: 'Samsun',
    mersin: 'Mersin',
  };
  return map[cityId] || 'Istanbul';
}

function getNextMonthlyDate(targetDay) {
  const now = new Date();
  let y = now.getFullYear();
  let m = now.getMonth();
  let candidate = new Date(y, m, targetDay, 10, 0, 0);
  if (candidate.getTime() < now.getTime()) {
    m += 1;
    if (m > 11) { m = 0; y += 1; }
    candidate = new Date(y, m, targetDay, 10, 0, 0);
  }
  // Shift weekend to Monday (official Turkish release convention)
  const dow = candidate.getDay();
  if (dow === 6) candidate.setDate(candidate.getDate() + 2);
  if (dow === 0) candidate.setDate(candidate.getDate() + 1);
  return candidate.toISOString();
}

function getFirstFriday() {
  const now = new Date();
  const findFor = (year, month) => {
    const d = new Date(year, month, 1, 16, 30, 0);
    while (d.getDay() !== 5) d.setDate(d.getDate() + 1);
    return d;
  };
  let d = findFor(now.getFullYear(), now.getMonth());
  if (d.getTime() < now.getTime()) {
    const nm = now.getMonth() + 1;
    d = findFor(nm > 11 ? now.getFullYear() + 1 : now.getFullYear(), nm % 12);
  }
  return d.toISOString();
}

export async function fetchMorningInfo(cityId = 'istanbul') {
  const safeId = Object.prototype.hasOwnProperty.call(WEATHER_CITIES, cityId) ? cityId : 'istanbul';
  const asciiCity = getAsciiCity(safeId);
  const year = new Date().getFullYear();
  const nextYear = year + 1;

  const [prayerRes, hol1Res, hol2Res] = await Promise.allSettled([
    safeEdgeFetch(
      `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(asciiCity)}&country=Turkey&method=13`,
      { timeoutMs: 5500, maxBytes: 64 * 1024 }
    ),
    safeEdgeFetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/TR`, {
      timeoutMs: 5500,
      maxBytes: 64 * 1024,
    }),
    safeEdgeFetch(`https://date.nager.at/api/v3/PublicHolidays/${nextYear}/TR`, {
      timeoutMs: 5500,
      maxBytes: 64 * 1024,
    }),
  ]);

  let prayerTimes = null;
  if (prayerRes.status === 'fulfilled' && prayerRes.value.ok) {
    try {
      const t = JSON.parse(prayerRes.value.text)?.data?.timings;
      if (t) {
        prayerTimes = {
          city: WEATHER_CITIES[safeId].name,
          imsak: String(t.Fajr || '').slice(0, 5),
          gunes: String(t.Sunrise || '').slice(0, 5),
          ogle: String(t.Dhuhr || '').slice(0, 5),
          ikindi: String(t.Asr || '').slice(0, 5),
          aksam: String(t.Maghrib || '').slice(0, 5),
          yatsi: String(t.Isha || '').slice(0, 5),
        };
      }
    } catch {
      prayerTimes = null;
    }
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const rawHolidays = [];
  for (const hr of [hol1Res, hol2Res]) {
    if (hr.status === 'fulfilled' && hr.value.ok) {
      try {
        const list = JSON.parse(hr.value.text);
        if (Array.isArray(list)) rawHolidays.push(...list);
      } catch {
        // ignore
      }
    }
  }

  const upcomingHolidays = rawHolidays
    .filter((h) => h.date >= todayIso)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5)
    .map((h) => ({
      date: h.date,
      name: h.localName || h.name,
    }));

  const econCalendar = [
    {
      id: 'tuik-enflasyon',
      title: 'TÜİK Aylık Enflasyon (Tahmini Takvim)',
      date: getNextMonthlyDate(3),
      note: 'Her ayın 3. günü (hafta sonuysa ilk iş günü) 10:00',
      url: 'https://data.tuik.gov.tr',
    },
    {
      id: 'abd-nfp',
      title: 'ABD Tarım Dışı İstihdam (Periyodik)',
      date: getFirstFriday(),
      note: 'Her ayın ilk Cuması 16:30 TSİ',
      url: 'https://www.bls.gov/ces/',
    },
    {
      id: 'tcmb-ppk',
      title: 'TCMB PPK Faiz Kararı Takvimi',
      date: null,
      note: 'Resmi PPK toplantı takvimi ve duyurular',
      url: 'https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/Temel+Faaliyetler/Para+Politikasi/PPK/',
    },
  ];

  return {
    cityId: safeId,
    city: WEATHER_CITIES[safeId].name,
    prayerTimes,
    upcomingHolidays,
    econCalendar,
    updatedAt: new Date().toISOString(),
  };
}
