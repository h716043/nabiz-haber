import React, { useEffect, useState } from 'react';
import { ExternalLink, Loader2, Play, Video, X } from 'lucide-react';
import { apiUrl, openExternal } from '../utils/api.js';
import { formatRelativeTime } from '../utils/format.js';

export function VideoModal({ open, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeVideo, setActiveVideo] = useState(null);

  useEffect(() => {
    if (!open || data) return;
    setLoading(true);
    fetch(apiUrl('/api/videos'))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [open, data]);

  if (!open) return null;
  const items = data?.items || [];

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 880 }}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Video size={20} color="var(--accent-crimson)" />
              Video Haberler
            </h2>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
              AA, TRT Haber, NTV, BBC Türkçe ve DW Türkçe resmi YouTube akışları
            </div>
          </div>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>

        <div className="modal-body">
          {activeVideo && (
            <div style={{ marginBottom: 18 }}>
              <div style={{ position: 'relative', paddingTop: '56.25%', borderRadius: 10, overflow: 'hidden', background: '#000' }}>
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${activeVideo.videoId}?autoplay=1`}
                  title={activeVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 14, color: 'var(--ink-strong)' }}>{activeVideo.title}</strong>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ height: 28, padding: '0 10px', fontSize: 11.5 }}
                  onClick={() => openExternal(activeVideo.url)}
                >
                  YouTube’da Aç <ExternalLink size={11} />
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, padding: 28, color: 'var(--ink-muted)' }}>
              <Loader2 size={16} className="spin" /> Video haberler yükleniyor…
            </div>
          ) : items.length === 0 ? (
            <p style={{ color: 'var(--ink-muted)', fontSize: 13.5 }}>Şu an video haber akışı alınamadı.</p>
          ) : (
            <div className="video-grid">
              {items.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  className={`video-card ${activeVideo?.id === v.id ? 'active' : ''}`}
                  onClick={() => setActiveVideo(v)}
                >
                  <div className="video-thumb-wrap">
                    <img src={v.thumbnail} alt="" loading="lazy" />
                    <span className="video-play-badge"><Play size={14} fill="currentColor" /></span>
                  </div>
                  <div style={{ padding: '8px 10px', textAlign: 'left' }}>
                    <div style={{ fontSize: 11, color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', gap: 5, marginBottom: 3 }}>
                      <span className="src-dot" style={{ background: v.color }} />
                      <strong style={{ color: 'var(--ink-strong)' }}>{v.source}</strong>
                      <span>· {formatRelativeTime(v.publishedAt)}</span>
                    </div>
                    <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-strong)', lineHeight: 1.32 }}>
                      {v.title}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
