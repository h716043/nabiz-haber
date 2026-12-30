import React, { useState } from 'react';
import { Bell, EyeOff, Plus, X } from 'lucide-react';

const PRESETS = [
  'deprem',
  'faiz',
  'enflasyon',
  'merkez bankası',
  'dolar',
  'altın',
  'yapay zeka',
  'asgari ücret',
  'beşiktaş',
  'galatasaray',
  'fenerbahçe',
  'trabzonspor',
  'istanbul',
  'ankara',
  'izmir',
];

const MUTE_PRESETS = ['burç', 'rüya tabiri', 'masterchef', 'survivor', 'magazin', 'resmi ilan'];

export function KeywordsModal({
  open,
  onClose,
  keywords = [],
  onAddKeyword,
  onRemoveKeyword,
  mutedKeywords = [],
  onAddMutedKeyword,
  onRemoveMutedKeyword,
  notificationsEnabled,
  onToggleNotifications,
  pushSubscribed = false,
  pushBusy = false,
  onTogglePush,
}) {
  const [tab, setTab] = useState('watch');
  const [input, setInput] = useState('');
  const [muteInput, setMuteInput] = useState('');

  if (!open) return null;

  function handleSubmit(e) {
    e.preventDefault();
    const clean = input.trim();
    if (!clean) return;
    onAddKeyword(clean);
    setInput('');
  }

  const unusedPresets = PRESETS.filter(
    (p) => !keywords.some((k) => k.toLocaleLowerCase('tr-TR') === p)
  );

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Bell size={19} color="var(--accent-amber)" />
            Anahtar Kelime Takibi
          </h2>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>

        <div className="modal-tabs">
          <button
            type="button"
            className={`cat-tab ${tab === 'watch' ? 'active' : ''}`}
            onClick={() => setTab('watch')}
          >
            Takip Edilenler ({keywords.length})
          </button>
          <button
            type="button"
            className={`cat-tab ${tab === 'mute' ? 'active' : ''}`}
            onClick={() => setTab('mute')}
          >
            <EyeOff size={13} />
            Gizlenenler ({mutedKeywords.length})
          </button>
        </div>

        <div className="modal-body">
          {tab === 'mute' ? (
            <>
              <p style={{ marginTop: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                Görmek istemediğin kelime veya konuları ekle. Başlığında veya özetinde bu kelimeler
                geçen haberler akışta otomatik gizlenir.
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = muteInput.trim();
                  if (!clean) return;
                  onAddMutedKeyword?.(clean);
                  setMuteInput('');
                }}
                className="form-row"
              >
                <input
                  type="text"
                  className="text-input"
                  placeholder="Örn: masterchef, magazin, burç…"
                  value={muteInput}
                  onChange={(e) => setMuteInput(e.target.value)}
                />
                <button type="submit" className="btn-primary" style={{ height: 38 }}>
                  <Plus size={15} />
                  Gizle
                </button>
              </form>

              {mutedKeywords.length > 0 && (
                <div className="chip-list" style={{ marginTop: 12 }}>
                  {mutedKeywords.map((mk) => (
                    <span
                      key={mk}
                      className="kw-chip"
                      style={{
                        background: 'var(--down-soft)',
                        borderColor: 'var(--accent-crimson-border)',
                        color: 'var(--down)',
                      }}
                    >
                      {mk}
                      <button
                        type="button"
                        onClick={() => onRemoveMutedKeyword?.(mk)}
                        aria-label={`${mk} gizleme kuralını kaldır`}
                        style={{ background: 'none', border: 0, padding: 0, display: 'inline-flex', color: 'inherit' }}
                      >
                        <X size={13} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div style={{ marginTop: 18 }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ink-muted)' }}>
                  Hızlı Gizleme Önerileri
                </div>
                <div className="chip-list">
                  {MUTE_PRESETS.filter(
                    (p) => !mutedKeywords.some((k) => k.toLocaleLowerCase('tr-TR') === p)
                  ).map((p) => (
                    <button
                      key={p}
                      type="button"
                      className="kw-preset"
                      onClick={() => onAddMutedKeyword?.(p)}
                    >
                      <Plus size={11} />
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <p style={{ marginTop: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                İlgilendiğin konu, kurum, takım veya şehirleri ekle. Eşleşen haberler akışta amber
                etiketle öne çıkar ve <strong>Takiptekiler</strong> sekmesinde toplanır.
              </p>

          <form onSubmit={handleSubmit} className="form-row">
            <input
              type="text"
              className="text-input"
              placeholder="Örn: deprem, faiz, yapay zeka…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" className="btn-primary" style={{ height: 38 }}>
              <Plus size={15} />
              Ekle
            </button>
          </form>

          {keywords.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ink-muted)' }}>
                Takip Edilenler ({keywords.length})
              </div>
              <div className="chip-list">
                {keywords.map((kw) => (
                  <span key={kw} className="kw-chip">
                    {kw}
                    <button
                      type="button"
                      onClick={() => onRemoveKeyword(kw)}
                      aria-label={`${kw} kelimesini kaldır`}
                      style={{ background: 'none', border: 0, padding: 0, display: 'inline-flex', color: 'inherit' }}
                    >
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {unusedPresets.length > 0 && (
            <div style={{ marginTop: 18 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ink-muted)' }}>
                Hızlı Öneriler
              </div>
              <div className="chip-list">
                {unusedPresets.map((p) => (
                  <button
                    key={p}
                    type="button"
                    className="kw-preset"
                    onClick={() => onAddKeyword(p)}
                  >
                    <Plus size={11} />
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div
            style={{
              marginTop: 22,
              paddingTop: 16,
              borderTop: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink-strong)' }}>
                Masaüstü Flaş Bildirimleri
              </div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                Sekme açıkken takip ettiğin kelimelerle yeni haber geldiğinde bildir.
              </div>
            </div>
            <button
              type="button"
              className={notificationsEnabled ? 'btn-primary' : 'btn-secondary'}
              style={{ height: 34, padding: '0 14px', fontSize: 12.5, flexShrink: 0 }}
              onClick={onToggleNotifications}
            >
              {notificationsEnabled ? 'Açık' : 'Aç'}
            </button>
          </div>

          {onTogglePush && (
            <div
              style={{
                marginTop: 14,
                paddingTop: 14,
                borderTop: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink-strong)' }}>
                  Arka Plan Deprem Push (M4.5+)
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  Tarayıcı kapalıyken bile büyük Türkiye depremlerinde kilit ekranı uyarısı al.
                </div>
              </div>
              <button
                type="button"
                className={pushSubscribed ? 'btn-primary' : 'btn-secondary'}
                style={{ height: 34, padding: '0 14px', fontSize: 12.5, flexShrink: 0 }}
                disabled={pushBusy}
                onClick={onTogglePush}
              >
                {pushBusy ? '…' : pushSubscribed ? 'Abone' : 'Abone Ol'}
              </button>
            </div>
          )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
