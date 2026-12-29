import React, { useState } from 'react';
import { Pause, Play, Zap } from 'lucide-react';
import { formatClock } from '../utils/format.js';

export function BreakingTicker({ items = [], onSelectArticle }) {
  const [paused, setPaused] = useState(false);

  if (!items.length) return null;
  const loopItems = [...items, ...items];

  return (
    <div className="ticker-bar" role="region" aria-label="Son dakika haber bandı">
      <div className="container ticker-inner">
        <div className="ticker-label">
          <Zap size={12} fill="currentColor" />
          <span>Son Dakika</span>
        </div>

        <div className="ticker-viewport">
          <div className={`ticker-track ${paused ? 'paused' : ''}`}>
            {loopItems.map((item, idx) => (
              <React.Fragment key={`${item.id}-${idx}`}>
                <button
                  type="button"
                  className="ticker-item"
                  onClick={() => onSelectArticle(item)}
                >
                  <span className="ticker-time tabular">{formatClock(item.publishedAt)}</span>
                  <span className="ticker-source">{item.short}</span>
                  <span>{item.title}</span>
                </button>
                <span className="ticker-sep" aria-hidden="true">•</span>
              </React.Fragment>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="ticker-toggle"
          onClick={() => setPaused((p) => !p)}
          title={paused ? 'Bandı devam ettir' : 'Bandı duraklat'}
          aria-label={paused ? 'Son dakika bandını oynat' : 'Son dakika bandını duraklat'}
        >
          {paused ? <Play size={12} fill="currentColor" /> : <Pause size={12} fill="currentColor" />}
        </button>
      </div>
    </div>
  );
}
