import React, { useMemo } from 'react';
import { BarChart3, ShieldCheck, X } from 'lucide-react';
import { getCategoryLabel } from '../utils/format.js';
import { analyzeNoise } from '../../shared/noiseFilter.js';

const GROUP_LABELS = {
  ajans: 'Haber Ajansları',
  uluslararasi: 'Uluslararası',
  anaakim: 'Ana Akım',
  bagimsiz: 'Bağımsız & Gazete',
  ekonomi: 'Ekonomi & Finans',
  teknoloji: 'Teknoloji & Bilim',
  ozel: 'Özel RSS',
};

export function AnalyticsModal({ open, onClose, articles = [] }) {
  const stats = useMemo(() => {
    const cats = new Map();
    const groups = new Map();
    const sources = new Map();
    const firstLeader = new Map();
    let noiseCount = 0;
    let ilanCount = 0;
    let seoCount = 0;
    let clickbaitCount = 0;

    for (const a of articles) {
      const cat = a.category || 'gundem';
      cats.set(cat, (cats.get(cat) || 0) + 1);
      const grp = a.sourceGroup || 'anaakim';
      groups.set(grp, (groups.get(grp) || 0) + 1);
      sources.set(a.source, (sources.get(a.source) || 0) + 1);

      const n = analyzeNoise(a);
      if (n.isNoise) {
        noiseCount += 1;
        if (n.type === 'ilan') ilanCount += 1;
        if (n.type === 'seo') seoCount += 1;
        if (n.type === 'clickbait') clickbaitCount += 1;
      }

      if ((a.clusterSize || 1) >= 2 && a.related?.length) {
        const all = [{ source: a.source, publishedAt: a.publishedAt }, ...a.related];
        all.sort((x, y) => x.publishedAt - y.publishedAt);
        const winner = all[0].source;
        firstLeader.set(winner, (firstLeader.get(winner) || 0) + 1);
      }
    }

    const total = Math.max(1, articles.length);
    return {
      total: articles.length,
      cleanPct: Math.round(((total - noiseCount) / total) * 100),
      noiseCount,
      ilanCount,
      seoCount,
      clickbaitCount,
      cats: Array.from(cats.entries()).sort((a, b) => b[1] - a[1]),
      groups: Array.from(groups.entries()).sort((a, b) => b[1] - a[1]),
      topSources: Array.from(sources.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10),
      fastest: Array.from(firstLeader.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6),
    };
  }, [articles]);

  if (!open) return null;
  const maxCat = stats.cats[0]?.[1] || 1;
  const maxSrc = stats.topSources[0]?.[1] || 1;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <BarChart3 size={20} color="var(--accent-navy)" />
              Gündem ve Medya Analizi
            </h2>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
              Canlı {stats.total} haber kümesinin kaynak, kategori ve gürültü dağılımı
            </div>
          </div>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 20 }}>
            <div className="brief-stat">
              <strong className="tabular" style={{ color: 'var(--up)' }}>%{stats.cleanPct}</strong>
              <span>Temiz haber</span>
            </div>
            <div className="brief-stat">
              <strong className="tabular">{stats.ilanCount}</strong>
              <span>Resmi ilan</span>
            </div>
            <div className="brief-stat">
              <strong className="tabular">{stats.seoCount}</strong>
              <span>SEO / Liste</span>
            </div>
            <div className="brief-stat">
              <strong className="tabular" style={{ color: 'var(--accent-amber)' }}>{stats.clickbaitCount}</strong>
              <span>Tık tuzağı</span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 20 }}>
            <div>
              <h3 className="related-title">Kategori Dağılımı</h3>
              {stats.cats.map(([cat, count]) => (
                <div key={cat} className="stat-bar-row">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                    <span style={{ fontWeight: 500, color: 'var(--ink-strong)' }}>{getCategoryLabel(cat)}</span>
                    <span className="tabular" style={{ color: 'var(--ink-muted)' }}>{count}</span>
                  </div>
                  <div className="stat-bar-track">
                    <div className="stat-bar-fill" style={{ width: `${(count / maxCat) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div>
              <h3 className="related-title">En Yoğun Yayınlar</h3>
              {stats.topSources.map(([src, count]) => (
                <div key={src} className="stat-bar-row">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                    <span style={{ fontWeight: 500, color: 'var(--ink-strong)' }}>{src}</span>
                    <span className="tabular" style={{ color: 'var(--ink-muted)' }}>{count}</span>
                  </div>
                  <div className="stat-bar-track">
                    <div className="stat-bar-fill navy" style={{ width: `${(count / maxSrc) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 20, marginTop: 20 }}>
            <div>
              <h3 className="related-title">Yayın Grubu Payları</h3>
              <div className="chip-list">
                {stats.groups.map(([grp, count]) => (
                  <span key={grp} className="src-pill" style={{ padding: '5px 10px', fontSize: 12 }}>
                    {GROUP_LABELS[grp] || grp}: <strong className="tabular">{count}</strong>
                  </span>
                ))}
              </div>
            </div>

            {stats.fastest.length > 0 && (
              <div>
                <h3 className="related-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <ShieldCheck size={13} color="var(--up)" />
                  Çok Kaynaklı Haberlerde En Hızlılar
                </h3>
                <div className="chip-list">
                  {stats.fastest.map(([src, count]) => (
                    <span key={src} className="badge-first" style={{ padding: '4px 10px', fontSize: 12 }}>
                      {src} · {count} kez ilk
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
