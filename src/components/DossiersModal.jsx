import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Layers, Loader2, ShieldCheck, X } from 'lucide-react';
import { apiUrl } from '../utils/api.js';
import { formatRelativeTime, isSafeExternalUrl } from '../utils/format.js';

export function DossiersModal({ open, onClose, articles = [], factChecks = [], factLoading = false, onEnsureFactChecks, onOpenArticle }) {
  const [tab, setTab] = useState('dossiers');

  useEffect(() => {
    if (open && tab === 'factcheck') onEnsureFactChecks?.();
  }, [open, tab, onEnsureFactChecks]);

  const dossiers = useMemo(() => {
    return [...articles]
      .filter((a) => (a.clusterSize || 1) >= 2 && a.related?.length)
      .sort((a, b) => (b.clusterSize || 1) - (a.clusterSize || 1) || b.publishedAt - a.publishedAt)
      .slice(0, 12);
  }, [articles]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Layers size={20} color="var(--accent-navy)" />
              Olay Dosyaları & Teyit Merkezi
            </h2>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
              Büyüyen çok kaynaklı gelişmeler ve bağımsız doğruluk kontrolü raporları
            </div>
          </div>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>

        <div className="modal-tabs">
          <button type="button" className={`cat-tab ${tab === 'dossiers' ? 'active' : ''}`} onClick={() => setTab('dossiers')}>
            Olay Dosyaları ({dossiers.length})
          </button>
          <button type="button" className={`cat-tab ${tab === 'factcheck' ? 'active' : ''}`} onClick={() => setTab('factcheck')}>
            <ShieldCheck size={13} /> Teyit / Doğrulama ({factChecks.length})
          </button>
        </div>

        <div className="modal-body">
          {tab === 'dossiers' ? (
            dossiers.length === 0 ? (
              <p style={{ color: 'var(--ink-muted)', fontSize: 13.5 }}>Şu an çok kaynaklı aktif olay dosyası bulunamadı.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {dossiers.map((d) => {
                  const timeline = [
                    { id: d.id, source: d.source, title: d.title, link: d.link, sourceColor: d.sourceColor, publishedAt: d.publishedAt },
                    ...(d.related || []),
                  ].sort((a, b) => a.publishedAt - b.publishedAt);
                  return (
                    <div key={d.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 14, background: 'var(--bg-elevated)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
                        <div>
                          <span className="badge-cluster" style={{ marginBottom: 6, display: 'inline-flex' }}>
                            <Layers size={10} /> {d.clusterSize} kaynak · Kronolojik dosya
                          </span>
                          <h4 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 17, color: 'var(--ink-strong)', lineHeight: 1.3 }}>
                            {d.title}
                          </h4>
                        </div>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ height: 30, padding: '0 10px', fontSize: 11.5, flexShrink: 0 }}
                          onClick={() => {
                            onClose();
                            onOpenArticle?.(d);
                          }}
                        >
                          Okuyucuda Aç
                        </button>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderLeft: '2px solid var(--border-strong)', paddingLeft: 12 }}>
                        {timeline.map((t, idx) => (
                          <div key={t.id || idx} style={{ fontSize: 12.5, lineHeight: 1.38 }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700, color: 'var(--ink-strong)', marginRight: 6 }}>
                              <span className="src-dot" style={{ background: t.sourceColor }} />
                              {t.source}
                            </span>
                            <span style={{ fontSize: 11, color: 'var(--ink-muted)', marginRight: 6 }}>{formatRelativeTime(t.publishedAt)}</span>
                            <span style={{ color: 'var(--ink-secondary)' }}>{t.title}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : factLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, padding: 28, color: 'var(--ink-muted)' }}>
              <Loader2 size={16} className="spin" /> Doğrulama kaynakları yükleniyor…
            </div>
          ) : factChecks.length === 0 ? (
            <p style={{ color: 'var(--ink-muted)', fontSize: 13.5 }}>Şu an doğrulama raporu alınamadı.</p>
          ) : (
            <div className="related-list">
              {factChecks.map((fc) => (
                <a
                  key={fc.id}
                  href={isSafeExternalUrl(fc.link) ? fc.link : '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="related-item"
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      <span className="src-pill" style={{ background: 'var(--up-soft)', color: 'var(--up)', fontWeight: 700 }}>
                        {fc.source}
                      </span>
                      <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{formatRelativeTime(fc.publishedAt)}</span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--ink-strong)', lineHeight: 1.35 }}>{fc.title}</div>
                    {fc.summary && (
                      <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 3, lineHeight: 1.4 }}>{fc.summary}</div>
                    )}
                  </div>
                  <ExternalLink size={13} color="var(--ink-muted)" style={{ flexShrink: 0 }} />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
