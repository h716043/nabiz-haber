import React from 'react';
import { Activity, ExternalLink, MapPin, X } from 'lucide-react';
import { formatClock, formatRelativeTime } from '../utils/format.js';

function magTone(mag) {
  if (mag >= 5.0) return 'high';
  if (mag >= 4.0) return 'mid';
  return 'low';
}

export function EarthquakeStrip({ data, onOpenModal }) {
  const latest = data?.items?.[0];
  if (!latest) return null;

  const isRecentStrong =
    latest.magnitude >= 3.5 || Date.now() - latest.time <= 6 * 3600_000;
  if (!isRecentStrong) return null;

  return (
    <div className={`quake-strip ${magTone(latest.magnitude)}`}>
      <div className="container quake-inner">
        <button type="button" className="quake-btn" onClick={onOpenModal}>
          <span className={`quake-mag-pill tabular ${magTone(latest.magnitude)}`}>
            <Activity size={11} />
            M {latest.magnitude.toFixed(1)}
          </span>
          <span className="quake-text">
            <strong>{latest.location}</strong> · {latest.depth.toFixed(1)} km ·{' '}
            <span className="tabular">{formatRelativeTime(latest.time)}</span>
          </span>
          <span className="quake-source hide-xs">{data.provider} · Son Depremler</span>
        </button>
      </div>
    </div>
  );
}

export function EarthquakeModal({ open, onClose, data }) {
  if (!open) return null;
  const items = data?.items || [];

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Activity size={19} color="var(--accent-crimson)" />
              Türkiye Son Depremler
            </h2>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
              Kaynak: {data?.provider || 'AFAD / USGS'} (M2.2+ son 48 saat)
            </div>
          </div>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>

        <div className="modal-body" style={{ padding: 0 }}>
          {items.length === 0 ? (
            <p style={{ padding: 24, textAlign: 'center', color: 'var(--ink-muted)' }}>
              Şu anda deprem verisi alınamadı.
            </p>
          ) : (
            items.map((q) => (
              <div key={q.id} className="quake-row">
                <span className={`quake-mag-pill tabular ${magTone(q.magnitude)}`}>
                  {q.magnitude.toFixed(1)}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--ink-strong)' }}>
                    {q.location}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', display: 'flex', gap: 8, marginTop: 2 }}>
                    <span className="tabular">{formatClock(q.time)} · {formatRelativeTime(q.time)}</span>
                    <span>Derinlik: {q.depth.toFixed(1)} km</span>
                  </div>
                </div>
                {Number.isFinite(q.lat) && Number.isFinite(q.lon) && (
                  <a
                    href={`https://www.google.com/maps?q=${q.lat},${q.lon}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="icon-btn square"
                    title="Haritada göster"
                    aria-label="Haritada göster"
                  >
                    <MapPin size={14} />
                  </a>
                )}
              </div>
            ))
          )}
          <div style={{ padding: '12px 18px', borderTop: '1px solid var(--border)', background: 'var(--bg-elevated)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
            <span style={{ color: 'var(--ink-muted)' }}>Daha detaylı sismik harita & fay hatları:</span>
            <a
              href="https://github.com/h716043/depremradar-tr"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--accent-crimson)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              DepremRadar TR <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
