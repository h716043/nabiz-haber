import React, { useMemo, useState } from 'react';
import { Newspaper, Printer, X } from 'lucide-react';
import { formatMastheadDate, getCategoryLabel } from '../utils/format.js';

const EDITION_CATS = ['gundem', 'ekonomi', 'dunya', 'teknoloji', 'spor', 'saglik', 'kultur'];

export function PrintEditionModal({ open, onClose, articles = [] }) {
  const [selected, setSelected] = useState(['gundem', 'ekonomi', 'dunya', 'teknoloji']);

  const edition = useMemo(() => {
    const lead = [...articles]
      .sort((a, b) => (b.clusterSize || 1) - (a.clusterSize || 1) || b.publishedAt - a.publishedAt)[0] || null;
    const sections = selected.map((cat) => ({
      cat,
      items: articles
        .filter((a) => a.id !== lead?.id && (a.categories || [a.category]).includes(cat))
        .slice(0, 4),
    }));
    return { lead, sections };
  }, [articles, selected]);

  if (!open) return null;

  const toggleCat = (cat) => {
    setSelected((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  return (
    <div className="modal-backdrop print-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card print-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 880 }}>
        <div className="modal-header no-print">
          <div>
            <h2 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Newspaper size={20} color="var(--accent-crimson)" />
              Bugünün NABIZ Baskısı (A4 / PDF)
            </h2>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
              Seçili kategorilerle kişisel sabah gazetenizi PDF olarak kaydedin veya yazdırın
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn-primary" style={{ height: 34, fontSize: 12.5 }} onClick={() => window.print()}>
              <Printer size={14} /> Yazdır / PDF Kaydet
            </button>
            <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
              <X size={17} />
            </button>
          </div>
        </div>

        <div className="no-print" style={{ padding: '10px 20px', borderBottom: '1px solid var(--border)', display: 'flex', gap: 6, flexWrap: 'wrap', background: 'var(--bg-elevated)' }}>
          {EDITION_CATS.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`filter-pill-btn ${selected.includes(cat) ? 'active' : ''}`}
              onClick={() => toggleCat(cat)}
            >
              {getCategoryLabel(cat)}
            </button>
          ))}
        </div>

        <div className="modal-body print-sheet">
          <div style={{ borderBottom: '3px double var(--ink-strong)', paddingBottom: 10, marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 38, fontWeight: 700, letterSpacing: '0.06em', lineHeight: 1, color: 'var(--ink-strong)' }}>
                NABIZ
              </div>
              <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.16em', color: 'var(--ink-muted)' }}>
                Kişisel Günlük Baskı · haber.yildizhanpos.com
              </div>
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-secondary)' }}>
              {formatMastheadDate(new Date())}
            </div>
          </div>

          {edition.lead && (
            <div style={{ borderBottom: '1px solid var(--border)', paddingBottom: 16, marginBottom: 18 }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.12em', color: 'var(--accent-crimson)', marginBottom: 4 }}>
                MANŞET · {edition.lead.source}
              </div>
              <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 28, lineHeight: 1.18, margin: '0 0 8px', color: 'var(--ink-strong)' }}>
                {edition.lead.title}
              </h1>
              {edition.lead.summary && (
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: 'var(--ink)' }}>
                  {edition.lead.summary}
                </p>
              )}
            </div>
          )}

          <div className="print-cols">
            {edition.sections.map(({ cat, items }) =>
              items.length > 0 ? (
                <div key={cat} className="print-section">
                  <h3 style={{ margin: '0 0 8px', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.1em', borderBottom: '1px solid var(--ink-strong)', paddingBottom: 4, color: 'var(--ink-strong)' }}>
                    {getCategoryLabel(cat)}
                  </h3>
                  {items.map((a) => (
                    <div key={a.id} style={{ marginBottom: 10, paddingBottom: 8, borderBottom: '1px dotted var(--border-strong)' }}>
                      <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: 14, lineHeight: 1.28, color: 'var(--ink-strong)' }}>
                        {a.title}
                      </div>
                      <div style={{ fontSize: 10.5, color: 'var(--ink-muted)', marginTop: 2 }}>{a.source}</div>
                      {a.summary && (
                        <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 3, lineHeight: 1.4 }}>
                          {a.summary.slice(0, 140)}{a.summary.length > 140 ? '…' : ''}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : null
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
