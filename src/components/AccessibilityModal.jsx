import React from 'react';
import { Accessibility, X } from 'lucide-react';

export function AccessibilityModal({ open, onClose, prefs = {}, onChange }) {
  if (!open) return null;

  const set = (key, val) => onChange({ ...prefs, [key]: val });

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Accessibility size={20} color="var(--accent-navy)" />
            Erişilebilirlik & Görünüm
          </h2>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-strong)', marginBottom: 6 }}>
              Arayüz Yazı Ölçeği
            </div>
            <div className="segmented">
              {[90, 100, 110, 125].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  className={`seg-btn ${(prefs.scale || 100) === pct ? 'active' : ''}`}
                  onClick={() => set('scale', pct)}
                >
                  %{pct}
                </button>
              ))}
            </div>
          </div>

          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
            <span>
              <strong style={{ fontSize: 13.5, display: 'block', color: 'var(--ink-strong)' }}>Rahat Satır Aralığı</strong>
              <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>Uzun haberlerde okunabilirliği artırır</span>
            </span>
            <input type="checkbox" checked={Boolean(prefs.relaxed)} onChange={(e) => set('relaxed', e.target.checked)} />
          </label>

          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
            <span>
              <strong style={{ fontSize: 13.5, display: 'block', color: 'var(--ink-strong)' }}>Yüksek Kontrast</strong>
              <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>Kenarlık ve metin karşıtlığını güçlendirir</span>
            </span>
            <input type="checkbox" checked={Boolean(prefs.highContrast)} onChange={(e) => set('highContrast', e.target.checked)} />
          </label>

          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
            <span>
              <strong style={{ fontSize: 13.5, display: 'block', color: 'var(--ink-strong)' }}>Disleksi Dostu Harf Aralığı</strong>
              <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>Daha geniş harf ve kelime aralığı uygular</span>
            </span>
            <input type="checkbox" checked={Boolean(prefs.dyslexia)} onChange={(e) => set('dyslexia', e.target.checked)} />
          </label>

          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
            <span>
              <strong style={{ fontSize: 13.5, display: 'block', color: 'var(--ink-strong)' }}>Güneş Vakitlerine Göre Otomatik Tema</strong>
              <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>Gündüz açık, akşam koyu temaya otomatik geçer</span>
            </span>
            <input type="checkbox" checked={Boolean(prefs.autoSunTheme)} onChange={(e) => set('autoSunTheme', e.target.checked)} />
          </label>
        </div>
      </div>
    </div>
  );
}
