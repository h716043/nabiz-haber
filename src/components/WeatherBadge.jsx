import React, { useEffect, useRef, useState } from 'react';
import { Cloud, CloudLightning, CloudRain, CloudSnow, Sun } from 'lucide-react';
import { apiUrl } from '../utils/api.js';

export const TR_CITIES = [
  { id: 'istanbul', name: 'İstanbul', lat: 41.0082, lon: 28.9784 },
  { id: 'ankara', name: 'Ankara', lat: 39.9334, lon: 32.8597 },
  { id: 'izmir', name: 'İzmir', lat: 38.4237, lon: 27.1428 },
  { id: 'bursa', name: 'Bursa', lat: 40.1885, lon: 29.061 },
  { id: 'antalya', name: 'Antalya', lat: 36.8969, lon: 30.7133 },
  { id: 'adana', name: 'Adana', lat: 37.0, lon: 35.3213 },
  { id: 'gaziantep', name: 'Gaziantep', lat: 37.0662, lon: 37.3833 },
  { id: 'konya', name: 'Konya', lat: 37.8746, lon: 32.4932 },
  { id: 'trabzon', name: 'Trabzon', lat: 41.0027, lon: 39.7168 },
  { id: 'diyarbakir', name: 'Diyarbakır', lat: 37.9144, lon: 40.2306 },
  { id: 'kayseri', name: 'Kayseri', lat: 38.7312, lon: 35.4787 },
  { id: 'eskisehir', name: 'Eskişehir', lat: 39.7667, lon: 30.5256 },
  { id: 'samsun', name: 'Samsun', lat: 41.2867, lon: 36.33 },
  { id: 'mersin', name: 'Mersin', lat: 36.8121, lon: 34.6415 },
];

function getWeatherIcon(code) {
  if (code == null) return Cloud;
  if (code === 0 || code === 1) return Sun;
  if (code >= 95) return CloudLightning;
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return CloudSnow;
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return CloudRain;
  return Cloud;
}

export function WeatherBadge({ cityId, onCityChange }) {
  const [weather, setWeather] = useState(null);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetch(apiUrl(`/api/weather?city=${encodeURIComponent(cityId || 'istanbul')}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d && typeof d.temp === 'number') setWeather(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cityId]);

  useEffect(() => {
    function onOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    }
    if (open) document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  if (!weather) return null;
  const Icon = getWeatherIcon(weather.code);

  return (
    <div className="popover-wrap" ref={wrapRef}>
      <button
        type="button"
        className="live-pill weather-pill"
        onClick={() => setOpen((o) => !o)}
        title="Şehir hava durumu — değiştirmek için tıkla"
      >
        <Icon size={12} />
        <span>{weather.city}</span>
        <strong className="tabular">{Math.round(weather.temp)}°C</strong>
        <span className="hide-xs" style={{ opacity: 0.75 }}>{weather.label}</span>
      </button>

      {open && (
        <div
          className="popover-menu"
          style={{ right: 0, left: 'auto', width: 190, color: 'var(--ink)' }}
        >
          <div style={{ fontSize: 11.5, fontWeight: 700, padding: '2px 8px 6px', borderBottom: '1px solid var(--border)', marginBottom: 4 }}>
            Şehir Seç
          </div>
          {TR_CITIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className="popover-item"
              style={{ fontWeight: c.id === cityId ? 700 : 400, color: c.id === cityId ? 'var(--accent-crimson)' : 'var(--ink)' }}
              onClick={() => {
                onCityChange(c.id);
                setOpen(false);
              }}
            >
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
