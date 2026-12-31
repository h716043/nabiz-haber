import React, { useState } from 'react';
import { Bell, EyeOff, Loader2, Plus, Send, TrendingUp, Trash2, X } from 'lucide-react';
import { apiUrl } from '../utils/api.js';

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

const PRICE_ASSETS = [
  { id: 'USD', label: 'USD/TRY' },
  { id: 'EUR', label: 'EUR/TRY' },
  { id: 'GBP', label: 'GBP/TRY' },
  { id: 'GAU', label: 'Gram Altın (₺)' },
  { id: 'CEYREK', label: 'Çeyrek Altın (₺)' },
  { id: 'XAU', label: 'Ons Altın ($)' },
  { id: 'BTC', label: 'Bitcoin ($)' },
  { id: 'ETH', label: 'Ethereum ($)' },
];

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
  pushPrefs = {},
  onSavePushPrefs,
}) {
  const [tab, setTab] = useState('watch');
  const [input, setInput] = useState('');
  const [muteInput, setMuteInput] = useState('');
  const [alertAsset, setAlertAsset] = useState('USD');
  const [alertOp, setAlertOp] = useState('above');
  const [alertTarget, setAlertTarget] = useState('');
  const [whBusy, setWhBusy] = useState(false);
  const [whMsg, setWhMsg] = useState('');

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
          <button
            type="button"
            className={`cat-tab ${tab === 'alarms' ? 'active' : ''}`}
            onClick={() => setTab('alarms')}
          >
            <TrendingUp size={13} />
            Alarmlar ({(pushPrefs?.priceAlerts || []).length})
          </button>
        </div>

        <div className="modal-body">
          {tab === 'alarms' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                Arka plan push bildirimleri için kanal tercihlerini, gece sessiz saatlerini ve
                döviz/altın/kripto fiyat hedef alarmlarını belirle.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 12, border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-elevated)' }}>
                {[
                  ['quakes', 'Deprem Uyarıları (M4.5+)', 'M5.0+ depremler sessiz saatlerde de bildirilir'],
                  ['flash', 'Flaş / Son Dakika Bildirimi', 'Acil ve takip kelimesi eşleşen haberler'],
                  ['morningBrief', 'Sabah Özeti (08:00 TSİ)', 'Her sabah öne çıkan 2 manşeti gönderir'],
                ].map(([key, title, desc]) => {
                  const checked = key === 'quakes' ? pushPrefs?.quakes !== false : Boolean(pushPrefs?.[key]);
                  return (
                    <label key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, cursor: 'pointer' }}>
                      <span>
                        <strong style={{ fontSize: 13, color: 'var(--ink-strong)', display: 'block' }}>{title}</strong>
                        <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{desc}</span>
                      </span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => onSavePushPrefs?.({ ...pushPrefs, [key]: e.target.checked })}
                      />
                    </label>
                  );
                })}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 8, borderTop: '1px solid var(--border)', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-strong)' }}>Gece Sessiz Saatler (TSİ)</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input
                      type="time"
                      className="filter-select"
                      value={pushPrefs?.quietStart || '23:00'}
                      onChange={(e) => onSavePushPrefs?.({ ...pushPrefs, quietStart: e.target.value })}
                    />
                    <span style={{ color: 'var(--ink-muted)' }}>–</span>
                    <input
                      type="time"
                      className="filter-select"
                      value={pushPrefs?.quietEnd || '07:30'}
                      onChange={(e) => onSavePushPrefs?.({ ...pushPrefs, quietEnd: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div>
                <h4 style={{ margin: '0 0 8px', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ink-secondary)' }}>
                  Fiyat Hedef Alarmı Ekle
                </h4>
                <form
                  className="form-row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const num = Number(String(alertTarget).replace(',', '.'));
                    if (!Number.isFinite(num) || num <= 0) return;
                    const rule = { id: `${alertAsset}-${alertOp}-${num}`, asset: alertAsset, op: alertOp, target: num };
                    const cur = pushPrefs?.priceAlerts || [];
                    if (!cur.some((r) => r.id === rule.id)) {
                      onSavePushPrefs?.({ ...pushPrefs, priceAlerts: [...cur, rule] });
                    }
                    setAlertTarget('');
                  }}
                >
                  <select className="filter-select" style={{ height: 38 }} value={alertAsset} onChange={(e) => setAlertAsset(e.target.value)}>
                    {PRICE_ASSETS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
                  </select>
                  <select className="filter-select" style={{ height: 38 }} value={alertOp} onChange={(e) => setAlertOp(e.target.value)}>
                    <option value="above">Üstü (≥)</option>
                    <option value="below">Altı (≤)</option>
                  </select>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    className="text-input tabular"
                    style={{ minWidth: 100 }}
                    placeholder="Hedef fiyat"
                    value={alertTarget}
                    onChange={(e) => setAlertTarget(e.target.value)}
                  />
                  <button type="submit" className="btn-primary" style={{ height: 38 }}>
                    <Plus size={14} /> Ekle
                  </button>
                </form>

                {(pushPrefs?.priceAlerts || []).length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {(pushPrefs.priceAlerts || []).map((rule) => (
                      <div key={rule.id} className="related-item" style={{ padding: '8px 12px' }}>
                        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-strong)' }}>
                          {PRICE_ASSETS.find((a) => a.id === rule.asset)?.label || rule.asset}{' '}
                          <span style={{ color: rule.op === 'above' ? 'var(--up)' : 'var(--down)' }}>
                            {rule.op === 'above' ? '≥' : '≤'} {rule.target}
                          </span>
                        </span>
                        <button
                          type="button"
                          className="icon-btn square"
                          style={{ width: 28, height: 28 }}
                          onClick={() =>
                            onSavePushPrefs?.({
                              ...pushPrefs,
                              priceAlerts: (pushPrefs.priceAlerts || []).filter((r) => r.id !== rule.id),
                            })
                          }
                          aria-label="Alarmı sil"
                        >
                          <Trash2 size={13} color="var(--down)" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                    Henüz fiyat hedef alarmı eklenmedi. {!pushSubscribed && 'Alarmların arka planda gelmesi için Takip sekmesinden push aboneliğini aç.'}
                  </div>
                )}
              </div>

              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
                <h4 style={{ margin: '0 0 6px', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ink-secondary)' }}>
                  Telegram / Discord Otomatik Bildirim Çıkışı
                </h4>
                <p style={{ margin: '0 0 10px', fontSize: 12, color: 'var(--ink-muted)' }}>
                  Deprem (M4.5+) ve fiyat alarmları tetiklendiğinde kendi Discord webhook’una veya Telegram botuna mesaj at.
                </p>
                <div className="form-row">
                  <input
                    type="url"
                    className="text-input"
                    style={{ fontSize: 12 }}
                    placeholder="Discord Webhook URL (https://discord.com/api/webhooks/...)"
                    value={pushPrefs?.webhook?.discordUrl || ''}
                    onChange={(e) =>
                      onSavePushPrefs?.({
                        ...pushPrefs,
                        webhook: { ...(pushPrefs?.webhook || {}), discordUrl: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="form-row">
                  <input
                    type="text"
                    className="text-input"
                    style={{ fontSize: 12 }}
                    placeholder="Telegram Bot Token"
                    value={pushPrefs?.webhook?.telegramToken || ''}
                    onChange={(e) =>
                      onSavePushPrefs?.({
                        ...pushPrefs,
                        webhook: { ...(pushPrefs?.webhook || {}), telegramToken: e.target.value },
                      })
                    }
                  />
                  <input
                    type="text"
                    className="text-input"
                    style={{ fontSize: 12, maxWidth: 140 }}
                    placeholder="Chat ID"
                    value={pushPrefs?.webhook?.telegramChatId || ''}
                    onChange={(e) =>
                      onSavePushPrefs?.({
                        ...pushPrefs,
                        webhook: { ...(pushPrefs?.webhook || {}), telegramChatId: e.target.value },
                      })
                    }
                  />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ height: 34, fontSize: 12 }}
                    disabled={whBusy}
                    onClick={async () => {
                      setWhBusy(true);
                      setWhMsg('');
                      try {
                        const r = await fetch(apiUrl('/api/webhook-test'), {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify(pushPrefs?.webhook || {}),
                        });
                        const d = await r.json();
                        setWhMsg(r.ok ? 'Test mesajı gönderildi!' : d.error || 'Gönderilemedi.');
                      } catch {
                        setWhMsg('Bağlantı hatası.');
                      } finally {
                        setWhBusy(false);
                      }
                    }}
                  >
                    {whBusy ? <Loader2 size={13} className="spin" /> : <Send size={13} />}
                    Test Gönder
                  </button>
                  {whMsg && <span style={{ fontSize: 12, color: whMsg.includes('gönderildi') ? 'var(--up)' : 'var(--down)' }}>{whMsg}</span>}
                </div>
                <div style={{ marginTop: 10, fontSize: 11, color: 'var(--ink-muted)' }}>
                  Not: Native APK içinde tarayıcısız FCM push almak için kendi Firebase projenin <code>google-services.json</code> dosyasını eklemen gerekir.
                </div>
              </div>
            </div>
          ) : tab === 'mute' ? (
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
