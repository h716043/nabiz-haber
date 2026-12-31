import React, { useEffect, useState } from 'react';
import { Calendar, Clock, ExternalLink, FileText, Loader2, MapPin, Sunrise, X } from 'lucide-react';
import { apiUrl } from '../utils/api.js';
import { getCityUtilityLinks } from '../../shared/cities.js';

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  const now = new Date();
  const diffDays = Math.ceil((target.getTime() - now.getTime()) / 86400_000);
  if (diffDays <= 0) return 'Bugün';
  if (diffDays === 1) return 'Yarın';
  return `${diffDays} gün`;
}

export function MorningModal({ open, onClose, cityId = 'istanbul', cityName = 'İstanbul' }) {
  const [tab, setTab] = useState('morning');
  const [data, setData] = useState(null);
  const [official, setOfficial] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingOfficial, setLoadingOfficial] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    fetch(apiUrl(`/api/morning?city=${encodeURIComponent(cityId)}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [open, cityId]);

  useEffect(() => {
    if (!open || tab !== 'official' || official) return;
    setLoadingOfficial(true);
    fetch(apiUrl('/api/official'))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setOfficial(d))
      .catch(() => setOfficial(null))
      .finally(() => setLoadingOfficial(false));
  }, [open, tab, official]);

  if (!open) return null;

  const pt = data?.prayerTimes;
  const cityLinks = getCityUtilityLinks(cityId);

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Sunrise size={20} color="var(--accent-amber)" />
              Sabah, Takvim & Resmi Gazete
            </h2>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
              {cityName} namaz vakitleri, tatiller, ekonomi ve Resmi Gazete özeti
            </div>
          </div>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>

        <div className="modal-tabs">
          <button type="button" className={`cat-tab ${tab === 'morning' ? 'active' : ''}`} onClick={() => setTab('morning')}>
            Sabah & Takvim
          </button>
          <button type="button" className={`cat-tab ${tab === 'official' ? 'active' : ''}`} onClick={() => setTab('official')}>
            <FileText size={13} /> Resmi Gazete & TBMM
          </button>
        </div>

        <div className="modal-body">
          {tab === 'official' ? (
            loadingOfficial ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, padding: 28, color: 'var(--ink-muted)' }}>
                <Loader2 size={16} className="spin" /> Resmi Gazete yükleniyor…
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-strong)' }}>
                    {official?.issueLabel || 'Güncel Resmi Gazete'}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <a href={official?.pdfUrl || 'https://www.resmigazete.gov.tr/'} target="_blank" rel="noopener noreferrer" className="btn-secondary" style={{ height: 28, padding: '0 10px', fontSize: 11.5 }}>
                      Tam PDF <ExternalLink size={11} />
                    </a>
                    <a href={official?.tbmmUrl || 'https://www.tbmm.gov.tr/yasama/kanun-teklifleri'} target="_blank" rel="noopener noreferrer" className="btn-secondary" style={{ height: 28, padding: '0 10px', fontSize: 11.5 }}>
                      TBMM <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
                {official?.items?.length > 0 ? (
                  <div className="related-list">
                    {official.items.map((item) => (
                      <a key={item.id} href={item.url} target="_blank" rel="noopener noreferrer" className="related-item">
                        <div style={{ minWidth: 0 }}>
                          <span className="src-pill" style={{ fontSize: 10, marginBottom: 4, display: 'inline-block' }}>
                            {item.category}{item.isPdf ? ' · PDF' : ''}
                          </span>
                          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink-strong)', lineHeight: 1.38 }}>
                            {item.title}
                          </div>
                        </div>
                        <ExternalLink size={13} color="var(--ink-muted)" style={{ flexShrink: 0 }} />
                      </a>
                    ))}
                  </div>
                ) : (
                  <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                    {official?.error || 'Şu an Resmi Gazete başlıkları alınamadı. Yukarıdaki bağlantılardan doğrudan açabilirsiniz.'}
                  </p>
                )}
              </>
            )
          ) : loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, padding: 28, color: 'var(--ink-muted)' }}>
              <Loader2 size={16} className="spin" /> Bilgiler yükleniyor…
            </div>
          ) : (
            <>
              {pt && (
                <div style={{ marginBottom: 20 }}>
                  <h3 className="related-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Clock size={13} /> {pt.city} Namaz Vakitleri (Diyanet)
                  </h3>
                  <div className="prayer-grid">
                    {[
                      ['İmsak', pt.imsak],
                      ['Güneş', pt.gunes],
                      ['Öğle', pt.ogle],
                      ['İkindi', pt.ikindi],
                      ['Akşam', pt.aksam],
                      ['Yatsı', pt.yatsi],
                    ].map(([label, time]) => (
                      <div key={label} className="prayer-cell">
                        <span>{label}</span>
                        <strong className="tabular">{time}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ marginBottom: 20 }}>
                <h3 className="related-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <MapPin size={13} /> {cityLinks.city} Hızlı Şehir Araçları
                </h3>
                <div className="chip-list" style={{ marginTop: 4 }}>
                  {[
                    ['Nöbetçi Eczane', cityLinks.pharmacyUrl],
                    ['Trafik', cityLinks.trafficUrl],
                    ['MGM Tahmin', cityLinks.mgmUrl],
                    ['Elektrik Kesintisi', cityLinks.outageUrl],
                    ['Yerel Haberler', cityLinks.localNewsSearchUrl],
                  ].map(([label, href]) => (
                    <a
                      key={label}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="kw-preset"
                      style={{ textDecoration: 'none', borderStyle: 'solid' }}
                    >
                      {label} <ExternalLink size={10} />
                    </a>
                  ))}
                </div>
              </div>

              {data?.upcomingHolidays?.length > 0 && (
                <div style={{ marginBottom: 20 }}>
                  <h3 className="related-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Calendar size={13} /> Yaklaşan Resmi Tatiller
                  </h3>
                  <div className="related-list">
                    {data.upcomingHolidays.map((h) => (
                      <div key={`${h.date}-${h.name}`} className="related-item">
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--ink-strong)' }}>{h.name}</div>
                          <div className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                            {new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long' }).format(new Date(`${h.date}T12:00:00`))}
                          </div>
                        </div>
                        <span className="badge-cluster tabular">{daysUntil(`${h.date}T12:00:00`)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {data?.econCalendar?.length > 0 && (
                <div>
                  <h3 className="related-title">Ekonomi Takvimi</h3>
                  <div className="related-list">
                    {data.econCalendar.map((ev) => (
                      <a
                        key={ev.id}
                        href={ev.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="related-item"
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--ink-strong)' }}>{ev.title}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{ev.note}</div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                          {ev.date && <span className="badge-first tabular">{daysUntil(ev.date)}</span>}
                          <ExternalLink size={13} color="var(--ink-muted)" />
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
