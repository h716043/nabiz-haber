import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Download, Loader2, Plus, QrCode, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import { getCategoryLabel } from '../utils/format.js';
import { apiUrl } from '../utils/api.js';

export function SourcesModal({
  open,
  onClose,
  sources = [],
  groups = [],
  disabledSources = [],
  onToggleSource,
  onEnableAll,
  onDisableGroup,
  customFeeds = [],
  onAddCustomFeed,
  onRemoveCustomFeed,
  edgeHealth = null,
  onExportBackup,
  onImportBackup,
  onCreateSync,
  onPullSync,
}) {
  const [tab, setTab] = useState('sources');
  const fileRef = useRef(null);
  const [health, setHealth] = useState(null);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [syncCode, setSyncCode] = useState('');
  const [syncQr, setSyncQr] = useState('');
  const [syncInput, setSyncInput] = useState('');
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncError, setSyncError] = useState('');

  const [newUrl, setNewUrl] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('gundem');
  const [validating, setValidating] = useState(false);
  const [valError, setValError] = useState('');
  const [valPreview, setValPreview] = useState(null);

  useEffect(() => {
    if (!open || tab !== 'health') return;
    if (edgeHealth && edgeHealth.feeds?.length > 0) {
      setHealth(edgeHealth);
      setLoadingHealth(false);
      return;
    }
    setLoadingHealth(true);
    fetch(apiUrl('/api/health'))
      .then((r) => r.json())
      .then((d) => setHealth(d))
      .catch(() => setHealth(null))
      .finally(() => setLoadingHealth(false));
  }, [open, tab, edgeHealth]);

  if (!open) return null;

  async function handleValidateAndAdd(e) {
    e.preventDefault();
    setValError('');
    setValPreview(null);
    if (!newUrl.trim()) return;
    setValidating(true);
    try {
      const res = await fetch(apiUrl('/api/feeds/validate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: newUrl.trim(), name: newName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setValError(data.error || 'RSS adresi doğrulanamadı.');
        return;
      }
      const feedObj = {
        url: data.url,
        name: newName.trim() || data.title || 'Özel Kaynak',
        short: (newName.trim() || data.title || 'RSS').slice(0, 3).toUpperCase(),
        category: newCategory,
      };
      onAddCustomFeed(feedObj);
      setValPreview(data);
      setNewUrl('');
      setNewName('');
    } catch {
      setValError('Sunucu bağlantısı sırasında hata oluştu.');
    } finally {
      setValidating(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Kaynaklar ve Yayın Sağlığı</h2>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>

        <div className="modal-tabs">
          <button
            type="button"
            className={`cat-tab ${tab === 'sources' ? 'active' : ''}`}
            onClick={() => setTab('sources')}
          >
            Yayın Kaynakları ({sources.length})
          </button>
          <button
            type="button"
            className={`cat-tab ${tab === 'custom' ? 'active' : ''}`}
            onClick={() => setTab('custom')}
          >
            Özel RSS Ekle ({customFeeds.length})
          </button>
          <button
            type="button"
            className={`cat-tab ${tab === 'health' ? 'active' : ''}`}
            onClick={() => setTab('health')}
          >
            Yayın Sağlığı
          </button>
          <button
            type="button"
            className={`cat-tab ${tab === 'backup' ? 'active' : ''}`}
            onClick={() => setTab('backup')}
          >
            Yedekleme
          </button>
        </div>

        <div className="modal-body">
          {tab === 'sources' && (
            <>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 16,
                  fontSize: 13,
                  color: 'var(--ink-secondary)',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <span>
                  {sources.length - disabledSources.length} / {sources.length} kaynak aktif
                </span>
                {disabledSources.length > 0 && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ height: 32, padding: '0 12px', fontSize: 12 }}
                    onClick={onEnableAll}
                  >
                    Tümünü Aktifleştir
                  </button>
                )}
              </div>

              {groups.map((grp) => {
                const grpSources = sources.filter((s) => s.group === grp.id);
                if (!grpSources.length) return null;
                return (
                  <div key={grp.id} className="source-group-block">
                    <div className="source-group-head">
                      <h4>{grp.label}</h4>
                      <button
                        type="button"
                        onClick={() => onDisableGroup(grp.id, grpSources.map((s) => s.name))}
                        style={{
                          background: 'none',
                          border: 0,
                          fontSize: 11.5,
                          fontWeight: 600,
                          color: 'var(--accent-navy)',
                        }}
                      >
                        Grubu aç/kapat
                      </button>
                    </div>
                    <div className="source-grid">
                      {grpSources.map((src) => {
                        const enabled = !disabledSources.includes(src.name);
                        return (
                          <button
                            key={src.name}
                            type="button"
                            className={`source-tile ${enabled ? 'enabled' : 'disabled'}`}
                            onClick={() => onToggleSource(src.name)}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 600, fontSize: 13.5, color: 'var(--ink-strong)' }}>
                                <span className="src-dot" style={{ background: src.color }} />
                                <span>{src.name}</span>
                              </div>
                              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 2 }}>
                                {src.feedCount} akış · {src.categories.map(getCategoryLabel).slice(0, 3).join(', ')}
                              </div>
                            </div>
                            <span
                              style={{
                                width: 22,
                                height: 22,
                                borderRadius: 6,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                background: enabled ? 'var(--ink-strong)' : 'var(--bg-subtle)',
                                color: enabled ? 'var(--bg-surface)' : 'transparent',
                                flexShrink: 0,
                              }}
                            >
                              <Check size={13} />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {tab === 'custom' && (
            <>
              <p style={{ marginTop: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                İstediğin yerel gazete, blog veya yabancı haber kaynağının RSS / Atom adresini ekle.
                Eklenen adresler sunucu tarafından doğrulanır ve tarayıcında saklanır.
              </p>

              <form onSubmit={handleValidateAndAdd}>
                <div className="form-row">
                  <input
                    type="url"
                    className="text-input"
                    placeholder="https://ornek.com/rss.xml"
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    required
                  />
                </div>
                <div className="form-row">
                  <input
                    type="text"
                    className="text-input"
                    placeholder="Kaynak adı (opsiyonel)"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                  />
                  <select
                    className="filter-select"
                    style={{ height: 38 }}
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                  >
                    <option value="gundem">Gündem</option>
                    <option value="ekonomi">Ekonomi</option>
                    <option value="dunya">Dünya</option>
                    <option value="teknoloji">Teknoloji</option>
                    <option value="spor">Spor</option>
                    <option value="saglik">Sağlık</option>
                    <option value="kultur">Kültür & Sanat</option>
                  </select>
                  <button type="submit" className="btn-primary" style={{ height: 38 }} disabled={validating}>
                    {validating ? <Loader2 size={15} className="spin" /> : <Plus size={15} />}
                    Doğrula ve Ekle
                  </button>
                </div>
              </form>

              {valError && (
                <div style={{ color: 'var(--down)', background: 'var(--down-soft)', padding: '10px 12px', borderRadius: 8, fontSize: 13, marginBottom: 14 }}>
                  {valError}
                </div>
              )}

              {valPreview && (
                <div style={{ color: 'var(--up)', background: 'var(--up-soft)', padding: '10px 12px', borderRadius: 8, fontSize: 13, marginBottom: 14 }}>
                  <strong>{valPreview.title}</strong> eklendi ({valPreview.itemCount} haber bulundu).
                </div>
              )}

              {customFeeds.length > 0 ? (
                <div style={{ marginTop: 18 }}>
                  <h4 style={{ margin: '0 0 8px', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ink-secondary)' }}>
                    Ekli Özel Kaynaklar
                  </h4>
                  {customFeeds.map((f) => (
                    <div
                      key={f.url}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '10px 12px',
                        border: '1px solid var(--border)',
                        borderRadius: 8,
                        marginBottom: 8,
                        background: 'var(--bg-elevated)',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--ink-strong)' }}>
                          {f.name} · <span style={{ fontWeight: 500, fontSize: 12, color: 'var(--ink-muted)' }}>{getCategoryLabel(f.category)}</span>
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {f.url}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="icon-btn square"
                        onClick={() => onRemoveCustomFeed(f.url)}
                        title="Kaldır"
                        aria-label="Kaldır"
                      >
                        <Trash2 size={14} color="var(--down)" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 18 }}>
                  Henüz özel RSS kaynağı eklenmedi.
                </p>
              )}
            </>
          )}

          {tab === 'health' && (
            <>
              {loadingHealth ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 24, justifyContent: 'center', color: 'var(--ink-muted)' }}>
                  <Loader2 size={16} className="spin" />
                  <span>Kaynak durumları kontrol ediliyor…</span>
                </div>
              ) : health ? (
                <>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: 10,
                      marginBottom: 16,
                    }}
                  >
                    <div style={{ padding: 12, borderRadius: 8, background: 'var(--up-soft)', textAlign: 'center' }}>
                      <div className="tabular" style={{ fontSize: 22, fontWeight: 700, color: 'var(--up)' }}>
                        {health.summary.ok}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>Sağlıklı</div>
                    </div>
                    <div style={{ padding: 12, borderRadius: 8, background: 'var(--accent-amber-soft)', textAlign: 'center' }}>
                      <div className="tabular" style={{ fontSize: 22, fontWeight: 700, color: 'var(--accent-amber)' }}>
                        {health.summary.slow}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>Yavaş (&gt;3 sn)</div>
                    </div>
                    <div style={{ padding: 12, borderRadius: 8, background: 'var(--down-soft)', textAlign: 'center' }}>
                      <div className="tabular" style={{ fontSize: 22, fontWeight: 700, color: 'var(--down)' }}>
                        {health.summary.error}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>Hata</div>
                    </div>
                  </div>

                  <div style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
                    {health.feeds.map((f) => (
                      <div key={f.id} className="health-row">
                        <span className={`health-dot ${f.status}`} title={f.error || f.status} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, color: 'var(--ink-strong)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {f.source} — {f.healthLabel || getCategoryLabel(f.category)}
                          </div>
                          {f.error && (
                            <div style={{ fontSize: 11, color: 'var(--down)' }}>{f.error}</div>
                          )}
                        </div>
                        <span className="hide-xs" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                          {f.short}
                        </span>
                        <span className="tabular" style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                          {f.latencyMs} ms
                        </span>
                        <span className="tabular" style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, textAlign: 'right' }}>
                          {f.itemCount} haber
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p style={{ color: 'var(--ink-muted)' }}>Durum bilgisi alınamadı.</p>
              )}
            </>
          )}

          {tab === 'backup' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 14, background: 'var(--bg-elevated)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 14, color: 'var(--ink-strong)', marginBottom: 6 }}>
                  <QrCode size={16} color="var(--accent-crimson)" />
                  Kod / QR ile Cihazlar Arası Eşitleme (Üyeliksiz)
                </div>
                <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                  Kısa bir kod veya QR oluşturup telefon/bilgisayar arasında kayıtlı haber, gizlenen kelimeler,
                  takip listesi ve özel RSS kaynaklarını 30 gün boyunca şifresiz profil açmadan eşitleyebilirsin.
                </p>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ height: 36, fontSize: 12.5 }}
                    disabled={syncBusy}
                    onClick={async () => {
                      setSyncBusy(true);
                      setSyncError('');
                      try {
                        const code = await onCreateSync?.(syncCode || undefined);
                        if (code) {
                          setSyncCode(code);
                          const qrUrl = await QRCode.toDataURL(`https://haber.yildizhanpos.com/?sync=${code}`, { width: 168, margin: 1 });
                          setSyncQr(qrUrl);
                        }
                      } catch (err) {
                        setSyncError(err?.message || 'Eşitleme kodu oluşturulamadı.');
                      } finally {
                        setSyncBusy(false);
                      }
                    }}
                  >
                    {syncBusy ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />}
                    {syncCode ? 'Ayarları Koda Güncelle' : 'Eşitleme Kodu & QR Oluştur'}
                  </button>
                </div>

                {syncCode && (
                  <div className="sync-qr-box">
                    {syncQr && <img src={syncQr} alt={`QR Eşitleme ${syncCode}`} width="132" height="132" style={{ borderRadius: 8, background: '#fff', padding: 4 }} />}
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Eşitleme Kodun</div>
                      <div className="tabular" style={{ fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 700, letterSpacing: '0.14em', color: 'var(--ink-strong)' }}>
                        {syncCode}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                        Diğer cihazda QR kodu okut veya bu 6 haneli kodu aşağıya yaz. (30 gün geçerli)
                      </div>
                    </div>
                  </div>
                )}

                <form
                  className="form-row"
                  style={{ marginTop: 12, marginBottom: 0 }}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const clean = syncInput.trim().toUpperCase();
                    if (!clean) return;
                    setSyncBusy(true);
                    setSyncError('');
                    try {
                      await onPullSync?.(clean);
                      setSyncCode(clean);
                      setSyncInput('');
                    } catch (err) {
                      setSyncError(err?.message || 'Koddan eşitleme alınamadı.');
                    } finally {
                      setSyncBusy(false);
                    }
                  }}
                >
                  <input
                    type="text"
                    className="text-input tabular"
                    style={{ fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.12em', height: 36 }}
                    maxLength={6}
                    placeholder="Başka cihazdan 6 haneli kod…"
                    value={syncInput}
                    onChange={(e) => setSyncInput(e.target.value)}
                  />
                  <button type="submit" className="btn-secondary" style={{ height: 36, fontSize: 12.5 }} disabled={syncBusy || syncInput.trim().length < 6}>
                    Kodu Uygula
                  </button>
                </form>

                {syncError && (
                  <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--down)' }}>{syncError}</div>
                )}
              </div>

              <div>
                <h4 style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--ink-strong)' }}>Dosya Yedeği (JSON)</h4>
                <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                  Tüm tercihlerini tek bir JSON dosyası olarak bilgisayarına indirip saklayabilir veya geri yükleyebilirsin.
                </p>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={onExportBackup}
                  >
                    <Download size={15} />
                    Tüm Ayarları Dışa Aktar (JSON)
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => fileRef.current?.click()}
                  >
                    <Upload size={15} />
                    Yedek Dosyası İçe Aktar
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/json,.json"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file && onImportBackup) onImportBackup(file);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
