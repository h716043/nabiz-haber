import React, { useEffect, useRef, useState } from 'react';
import { Headphones, Loader2, Pause, Play, X } from 'lucide-react';
import { apiUrl } from '../utils/api.js';
import { formatRelativeTime } from '../utils/format.js';

export function PodcastModal({ open, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [current, setCurrent] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const audioRef = useRef(null);

  useEffect(() => {
    if (!open || data) return;
    setLoading(true);
    fetch(apiUrl('/api/podcasts'))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [open, data]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = rate;
  }, [rate, current]);

  if (!open) return null;
  const items = data?.items || [];

  const playEpisode = (ep) => {
    if (current?.id === ep.id && audioRef.current) {
      if (playing) { audioRef.current.pause(); setPlaying(false); }
      else { audioRef.current.play().catch(() => {}); setPlaying(true); }
      return;
    }
    setCurrent(ep);
    setPlaying(true);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card sm" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 680 }}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Headphones size={20} color="var(--accent-navy)" />
              Haber Podcastleri
            </h2>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
              Türkçe haber ve analiz podcastleri — hız ayarlı sesli oynatıcı
            </div>
          </div>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>

        <div className="modal-body">
          {current && (
            <div style={{ marginBottom: 16, padding: 12, borderRadius: 10, border: '1px solid var(--border-strong)', background: 'var(--bg-elevated)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-crimson)' }}>{current.source}</div>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--ink-strong)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {current.title}
                  </div>
                </div>
                <div className="segmented" style={{ flexShrink: 0 }}>
                  {[1, 1.25, 1.5, 2].map((r) => (
                    <button key={r} type="button" className={`seg-btn ${rate === r ? 'active' : ''}`} onClick={() => setRate(r)}>
                      {r}x
                    </button>
                  ))}
                </div>
              </div>
              <audio
                ref={audioRef}
                key={current.audioUrl}
                src={current.audioUrl}
                controls
                autoPlay
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                style={{ width: '100%', height: 36 }}
              />
            </div>
          )}

          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, padding: 28, color: 'var(--ink-muted)' }}>
              <Loader2 size={16} className="spin" /> Podcast bölümleri yükleniyor…
            </div>
          ) : items.length === 0 ? (
            <p style={{ color: 'var(--ink-muted)', fontSize: 13.5 }}>Şu an podcast akışı alınamadı.</p>
          ) : (
            <div className="related-list">
              {items.map((ep) => {
                const isActive = current?.id === ep.id;
                return (
                  <button
                    key={ep.id}
                    type="button"
                    className="related-item"
                    style={{ width: '100%', textAlign: 'left', cursor: 'pointer', borderColor: isActive ? 'var(--accent-crimson)' : 'var(--border)' }}
                    onClick={() => playEpisode(ep)}
                  >
                    <span className="icon-btn square" style={{ flexShrink: 0, background: isActive ? 'var(--accent-crimson)' : 'var(--bg-surface)', color: isActive ? '#fff' : 'var(--ink-strong)' }}>
                      {isActive && playing ? <Pause size={14} /> : <Play size={14} />}
                    </span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)', display: 'flex', gap: 6, marginBottom: 2 }}>
                        <strong style={{ color: ep.color }}>{ep.source}</strong>
                        <span>· {formatRelativeTime(ep.publishedAt)}</span>
                        {ep.duration && <span className="tabular">· {ep.duration}</span>}
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-strong)', lineHeight: 1.32 }}>{ep.title}</div>
                      {ep.summary && (
                        <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', marginTop: 2, lineHeight: 1.35 }}>{ep.summary}</div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
