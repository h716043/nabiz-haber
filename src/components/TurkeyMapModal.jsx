import React, { useMemo, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { TR_PROVINCES } from '../../shared/cities.js';
import { normalizeTr } from '../utils/format.js';

// Project real WGS84 coordinates (lon 25.5..45.0, lat 35.6..42.4) onto SVG viewBox
function project(lat, lon, w = 780, h = 340) {
  const x = ((lon - 25.4) / (45.2 - 25.4)) * (w - 40) + 20;
  const y = ((42.5 - lat) / (42.5 - 35.5)) * (h - 40) + 20;
  return { x, y };
}

export function TurkeyMapModal({ open, onClose, articles = [], onSelectCity }) {
  const [hoverCity, setHoverCity] = useState(null);

  const cityCounts = useMemo(() => {
    const entries = TR_PROVINCES.map((p) => {
      const escaped = p.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:['’][\\p{L}]+)?(?=$|[^\\p{L}\\p{N}])`, 'u');
      const upperRe = new RegExp(`(?:^|[^\\p{L}\\p{N}])${p.name.toLocaleUpperCase('tr-TR').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:['’][\\p{L}]+)?(?=$|[^\\p{L}\\p{N}])`, 'u');
      return { ...p, count: 0, re, upperRe };
    });
    for (const a of articles.slice(0, 1200)) {
      const text = `${a.title || ''} ${a.summary || ''}`;
      for (const entry of entries) {
        if (entry.re.test(text) || entry.upperRe.test(text)) {
          entry.count += 1;
        }
      }
    }
    return entries;
  }, [articles]);

  if (!open) return null;

  const maxCount = Math.max(1, ...cityCounts.map((c) => c.count));
  const topCities = [...cityCounts].sort((a, b) => b.count - a.count).filter((c) => c.count > 0).slice(0, 12);

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 860 }}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <MapPin size={20} color="var(--accent-crimson)" />
              Türkiye Haber Yoğunluk Haritası (81 İl)
            </h2>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
              Canlı başlıklarda geçen il adlarına göre gerçek koordinatlı ısı haritası — ile tıklayıp haberlerini aç
            </div>
          </div>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ border: '1px solid var(--border)', borderRadius: 12, background: 'var(--bg-elevated)', padding: 10, marginBottom: 16 }}>
            <svg viewBox="0 0 780 340" style={{ width: '100%', height: 'auto', display: 'block' }} aria-label="Türkiye il haber yoğunluğu">
              {/* Soft subtle silhouette grid */}
              <rect x="0" y="0" width="780" height="340" fill="transparent" />
              {cityCounts.map((c) => {
                const { x, y } = project(c.lat, c.lon);
                const ratio = c.count / maxCount;
                const r = c.count === 0 ? 4 : Math.max(5.5, Math.min(26, 6 + Math.sqrt(ratio) * 20));
                const fill =
                  c.count === 0
                    ? 'var(--border-strong)'
                    : ratio > 0.45
                    ? '#C81E1E'
                    : ratio > 0.15
                    ? '#D97706'
                    : '#0369A1';
                return (
                  <g
                    key={c.id}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoverCity(c)}
                    onMouseLeave={() => setHoverCity(null)}
                    onClick={() => {
                      onSelectCity?.(c.id);
                      onClose();
                    }}
                  >
                    <circle cx={x} cy={y} r={r} fill={fill} fillOpacity={c.count === 0 ? 0.35 : 0.72} stroke="var(--bg-surface)" strokeWidth="1.2" />
                    {(c.count >= maxCount * 0.18 || hoverCity?.id === c.id) && (
                      <text x={x} y={y + 3} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">
                        {c.name.slice(0, 3).toUpperCase()}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, padding: '4px 8px 0', color: 'var(--ink-secondary)' }}>
              <span>
                {hoverCity ? (
                  <><strong style={{ color: 'var(--ink-strong)' }}>{hoverCity.name} ({hoverCity.plate}):</strong> {hoverCity.count} haber</>
                ) : (
                  'Bir ilin üzerine gel veya tıkla'
                )}
              </span>
              <span style={{ display: 'inline-flex', gap: 10, fontSize: 11 }}>
                <span><span style={{ color: '#C81E1E' }}>●</span> Yüksek</span>
                <span><span style={{ color: '#D97706' }}>●</span> Orta</span>
                <span><span style={{ color: '#0369A1' }}>●</span> Düşük</span>
              </span>
            </div>
          </div>

          <h3 className="related-title">Gündemin En Yoğun Olduğu İller</h3>
          <div className="chip-list">
            {topCities.map((c) => (
              <button
                key={c.id}
                type="button"
                className="filter-pill-btn"
                onClick={() => {
                  onSelectCity?.(c.id);
                  onClose();
                }}
              >
                <span style={{ fontWeight: 700 }}>{c.name}</span>
                <span className="tabular" style={{ color: 'var(--accent-crimson)' }}>{c.count}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
