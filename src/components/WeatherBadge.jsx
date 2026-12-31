import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Cloud, CloudLightning, CloudRain, CloudSnow, Search, Sun } from 'lucide-react';
import { apiUrl } from '../utils/api.js';
import { TR_PROVINCES } from '../../shared/cities.js';
import { normalizeTr } from '../utils/format.js';

export { TR_PROVINCES as TR_CITIES };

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
  const [q, setQ] = useState('');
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

  const filtered = useMemo(() => {
    const nq = normalizeTr(q);
    if (!nq) return TR_PROVINCES;
    return TR_PROVINCES.filter(
      (c) => normalizeTr(c.name).includes(nq) || c.plate.includes(nq)
    );
  }, [q]);

  if (!weather) return null;
  const Icon = getWeatherIcon(weather.code);

  return (
    <div className="popover-wrap" ref={wrapRef}>
      <button
        type="button"
        className="live-pill weather-pill"
        onClick={() => setOpen((o) => !o)}
        title="81 il hava durumu — değiştirmek için tıkla"
      >
        <Icon size={12} />
        <span>{weather.city}</span>
        <strong className="tabular">{Math.round(weather.temp)}°C</strong>
        <span className="hide-xs" style={{ opacity: 0.75 }}>{weather.label}</span>
      </button>

      {open && (
        <div
          className="popover-menu"
          style={{ right: 0, left: 'auto', width: 225, color: 'var(--ink)' }}
        >
          <div style={{ fontSize: 11.5, fontWeight: 700, padding: '2px 6px 6px', borderBottom: '1px solid var(--border)', marginBottom: 6 }}>
            İl Seç (81 İl)
          </div>
          <div style={{ position: 'relative', marginBottom: 6 }}>
            <Search size={12} style={{ position: 'absolute', left: 8, top: 9, color: 'var(--ink-muted)' }} />
            <input
              type="text"
              className="text-input"
              style={{ width: '100%', height: 29, fontSize: 12, paddingLeft: 26 }}
              placeholder="İl veya plaka ara…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div style={{ maxHeight: 240, overflowY: 'auto' }}>
            {filtered.map((c) => (
              <button
                key={c.id}
                type="button"
                className="popover-item"
                style={{ fontWeight: c.id === cityId ? 700 : 400, color: c.id === cityId ? 'var(--accent-crimson)' : 'var(--ink)' }}
                onClick={() => {
                  onCityChange(c.id);
                  setOpen(false);
                  setQ('');
                }}
              >
                <span>{c.name}</span>
                <span className="tabular" style={{ fontSize: 10.5, color: 'var(--ink-muted)' }}>{c.plate}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
