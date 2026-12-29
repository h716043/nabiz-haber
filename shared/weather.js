import { safeEdgeFetch } from './safeUrl.js';

export const WEATHER_CITIES = {
  istanbul: { name: 'İstanbul', lat: 41.0082, lon: 28.9784 },
  ankara: { name: 'Ankara', lat: 39.9334, lon: 32.8597 },
  izmir: { name: 'İzmir', lat: 38.4237, lon: 27.1428 },
  bursa: { name: 'Bursa', lat: 40.1885, lon: 29.061 },
  antalya: { name: 'Antalya', lat: 36.8969, lon: 30.7133 },
  adana: { name: 'Adana', lat: 37.0, lon: 35.3213 },
  gaziantep: { name: 'Gaziantep', lat: 37.0662, lon: 37.3833 },
  konya: { name: 'Konya', lat: 37.8746, lon: 32.4932 },
  trabzon: { name: 'Trabzon', lat: 41.0027, lon: 39.7168 },
  diyarbakir: { name: 'Diyarbakır', lat: 37.9144, lon: 40.2306 },
  kayseri: { name: 'Kayseri', lat: 38.7312, lon: 35.4787 },
  eskisehir: { name: 'Eskişehir', lat: 39.7667, lon: 30.5256 },
  samsun: { name: 'Samsun', lat: 41.2867, lon: 36.33 },
  mersin: { name: 'Mersin', lat: 36.8121, lon: 34.6415 },
};

function wmoToTr(code) {
  if (code === 0) return 'Açık';
  if (code === 1) return 'Az bulutlu';
  if (code === 2) return 'Parçalı bulutlu';
  if (code === 3) return 'Kapalı';
  if (code === 45 || code === 48) return 'Sisli';
  if (code >= 51 && code <= 57) return 'Çisenti';
  if (code >= 61 && code <= 67) return 'Yağmurlu';
  if (code >= 71 && code <= 77) return 'Karlı';
  if (code >= 80 && code <= 82) return 'Sağanak';
  if (code === 85 || code === 86) return 'Kar sağanağı';
  if (code >= 95) return 'Fırtına';
  return 'Bulutlu';
}

export async function fetchCityWeather(cityId = 'istanbul') {
  const safeId = Object.prototype.hasOwnProperty.call(WEATHER_CITIES, cityId)
    ? cityId
    : 'istanbul';
  const city = WEATHER_CITIES[safeId];
  const apiUrl = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,weather_code&timezone=Europe%2FIstanbul`;
  const res = await safeEdgeFetch(apiUrl, { timeoutMs: 5000, maxBytes: 64 * 1024 });
  if (!res.ok) throw new Error(`Hava durumu yanıt vermedi (HTTP ${res.status}).`);
  const data = JSON.parse(res.text);
  const current = data?.current;
  if (!current || typeof current.temperature_2m !== 'number') {
    throw new Error('Hava durumu verisi okunamadı.');
  }
  return {
    cityId: safeId,
    city: city.name,
    temp: current.temperature_2m,
    code: current.weather_code,
    label: wmoToTr(current.weather_code),
    updatedAt: new Date().toISOString(),
  };
}
