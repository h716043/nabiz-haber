import React, { useEffect, useState } from 'react';
import { ChevronRight, Pause, Play, X, Zap } from 'lucide-react';
import {
  formatClock,
  formatLiveClock,
  formatMarketPrice,
  formatMastheadDate,
  formatPercent,
  formatRelativeTime,
  getCategoryLabel,
} from '../utils/format.js';

export function NewsWallModal({
  open,
  onClose,
  articles = [],
  markets,
  earthquakes,
  onOpenArticle,
}) {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const slides = articles.filter((a) => a.image).slice(0, 15);
  const list = slides.length > 0 ? slides : articles.slice(0, 15);
  const current = list[idx % Math.max(1, list.length)] || null;

  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, [open]);

  useEffect(() => {
    if (!open || paused || list.length <= 1) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % list.length), 12_000);
    return () => clearInterval(t);
  }, [open, paused, list.length]);

  if (!open || !current) return null;

  const latestQuake = earthquakes?.items?.[0];

  return (
    <div className="wall-overlay" role="dialog" aria-modal="true" aria-label="Haber Duvarı Tam Ekran">
      <div className="wall-top">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span className="wall-brand">NABIZ</span>
          <span className="live-pill">
            <span className="pulse-dot ok" /> CANLI DUVAR
          </span>
          {latestQuake && (
            <span className="quake-mag-pill tabular low">
              M {latestQuake.magnitude.toFixed(1)} · {latestQuake.location}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span className="hide-xs" style={{ fontSize: 13, opacity: 0.72 }}>{formatMastheadDate(now)}</span>
          <span className="tabular" style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700 }}>
            {formatLiveClock(now)}
          </span>
          <button type="button" className="radio-btn" onClick={() => setPaused((p) => !p)} title={paused ? 'Devam' : 'Duraklat'}>
            {paused ? <Play size={17} /> : <Pause size={17} />}
          </button>
          <button type="button" className="radio-btn" onClick={() => setIdx((i) => (i + 1) % list.length)} title="Sonraki">
            <ChevronRight size={19} />
          </button>
          <button type="button" className="radio-btn" onClick={onClose} title="Kapat (Esc)">
            <X size={20} />
          </button>
        </div>
      </div>

      <div className="wall-grid">
        <div
          className="wall-hero"
          onClick={() => {
            onClose();
            onOpenArticle(current);
          }}
        >
          {current.image && (
            <img
              src={current.image}
              alt={current.title}
              className="wall-hero-img"
              referrerPolicy="no-referrer"
            />
          )}
          <div className="wall-hero-shade" />
          <div className="wall-hero-content">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              {current.isFlash && (
                <span className="badge-flash">
                  <Zap size={11} fill="currentColor" /> FLAŞ
                </span>
              )}
              <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.9 }}>
                {getCategoryLabel(current.category)} · {current.source} · {formatRelativeTime(current.publishedAt)}
              </span>
            </div>
            <h1 className="wall-hero-title">{current.title}</h1>
            {current.summary && <p className="wall-hero-summary">{current.summary}</p>}
            <div className="wall-dots">
              {list.slice(0, 12).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  className={`wall-dot ${i === idx % list.length ? 'active' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setIdx(i);
                  }}
                  aria-label={`Haber ${i + 1}`}
                />
              ))}
            </div>
          </div>
        </div>

        <aside className="wall-side">
          <div className="wall-side-head">SON DAKİKA AKIŞI</div>
          <div className="wall-side-list">
            {articles.slice(0, 14).map((a) => (
              <button
                key={a.id}
                type="button"
                className="wall-wire-item"
                onClick={() => {
                  onClose();
                  onOpenArticle(a);
                }}
              >
                <span className="tabular" style={{ color: '#ef4444', fontFamily: 'var(--font-mono)', fontSize: 11.5, fontWeight: 600 }}>
                  {formatClock(a.publishedAt)} · {a.short}
                </span>
                <span className="wall-wire-title">{a.title}</span>
              </button>
            ))}
          </div>
        </aside>
      </div>

      {markets?.items?.length > 0 && (
        <div className="wall-markets">
          {markets.items.map((m) => (
            <div key={m.id} className="wall-m-chip">
              <span style={{ opacity: 0.65 }}>{m.symbol}</span>
              <strong className="tabular">{formatMarketPrice(m.price, m.unit, m.decimals)}</strong>
              {m.change != null && (
                <span className="tabular" style={{ color: m.change >= 0 ? '#34d399' : '#f87171', fontSize: 11.5 }}>
                  {formatPercent(m.change)}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
