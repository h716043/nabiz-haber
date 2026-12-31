import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Clock, ExternalLink, Loader2, ShieldCheck, X } from 'lucide-react';
import { formatFullDateTime, getCategoryLabel, isSafeExternalUrl } from '../utils/format.js';
import { analyzeNoise } from '../../shared/noiseFilter.js';
import { apiUrl } from '../utils/api.js';

const GROUP_LABELS = {
  ajans: 'Haber Ajansları',
  uluslararasi: 'Uluslararası',
  anaakim: 'Ana Akım',
  bagimsiz: 'Bağımsız & Gazete',
  ekonomi: 'Ekonomi & Finans',
  teknoloji: 'Teknoloji & Bilim',
  ozel: 'Özel RSS',
};

export function AnalyticsModal({ open, onClose, articles = [], readHistory = [] }) {
  const [tab, setTab] = useState('general');
  const [archive, setArchive] = useState(null);
  const [loadingArch, setLoadingArch] = useState(false);

  const diet = useMemo(() => {
    const catMap = new Map();
    const srcMap = new Map();
    const weekAgo = Date.now() - 7 * 86400_000;
    let weeklyReads = 0;
    for (const h of readHistory) {
      if ((h.readAt || 0) >= weekAgo) weeklyReads += 1;
      const c = h.category || 'gundem';
      catMap.set(c, (catMap.get(c) || 0) + 1);
      srcMap.set(h.source || 'Diğer', (srcMap.get(h.source || 'Diğer') || 0) + 1);
    }
    const cats = Array.from(catMap.entries()).sort((a, b) => b[1] - a[1]);
    const srcs = Array.from(srcMap.entries()).sort((a, b) => b[1] - a[1]);
    const diversityScore = readHistory.length > 0 ? Math.min(100, Math.round((srcMap.size / Math.min(8, readHistory.length)) * 100)) : 0;
    return {
      totalReads: readHistory.length,
      weeklyReads,
      estMinutes: weeklyReads * 2,
      uniqueSources: srcMap.size,
      diversityScore,
      cats,
      topSrcs: srcs.slice(0, 6),
    };
  }, [readHistory]);

  useEffect(() => {
    if (!open || tab !== 'archive' || archive) return;
    setLoadingArch(true);
    fetch(apiUrl('/api/archive'))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setArchive(d))
      .catch(() => setArchive(null))
      .finally(() => setLoadingArch(false));
  }, [open, tab, archive]);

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

        <div className="modal-tabs">
          <button type="button" className={`cat-tab ${tab === 'general' ? 'active' : ''}`} onClick={() => setTab('general')}>
            Genel Analiz
          </button>
          <button type="button" className={`cat-tab ${tab === 'archive' ? 'active' : ''}`} onClick={() => setTab('archive')}>
            <Clock size={13} /> Zaman Makinesi & Trend
          </button>
          <button type="button" className={`cat-tab ${tab === 'diet' ? 'active' : ''}`} onClick={() => setTab('diet')}>
            Haber Diyeti ({diet.totalReads})
          </button>
        </div>

        <div className="modal-body">
          {tab === 'diet' ? (
            diet.totalReads === 0 ? (
              <p style={{ color: 'var(--ink-muted)', fontSize: 13.5 }}>
                Henüz okuma verisi oluşmadı. Haber açtıkça kategori dengesi, kaynak çeşitliliği ve haftalık okuma süren tamamen cihazında hesaplanır.
              </p>
            ) : (
              <div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 18 }}>
                  <div className="brief-stat">
                    <strong className="tabular">{diet.weeklyReads}</strong>
                    <span>Son 7 gün okuma</span>
                  </div>
                  <div className="brief-stat">
                    <strong className="tabular" style={{ color: 'var(--accent-navy)' }}>~{diet.estMinutes} dk</strong>
                    <span>Tahmini okuma süresi</span>
                  </div>
                  <div className="brief-stat">
                    <strong className="tabular" style={{ color: diet.diversityScore >= 60 ? 'var(--up)' : 'var(--accent-amber)' }}>
                      %{diet.diversityScore}
                    </strong>
                    <span>Kaynak çeşitliliği ({diet.uniqueSources})</span>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18 }}>
                  <div>
                    <h3 className="related-title">Okuduğun Kategoriler</h3>
                    {diet.cats.map(([cat, count]) => (
                      <div key={cat} className="stat-bar-row">
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                          <span>{getCategoryLabel(cat)}</span>
                          <span className="tabular" style={{ color: 'var(--ink-muted)' }}>{count}</span>
                        </div>
                        <div className="stat-bar-track">
                          <div className="stat-bar-fill" style={{ width: `${(count / (diet.cats[0]?.[1] || 1)) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div>
                    <h3 className="related-title">En Çok Okuduğun Kaynaklar</h3>
                    {diet.topSrcs.map(([src, count]) => (
                      <div key={src} className="stat-bar-row">
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                          <span>{src}</span>
                          <span className="tabular" style={{ color: 'var(--ink-muted)' }}>{count}</span>
                        </div>
                        <div className="stat-bar-track">
                          <div className="stat-bar-fill navy" style={{ width: `${(count / (diet.topSrcs[0]?.[1] || 1)) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )
          ) : tab === 'archive' ? (
            loadingArch ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, padding: 28, color: 'var(--ink-muted)' }}>
                <Loader2 size={16} className="spin" /> Arşiv ve trend verisi yükleniyor…
              </div>
            ) : (archive?.snapshots?.length || 0) === 0 ? (
              <p style={{ color: 'var(--ink-muted)', fontSize: 13.5 }}>
                Henüz saatlik arşiv kaydı birikmedi. Zaman Makinesi her saat otomatik anlık görüntü alır (son 48 saat).
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                {archive?.trends?.length > 0 && (
                  <div>
                    <h3 className="related-title">Trend Konu Yoğunluğu (Son 48 Saat)</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                      {archive.trends.map((t) => {
                        const vals = t.points.map((p) => p.count);
                        const max = Math.max(1, ...vals);
                        const bars = t.points.slice(-16);
                        return (
                          <div key={t.term} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: '10px 12px', background: 'var(--bg-elevated)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: 'var(--ink-strong)', marginBottom: 6 }}>
                              <span>#{t.term}</span>
                              <span className="tabular" style={{ color: 'var(--accent-crimson)' }}>{t.total}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 28 }}>
                              {bars.map((b, idx) => (
                                <span
                                  key={idx}
                                  style={{
                                    flex: 1,
                                    height: `${Math.max(12, Math.round((b.count / max) * 100))}%`,
                                    background: 'var(--accent-crimson)',
                                    borderRadius: 2,
                                    opacity: 0.78,
                                  }}
                                />
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="related-title">Saatlik Gündem Anlık Görüntüleri ({archive.snapshots.length})</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {[...archive.snapshots].reverse().slice(0, 12).map((snap, idx) => (
                      <div key={snap.ts || idx} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12, background: 'var(--bg-surface)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--ink-muted)', marginBottom: 6 }}>
                          <strong className="tabular" style={{ color: 'var(--ink-strong)' }}>
                            {formatFullDateTime(Date.parse(snap.ts))}
                          </strong>
                          <span>{snap.total} haber · {snap.flashCount} flaş</span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {(snap.topHeadlines || []).slice(0, 3).map((h, i) => (
                            <a
                              key={h.id || i}
                              href={isSafeExternalUrl(h.link) ? h.link : '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ fontSize: 12.5, color: 'var(--ink)', display: 'flex', justifyContent: 'space-between', gap: 8 }}
                            >
                              <span><strong>{h.source}:</strong> {h.title}</span>
                              <ExternalLink size={11} style={{ flexShrink: 0, color: 'var(--ink-muted)', marginTop: 3 }} />
                            </a>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )
          ) : (
          <>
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
          </>
          )}
        </div>
      </div>
    </div>
  );
}
