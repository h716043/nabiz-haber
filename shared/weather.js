import { safeEdgeFetch } from './safeUrl.js';
import { WEATHER_CITIES } from './cities.js';

export { WEATHER_CITIES };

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
