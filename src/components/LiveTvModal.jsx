import React from 'react';
import { ExternalLink, Tv, X } from 'lucide-react';

const LIVE_CHANNELS = [
  { name: 'TRT Haber', desc: 'Resmi canlı yayın', color: '#B91C1C', url: 'https://www.trthaber.com/canli-yayin-izle.html' },
  { name: 'TRT Spor', desc: 'Canlı spor yayını', color: '#0F766E', url: 'https://www.trtspor.com.tr/canli-yayin-izle/trt-spor' },
  { name: 'NTV', desc: 'Haber kanalı canlı', color: '#0369A1', url: 'https://www.ntv.com.tr/canli-yayin/ntv' },
  { name: 'Habertürk', desc: 'Canlı haber akışı', color: '#DC2626', url: 'https://www.haberturk.com/canliyayin' },
  { name: 'Bloomberg HT', desc: 'Canlı ekonomi & piyasa', color: '#0F172A', url: 'https://www.bloomberght.com/tv' },
  { name: 'CNN Türk', desc: 'Canlı haber yayını', color: '#991B1B', url: 'https://www.cnnturk.com/canli-yayin' },
  { name: 'Sözcü TV', desc: 'Resmi YouTube canlı', color: '#7F1D1D', url: 'https://www.youtube.com/@Sozcutelevizyonu/streams' },
  { name: 'Halk TV', desc: 'Resmi canlı yayın', color: '#1D4ED8', url: 'https://halktv.com.tr/canli-yayin' },
  { name: 'A Haber', desc: 'Resmi canlı yayın', color: '#B45309', url: 'https://www.ahaber.com.tr/webtv/canli-yayin' },
];

export function LiveTvModal({ open, onClose }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Tv size={19} color="var(--accent-crimson)" />
              Canlı Haber Yayınları
            </h2>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
              Kanalların resmi canlı yayın sayfalarına hızlı erişim
            </div>
          </div>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>
        <div className="modal-body">
          <div className="source-grid">
            {LIVE_CHANNELS.map((ch) => (
              <a
                key={ch.name}
                href={ch.url}
                target="_blank"
                rel="noopener noreferrer"
                className="source-tile enabled"
                style={{ textDecoration: 'none' }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 14, color: 'var(--ink-strong)' }}>
                    <span className="src-dot" style={{ background: ch.color }} />
                    <span>{ch.name}</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2 }}>{ch.desc}</div>
                </div>
                <ExternalLink size={14} color="var(--ink-muted)" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
