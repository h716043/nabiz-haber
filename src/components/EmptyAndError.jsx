import React from 'react';
import { Newspaper, RefreshCw } from 'lucide-react';

export function NewsSkeleton() {
  return (
    <div>
      <div className="front-hero" style={{ borderBottom: 0 }}>
        <div className="hero-lead" style={{ cursor: 'default' }}>
          <div className="skeleton" style={{ aspectRatio: '16 / 9', borderRadius: 0 }} />
          <div className="hero-lead-body">
            <div className="skeleton" style={{ height: 14, width: 120 }} />
            <div className="skeleton" style={{ height: 30, width: '92%' }} />
            <div className="skeleton" style={{ height: 30, width: '74%' }} />
            <div className="skeleton" style={{ height: 16, width: '96%', marginTop: 6 }} />
            <div className="skeleton" style={{ height: 16, width: '80%' }} />
          </div>
        </div>
        <div className="hero-side-stack">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="side-card" style={{ cursor: 'default' }}>
              <div className="skeleton" style={{ width: 108, height: 81, flexShrink: 0 }} />
              <div className="side-card-body">
                <div className="skeleton" style={{ height: 12, width: 70 }} />
                <div className="skeleton" style={{ height: 16, width: '100%' }} />
                <div className="skeleton" style={{ height: 16, width: '80%' }} />
              </div>
            </div>
          ))}
        </div>
        <div className="wire-panel">
          <div className="wire-header">
            <div className="skeleton" style={{ height: 14, width: 140 }} />
          </div>
          <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div className="skeleton" style={{ height: 10, width: 80 }} />
                <div className="skeleton" style={{ height: 14, width: '100%' }} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="news-grid">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="news-card" style={{ cursor: 'default' }}>
            <div className="skeleton" style={{ aspectRatio: '16 / 10', borderRadius: 0 }} />
            <div className="news-card-body">
              <div className="skeleton" style={{ height: 12, width: 90 }} />
              <div className="skeleton" style={{ height: 18, width: '95%' }} />
              <div className="skeleton" style={{ height: 18, width: '78%' }} />
              <div className="skeleton" style={{ height: 13, width: '100%', marginTop: 4 }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="empty-state">
      <Newspaper size={36} color="var(--ink-muted)" strokeWidth={1.5} />
      <h3>{title}</h3>
      <p>{description}</p>
      {actionLabel && onAction && (
        <button type="button" className="btn-secondary" onClick={onAction}>
          <RefreshCw size={14} />
          {actionLabel}
        </button>
      )}
    </div>
  );
}
