import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Plus, Trash2, TrendingDown, TrendingUp, Wallet, X } from 'lucide-react';
import { apiUrl } from '../utils/api.js';
import { formatPercent } from '../utils/format.js';

const ASSET_OPTIONS = [
  { id: 'USD', label: 'ABD Doları (USD)' },
  { id: 'EUR', label: 'Euro (EUR)' },
  { id: 'GBP', label: 'İngiliz Sterlini (GBP)' },
  { id: 'GAU', label: 'Gram Altın (gr)' },
  { id: 'CEYREK', label: 'Çeyrek Altın (adet)' },
  { id: 'XAU', label: 'Ons Altın (oz)' },
  { id: 'XAG', label: 'Gümüş (gr)' },
  { id: 'BTC', label: 'Bitcoin (BTC)' },
  { id: 'ETH', label: 'Ethereum (ETH)' },
];

function fmtTry(v) {
  return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(v || 0) + ' ₺';
}

export function PortfolioModal({ open, onClose, markets, holdings = [], onSaveHoldings }) {
  const [tab, setTab] = useState('portfolio');
  const [asset, setAsset] = useState('USD');
  const [qty, setQty] = useState('');
  const [cmpAsset, setCmpAsset] = useState('USD');
  const [cmpDays, setCmpDays] = useState(30);
  const [cmpHistory, setCmpHistory] = useState(null);
  const [cmpLoading, setCmpLoading] = useState(false);
  const [simAmount, setSimAmount] = useState('10000');
  const [tankLiters, setTankLiters] = useState('50');
  const [fuelPrice, setFuelPrice] = useState('90');
  const [fuelDelta, setFuelDelta] = useState('1.80');

  const marketMap = useMemo(() => {
    const m = new Map();
    for (const item of markets?.items || []) m.set(item.id, item);
    return m;
  }, [markets]);

  const usdTry = marketMap.get('USD')?.price || 1;

  const summary = useMemo(() => {
    let totalTry = 0;
    let prevTry = 0;
    const rows = holdings.map((h) => {
      const m = marketMap.get(h.asset);
      const unitTry = m ? (m.unit === '$' ? m.price * usdTry : m.price) : 0;
      const valTry = unitTry * h.qty;
      const chgPct = m?.change ?? 0;
      const prevUnitTry = chgPct !== -100 ? unitTry / (1 + chgPct / 100) : unitTry;
      totalTry += valTry;
      prevTry += prevUnitTry * h.qty;
      return { ...h, label: m?.label || h.asset, symbol: m?.symbol || h.asset, valTry, chgPct };
    });
    const dayDiff = totalTry - prevTry;
    const dayPct = prevTry > 0 ? (dayDiff / prevTry) * 100 : 0;
    return { rows, totalTry, dayDiff, dayPct };
  }, [holdings, marketMap, usdTry]);

  useEffect(() => {
    if (!open) return;
    if (!['USD', 'EUR', 'GBP', 'BTC', 'ETH'].includes(cmpAsset)) {
      setCmpHistory(null);
      return;
    }
    setCmpLoading(true);
    fetch(apiUrl(`/api/market-history?id=${encodeURIComponent(cmpAsset)}&days=${cmpDays}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setCmpHistory(d))
      .catch(() => setCmpHistory(null))
      .finally(() => setCmpLoading(false));
  }, [open, cmpAsset, cmpDays]);

  if (!open) return null;

  const pts = cmpHistory?.points || [];
  const firstPt = pts[0]?.value;
  const lastPt = pts[pts.length - 1]?.value;
  const histPct = firstPt && lastPt ? ((lastPt - firstPt) / firstPt) * 100 : null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Wallet size={20} color="var(--up)" />
              Kişisel Portföy & Birikim Panosu
            </h2>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
              Veriler tamamen cihazında (localStorage) tutulur, sunucuya gönderilmez
            </div>
          </div>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>

        <div className="modal-tabs">
          <button type="button" className={`cat-tab ${tab === 'portfolio' ? 'active' : ''}`} onClick={() => setTab('portfolio')}>
            Portföy ({holdings.length})
          </button>
          <button type="button" className={`cat-tab ${tab === 'calc' ? 'active' : ''}`} onClick={() => setTab('calc')}>
            Simülatör & Depo
          </button>
        </div>

        <div className="modal-body">
          {tab === 'calc' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 14, background: 'var(--bg-elevated)' }}>
                <h4 style={{ margin: '0 0 8px', fontSize: 13.5, color: 'var(--ink-strong)' }}>“10.000 ₺ Koysaydım?” Simülatörü</h4>
                <div className="form-row">
                  <input type="number" min="0" className="text-input tabular" style={{ maxWidth: 140 }} value={simAmount} onChange={(e) => setSimAmount(e.target.value)} />
                  <select className="filter-select" style={{ height: 38 }} value={cmpAsset} onChange={(e) => setCmpAsset(e.target.value)}>
                    {['USD', 'EUR', 'GBP', 'BTC', 'ETH'].map((id) => <option key={id} value={id}>{id}</option>)}
                  </select>
                  <div className="segmented">
                    {[7, 30, 90].map((d) => (
                      <button key={d} type="button" className={`seg-btn ${cmpDays === d ? 'active' : ''}`} onClick={() => setCmpDays(d)}>{d}G</button>
                    ))}
                  </div>
                </div>
                {cmpLoading ? (
                  <div className="skeleton" style={{ height: 54 }} />
                ) : firstPt && lastPt ? (() => {
                  const amt = Math.max(0, Number(String(simAmount).replace(',', '.')) || 0);
                  const endVal = amt * (lastPt / firstPt);
                  const diff = endVal - amt;
                  return (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, paddingTop: 6 }}>
                      <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                        {cmpDays} gün önce <strong>{fmtTry(amt)}</strong> → Bugün{' '}
                        <strong className="tabular" style={{ fontSize: 16, color: 'var(--ink-strong)' }}>{fmtTry(endVal)}</strong>
                      </div>
                      <span className="tabular" style={{ fontWeight: 700, fontSize: 13, color: diff >= 0 ? 'var(--up)' : 'var(--down)' }}>
                        {diff >= 0 ? '+' : ''}{fmtTry(diff)} ({formatPercent(histPct)})
                      </span>
                    </div>
                  );
                })() : (
                  <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>Tarihsel veri alınamadı.</div>
                )}
              </div>

              <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 14, background: 'var(--bg-elevated)' }}>
                <h4 style={{ margin: '0 0 8px', fontSize: 13.5, color: 'var(--ink-strong)' }}>Depo / Akaryakıt Maliyet Hesaplayıcı</h4>
                <div className="form-row">
                  <label style={{ fontSize: 11.5, color: 'var(--ink-muted)', display: 'flex', flexDirection: 'column', gap: 3 }}>
                    Depo (Lt)
                    <input type="number" min="1" className="text-input tabular" style={{ width: 95, height: 36 }} value={tankLiters} onChange={(e) => setTankLiters(e.target.value)} />
                  </label>
                  <label style={{ fontSize: 11.5, color: 'var(--ink-muted)', display: 'flex', flexDirection: 'column', gap: 3 }}>
                    Litre (₺)
                    <input type="number" step="0.01" className="text-input tabular" style={{ width: 105, height: 36 }} value={fuelPrice} onChange={(e) => setFuelPrice(e.target.value)} />
                  </label>
                  <label style={{ fontSize: 11.5, color: 'var(--ink-muted)', display: 'flex', flexDirection: 'column', gap: 3 }}>
                    Değişim (±₺)
                    <input type="number" step="0.01" className="text-input tabular" style={{ width: 105, height: 36 }} value={fuelDelta} onChange={(e) => setFuelDelta(e.target.value)} />
                  </label>
                </div>
                {(() => {
                  const lt = Math.max(0, Number(tankLiters) || 0);
                  const pr = Math.max(0, Number(String(fuelPrice).replace(',', '.')) || 0);
                  const dl = Number(String(fuelDelta).replace(',', '.')) || 0;
                  const full = lt * pr;
                  const diff = lt * dl;
                  return (
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 13 }}>
                      <span>Dolu depo: <strong className="tabular" style={{ color: 'var(--ink-strong)' }}>{fmtTry(full)}</strong></span>
                      <span>Fark ({dl >= 0 ? 'zam' : 'indirim'}): <strong className="tabular" style={{ color: diff > 0 ? 'var(--down)' : 'var(--up)' }}>{diff >= 0 ? '+' : ''}{fmtTry(diff)}</strong></span>
                    </div>
                  );
                })()}
              </div>
            </div>
          ) : (
          <>
          <div style={{ padding: '16px 18px', borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--border)', marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Toplam Portföy Değeri</div>
              <div className="tabular" style={{ fontSize: 28, fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--ink-strong)' }}>
                {fmtTry(summary.totalTry)}
              </div>
            </div>
            {summary.totalTry > 0 && (
              <div className="tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 10px', borderRadius: 999, fontSize: 12.5, fontWeight: 700, background: summary.dayDiff >= 0 ? 'var(--up-soft)' : 'var(--down-soft)', color: summary.dayDiff >= 0 ? 'var(--up)' : 'var(--down)' }}>
                {summary.dayDiff >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                {summary.dayDiff >= 0 ? '+' : ''}{fmtTry(summary.dayDiff)} ({formatPercent(summary.dayPct)})
              </div>
            )}
          </div>

          <form
            className="form-row"
            onSubmit={(e) => {
              e.preventDefault();
              const num = Number(String(qty).replace(',', '.'));
              if (!Number.isFinite(num) || num <= 0) return;
              const existing = holdings.find((h) => h.asset === asset);
              const next = existing
                ? holdings.map((h) => (h.asset === asset ? { ...h, qty: Number((h.qty + num).toFixed(6)) } : h))
                : [...holdings, { asset, qty: num }];
              onSaveHoldings(next);
              setQty('');
            }}
          >
            <select className="filter-select" style={{ height: 38 }} value={asset} onChange={(e) => setAsset(e.target.value)}>
              {ASSET_OPTIONS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
            <input
              type="number"
              step="any"
              min="0"
              className="text-input tabular"
              style={{ minWidth: 110 }}
              placeholder="Miktar (örn. 500)"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
            <button type="submit" className="btn-primary" style={{ height: 38 }}>
              <Plus size={14} /> Ekle
            </button>
          </form>

          {summary.rows.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
              {summary.rows.map((r) => {
                const share = summary.totalTry > 0 ? Math.round((r.valTry / summary.totalTry) * 100) : 0;
                return (
                  <div key={r.asset} className="related-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div>
                        <strong style={{ fontSize: 13.5, color: 'var(--ink-strong)' }}>{r.label}</strong>
                        <span className="tabular" style={{ fontSize: 12, color: 'var(--ink-muted)', marginLeft: 8 }}>{r.qty} adet/birim · %{share}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="tabular" style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--ink-strong)' }}>{fmtTry(r.valTry)}</span>
                        <button
                          type="button"
                          className="icon-btn square"
                          style={{ width: 26, height: 26 }}
                          onClick={() => onSaveHoldings(holdings.filter((h) => h.asset !== r.asset))}
                          aria-label="Varlığı sil"
                        >
                          <Trash2 size={12} color="var(--down)" />
                        </button>
                      </div>
                    </div>
                    <div className="stat-bar-track" style={{ height: 4 }}>
                      <div className="stat-bar-fill navy" style={{ width: `${share}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginBottom: 20 }}>
              Henüz varlık eklenmedi. Örnek: USD → 500 veya Gram Altın → 25 ekleyerek toplam değerini canlı takip edebilirsin.
            </p>
          )}

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <strong style={{ fontSize: 13.5, color: 'var(--ink-strong)' }}>Geçmiş Değer Karşılaştırma</strong>
              <div style={{ display: 'flex', gap: 6 }}>
                <select className="filter-select" value={cmpAsset} onChange={(e) => setCmpAsset(e.target.value)}>
                  {['USD', 'EUR', 'GBP', 'BTC', 'ETH'].map((id) => <option key={id} value={id}>{id}</option>)}
                </select>
                <div className="segmented">
                  {[7, 30, 90].map((d) => (
                    <button key={d} type="button" className={`seg-btn ${cmpDays === d ? 'active' : ''}`} onClick={() => setCmpDays(d)}>
                      {d}G
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {cmpLoading ? (
              <div className="skeleton" style={{ height: 54 }} />
            ) : firstPt && lastPt ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--border)', flexWrap: 'wrap', gap: 8 }}>
                <div className="tabular" style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-mono)', fontSize: 13.5 }}>
                  <span>{cmpDays} gün önce: <strong>{firstPt.toFixed(cmpAsset === 'BTC' || cmpAsset === 'ETH' ? 0 : 2)}</strong></span>
                  <ArrowRight size={14} />
                  <span>Bugün: <strong>{lastPt.toFixed(cmpAsset === 'BTC' || cmpAsset === 'ETH' ? 0 : 2)}</strong></span>
                </div>
                <span className="tabular" style={{ fontWeight: 700, fontSize: 13, color: histPct >= 0 ? 'var(--up)' : 'var(--down)' }}>
                  {formatPercent(histPct)}
                </span>
              </div>
            ) : (
              <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>Karşılaştırma verisi şu an alınamadı.</div>
            )}
          </div>
          </>
          )}
        </div>
      </div>
    </div>
  );
}
