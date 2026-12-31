import React, { useMemo, useState } from 'react';
import { Clock, Download, Search, Trash2, X } from 'lucide-react';
import { formatFullDateTime, normalizeTr } from '../utils/format.js';

export function HistoryModal({
  open,
  onClose,
  history = [],
  notes = {},
  highlights = {},
  onClearHistory,
  onOpenArticle,
}) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const qNorm = normalizeTr(query);
    if (!qNorm) return history;
    return history.filter((h) => {
      const noteText = notes[h.id] || '';
      const hlText = (highlights[h.id] || []).join(' ');
      return normalizeTr(`${h.title} ${h.summary || ''} ${h.source} ${noteText} ${hlText}`).includes(qNorm);
    });
  }, [history, query, notes, highlights]);

  if (!open) return null;

  const exportNotesMarkdown = () => {
    const lines = ['# NABIZ Okuma Geçmişi & Notlar', ''];
    for (const h of history) {
      const n = notes[h.id];
      const hls = highlights[h.id] || [];
      if (!n && !hls.length && !query) continue;
      lines.push(`## ${h.title}`);
      lines.push(`- **Kaynak:** ${h.source} · **Tarih:** ${formatFullDateTime(h.readAt || h.publishedAt)}`);
      if (h.link) lines.push(`- **Bağlantı:** ${h.link}`);
      if (n) lines.push(`\n**Notum:** ${n}`);
      for (const quote of hls) lines.push(`\n> ${quote}`);
      lines.push('');
    }
    if (lines.length <= 2) {
      for (const h of history.slice(0, 50)) {
        lines.push(`- **${h.source}:** [${h.title}](${h.link || '#'})`);
      }
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nabiz-okuma-notlari-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Clock size={20} color="var(--accent-navy)" />
              30 Günlük Okuma Geçmişi & Notlar
            </h2>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
              Açtığın {history.length} haber, vurguların ve kişisel notların arasında çevrimdışı arama
            </div>
          </div>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>

        <div className="modal-body">
          <div className="form-row">
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: 12, color: 'var(--ink-muted)' }} />
              <input
                type="text"
                className="text-input"
                style={{ width: '100%', paddingLeft: 32 }}
                placeholder="Başlık, özet, kaynak veya notunda ara…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <button type="button" className="btn-secondary" style={{ height: 38, fontSize: 12.5 }} onClick={exportNotesMarkdown}>
              <Download size={14} /> Markdown (.md)
            </button>
            {history.length > 0 && (
              <button type="button" className="btn-secondary" style={{ height: 38, fontSize: 12.5, color: 'var(--down)' }} onClick={onClearHistory}>
                <Trash2 size={14} /> Temizle
              </button>
            )}
          </div>

          {filtered.length === 0 ? (
            <p style={{ color: 'var(--ink-muted)', fontSize: 13.5, textAlign: 'center', padding: 24 }}>
              Eşleşen okuma geçmişi bulunamadı.
            </p>
          ) : (
            <div className="related-list">
              {filtered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="related-item"
                  style={{ width: '100%', textAlign: 'left', flexDirection: 'column', alignItems: 'stretch', gap: 4, cursor: 'pointer' }}
                  onClick={() => {
                    onClose();
                    onOpenArticle?.(item);
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--ink-muted)' }}>
                    <strong style={{ color: 'var(--ink-strong)' }}>{item.source}</strong>
                    <span className="tabular">{formatFullDateTime(item.readAt || item.publishedAt)}</span>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--ink-strong)' }}>{item.title}</div>
                  {notes[item.id] && (
                    <div style={{ fontSize: 12, color: 'var(--accent-navy)', background: 'var(--bg-surface)', padding: '4px 8px', borderRadius: 4, borderLeft: '2px solid var(--accent-navy)' }}>
                      Not: {notes[item.id]}
                    </div>
                  )}
                  {(highlights[item.id] || []).slice(0, 2).map((q, i) => (
                    <div key={i} style={{ fontSize: 11.5, background: 'var(--accent-amber-soft)', color: 'var(--ink-strong)', padding: '3px 7px', borderRadius: 4 }}>
                      “{q.slice(0, 140)}{q.length > 140 ? '…' : ''}”
                    </div>
                  ))}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
