import React from 'react';
import { Pause, Play, Radio, SkipBack, SkipForward, X } from 'lucide-react';

export function RadioPlayer({ radio }) {
  if (!radio?.isOpen || !radio.currentItem) return null;

  return (
    <div className="radio-bar" role="region" aria-label="Sesli haber radyo oynatıcısı">
      <div className="radio-inner">
        <div className="radio-meta">
          <span className={`radio-icon ${radio.speaking && !radio.paused ? 'live' : ''}`}>
            <Radio size={15} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="radio-sub">
              {radio.modeLabel} · {radio.index + 1}/{radio.total}
            </div>
            <div className="radio-title">{radio.currentItem.title}</div>
          </div>
        </div>

        <div className="radio-controls">
          <button
            type="button"
            className="radio-btn"
            disabled={radio.index <= 0}
            onClick={radio.prev}
            aria-label="Önceki haber"
            title="Önceki"
          >
            <SkipBack size={15} />
          </button>
          <button
            type="button"
            className="radio-btn primary"
            onClick={radio.togglePause}
            aria-label={radio.speaking && !radio.paused ? 'Duraklat' : 'Oynat'}
            title={radio.speaking && !radio.paused ? 'Duraklat' : 'Oynat'}
          >
            {radio.speaking && !radio.paused ? (
              <Pause size={15} fill="currentColor" />
            ) : (
              <Play size={15} fill="currentColor" />
            )}
          </button>
          <button
            type="button"
            className="radio-btn"
            disabled={radio.index >= radio.total - 1}
            onClick={radio.next}
            aria-label="Sonraki haber"
            title="Sonraki"
          >
            <SkipForward size={15} />
          </button>
          <button
            type="button"
            className="radio-rate tabular"
            onClick={radio.cycleRate}
            title="Okuma hızı"
          >
            {radio.rate}×
          </button>
          <button
            type="button"
            className="radio-btn"
            onClick={radio.stop}
            aria-label="Radyoyu kapat"
            title="Kapat"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
