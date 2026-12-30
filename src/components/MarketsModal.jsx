import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, TrendingDown, TrendingUp, X } from 'lucide-react';
import { formatMarketPrice, formatPercent } from '../utils/format.js';
import { apiUrl } from '../utils/api.js';

function Sparkline({ points = [], positive = true }) {
  if (points.length < 2) return null;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;
  const w = 480;
  const h = 130;
  const pad = 10;

  const coords = points.map((p, i) => {
    const x = pad + (i / (points.length - 1)) * (w - pad * 2);
    const y = h - pad - ((p.value - min) / range) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const areaPoints = `${pad},${h - pad} ${coords.join(' ')} ${w - pad},${h - pad}`;
  const stroke = positive ? 'var(--up)' : 'var(--down)';
  const fill = positive ? 'rgba(15, 118, 110, 0.14)' : 'rgba(185, 28, 28, 0.12)';

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 130, display: 'block' }} aria-label="Tarihsel fiyat grafiği">
      <polygon points={areaPoints} fill={fill} />
      <polyline points={coords.join(' ')} fill="none" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function MarketsModal({ open, onClose, markets, selectedId = 'USD' }) {
  const items = markets?.items || [];
  const [activeId, setActiveId] = useState(selectedId);
  const [days, setDays] = useState(30);
  const [history, setHistory] = useState(null);
  const [loadingHist, setLoadingHist] = useState(false);

  const [amount, setAmount] = useState('1000');
  const [direction, setDirection] = useState('tryToAsset'); // or 'assetToTry'

  useEffect(() => {
    if (open && selectedId) setActiveId(selectedId);
  }, [open, selectedId]);

  const activeItem = useMemo(
    () => items.find((i) => i.id === activeId) || items[0] || null,
    [items, activeId]
  );

  useEffect(() => {
    if (!open || !activeItem) return;
    if (!['USD', 'EUR', 'GBP', 'BTC', 'ETH'].includes(activeItem.id)) {
      setHistory(null);
      return;
    }
    setLoadingHist(true);
    fetch(apiUrl(`/api/market-history?id=${encodeURIComponent(activeItem.id)}&days=${days}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setHistory(d))
      .catch(() => setHistory(null))
      .finally(() => setLoadingHist(false));
  }, [open, activeItem?.id, days]);

  if (!open || !activeItem) return null;

  const usdTry = items.find((i) => i.id === 'USD')?.price || 1;
  const priceInTry = activeItem.unit === '$' ? activeItem.price * usdTry : activeItem.price;
  const numAmount = Math.max(0, Number(String(amount).replace(',', '.')) || 0);
  const converted =
    direction === 'tryToAsset'
      ? numAmount / (priceInTry || 1)
      : numAmount * priceInTry;

  const histPoints = history?.points || [];
  const periodChange =
    histPoints.length >= 2
      ? ((histPoints[histPoints.length - 1].value - histPoints[0].value) / histPoints[0].value) * 100
      : null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">Piyasalar ve Çevirici</h2>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
              Kaynak: {(markets?.sources || []).join(' · ') || 'Piyasa'}
            </div>
          </div>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>

        <div className="modal-body">
          <div className="chip-list" style={{ marginTop: 0, marginBottom: 14 }}>
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`filter-pill-btn ${item.id === activeItem.id ? 'active' : ''}`}
                onClick={() => setActiveId(item.id)}
              >
                {item.symbol}
              </button>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 16px',
              borderRadius: 10,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
              marginBottom: 14,
            }}
          >
            <div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 600 }}>
                {activeItem.label} ({activeItem.symbol})
              </div>
              <div className="tabular" style={{ fontSize: 28, fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--ink-strong)' }}>
                {formatMarketPrice(activeItem.price, activeItem.unit, activeItem.decimals)}
              </div>
            </div>
            {activeItem.change != null && (
              <div
                className="tabular"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '6px 10px',
                  borderRadius: 999,
                  fontWeight: 700,
                  fontSize: 13,
                  background: activeItem.change >= 0 ? 'var(--up-soft)' : 'var(--down-soft)',
                  color: activeItem.change >= 0 ? 'var(--up)' : 'var(--down)',
                }}
              >
                {activeItem.change >= 0 ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
                {formatPercent(activeItem.change)}
              </div>
            )}
          </div>

          {['USD', 'EUR', 'GBP', 'BTC', 'ETH'].includes(activeItem.id) && (
            <div style={{ marginBottom: 18, border: '1px solid var(--border)', borderRadius: 10, padding: '12px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-secondary)' }}>
                  {days} Günlük Değişim {periodChange != null && (
                    <span className="tabular" style={{ color: periodChange >= 0 ? 'var(--up)' : 'var(--down)', marginLeft: 6 }}>
                      ({formatPercent(periodChange)})
                    </span>
                  )}
                </div>
                <div className="segmented">
                  {[7, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={`seg-btn ${days === d ? 'active' : ''}`}
                      onClick={() => setDays(d)}
                    >
                      {d}G
                    </button>
                  ))}
                </div>
              </div>
              {loadingHist ? (
                <div className="skeleton" style={{ height: 130 }} />
              ) : histPoints.length >= 2 ? (
                <>
                  <Sparkline points={histPoints} positive={(periodChange ?? 0) >= 0} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--ink-muted)', marginTop: 4 }}>
                    <span>{histPoints[0].date}</span>
                    <span>{history?.source}</span>
                    <span>{histPoints[histPoints.length - 1].date}</span>
                  </div>
                </>
              ) : (
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', padding: '20px 0', textAlign: 'center' }}>
                  Tarihsel grafik verisi şu an alınamadı.
                </div>
              )}
            </div>
          )}

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <strong style={{ fontSize: 13.5, color: 'var(--ink-strong)' }}>Hızlı Çevirici</strong>
              <button
                type="button"
                className="filter-pill-btn"
                onClick={() => setDirection((d) => (d === 'tryToAsset' ? 'assetToTry' : 'tryToAsset'))}
              >
                <ArrowLeftRight size={13} />
                {direction === 'tryToAsset' ? `TRY → ${activeItem.id}` : `${activeItem.id} → TRY`}
              </button>
            </div>

            <div className="form-row">
              <input
                type="number"
                min="0"
                step="any"
                className="text-input tabular"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                aria-label="Tutar"
              />
              <div
                className="tabular"
                style={{
                  flex: 1,
                  minWidth: 160,
                  height: 38,
                  padding: '0 12px',
                  borderRadius: 8,
                  background: 'var(--bg-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontWeight: 700,
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--ink-strong)',
                }}
              >
                <span>
                  {new Intl.NumberFormat('tr-TR', {
                    maximumFractionDigits: activeItem.id === 'BTC' || activeItem.id === 'ETH' ? 6 : 2,
                  }).format(converted)}
                </span>
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  {direction === 'tryToAsset' ? activeItem.id : 'TRY'}
                </span>
              </div>
            </div>

            <div className="chip-list" style={{ marginBottom: 0 }}>
              {['100', '1000', '5000', '10000'].map((val) => (
                <button
                  key={val}
                  type="button"
                  className="kw-preset tabular"
                  onClick={() => setAmount(val)}
                >
                  {Number(val).toLocaleString('tr-TR')}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
