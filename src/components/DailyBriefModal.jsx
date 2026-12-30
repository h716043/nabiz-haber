import React, { useMemo, useState } from 'react';
import { Copy, Flame, Headphones, Layers, Loader2, Sparkles, X } from 'lucide-react';
import { apiUrl } from '../utils/api.js';
import { formatRelativeTime, getCategoryLabel } from '../utils/format.js';

export function DailyBriefModal({
  open,
  onClose,
  articles = [],
  activeFeeds,
  totalFeeds,
  onOpenArticle,
  onListenBrief,
  onListenScript,
  onToast,
}) {
  const [aiBusy, setAiBusy] = useState(false);
  const brief = useMemo(() => {
    const topClusters = [...articles]
      .sort((a, b) => (b.clusterSize || 1) - (a.clusterSize || 1) || b.publishedAt - a.publishedAt)
      .slice(0, 7);

    const flashCount = articles.filter((a) => a.isFlash).length;
    const sourceFreq = new Map();
    for (const a of articles) sourceFreq.set(a.source, (sourceFreq.get(a.source) || 0) + 1);
    const topSource = Array.from(sourceFreq.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';

    const sections = ['gundem', 'ekonomi', 'dunya', 'teknoloji', 'spor'].map((cat) => ({
      cat,
      items: articles
        .filter((a) => (a.categories || [a.category]).includes(cat))
        .slice(0, 3),
    }));

    return { topClusters, flashCount, topSource, sections };
  }, [articles]);

  if (!open) return null;

  const copyTextBrief = async () => {
    const lines = [
      `NABIZ — Günün Özeti (${new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long' }).format(new Date())})`,
      '',
      'ÖNE ÇIKAN GELİŞMELER:',
      ...brief.topClusters.map(
        (c, i) => `${i + 1}. ${c.title} (${c.source}${c.clusterSize > 1 ? ` +${c.clusterSize - 1} kaynak` : ''})`
      ),
      '',
      'https://haber.yildizhanpos.com',
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onToast?.('Günün özeti kopyalandı.');
    } catch {
      onToast?.('Kopyalama başarısız.');
    }
  };

  const handleAiBulletin = async () => {
    setAiBusy(true);
    try {
      const res = await fetch(apiUrl('/api/ai-brief'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: brief.topClusters.slice(0, 6).map((c) => ({ title: c.title, source: c.source })),
        }),
      });
      const data = await res.json();
      if (res.ok && data.script) {
        onListenScript?.(data.script, `AI Gündem Bülteni (${data.provider || 'AI'})`);
        onClose();
      } else {
        onToast?.(data.error || 'Bülten metni oluşturulamadı.');
      }
    } catch {
      onToast?.('Bülten bağlantısında hata oluştu.');
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Flame size={20} color="var(--accent-crimson)" />
              60 Saniyede Günün Özeti
            </h2>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
              Canlı {articles.length} haberden otomatik çıkarılan öne çıkan başlıklar
            </div>
          </div>
          <button type="button" className="icon-btn square" onClick={onClose} aria-label="Kapat">
            <X size={17} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 16 }}>
            <div className="brief-stat">
              <strong className="tabular">{articles.length}</strong>
              <span>Taranan haber</span>
            </div>
            <div className="brief-stat">
              <strong className="tabular" style={{ color: 'var(--accent-crimson)' }}>{brief.flashCount}</strong>
              <span>Flaş / Son dakika</span>
            </div>
            <div className="brief-stat">
              <strong className="tabular">{activeFeeds}/{totalFeeds}</strong>
              <span>Aktif kaynak</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
            <button
              type="button"
              className="btn-primary"
              style={{ height: 36, fontSize: 12.5 }}
              onClick={handleAiBulletin}
              disabled={aiBusy}
            >
              {aiBusy ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
              AI Spiker Bülteni Dinle
            </button>
            <button
              type="button"
              className="btn-secondary"
              style={{ height: 36, fontSize: 12.5 }}
              onClick={() => {
                onListenBrief(brief.topClusters);
                onClose();
              }}
            >
              <Headphones size={15} />
              Başlıkları Sırayla Dinle
            </button>
            <button
              type="button"
              className="btn-secondary"
              style={{ height: 36, fontSize: 12.5 }}
              onClick={copyTextBrief}
            >
              <Copy size={14} />
              Metin Olarak Kopyala
            </button>
          </div>

          <h3 className="related-title">En Çok Konuşulan 7 Başlık</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 22 }}>
            {brief.topClusters.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className="related-item"
                style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
                onClick={() => {
                  onClose();
                  onOpenArticle(item);
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, minWidth: 0 }}>
                  <span className="brief-num tabular">{idx + 1}</span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--ink-strong)', lineHeight: 1.35 }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 3, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span>{item.source}</span>
                      <span>·</span>
                      <span>{formatRelativeTime(item.publishedAt)}</span>
                      {item.clusterSize > 1 && (
                        <span className="badge-cluster">
                          <Layers size={10} /> {item.clusterSize} kaynak
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
            {brief.sections.map(({ cat, items }) =>
              items.length > 0 ? (
                <div key={cat} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12, background: 'var(--bg-elevated)' }}>
                  <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--accent-navy)', marginBottom: 8 }}>
                    {getCategoryLabel(cat)}
                  </div>
                  {items.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenArticle(a);
                      }}
                      style={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'left',
                        background: 'none',
                        border: 0,
                        borderBottom: '1px solid var(--border)',
                        padding: '6px 0',
                        fontSize: 12.5,
                        color: 'var(--ink-strong)',
                        lineHeight: 1.35,
                      }}
                    >
                      {a.title}
                    </button>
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
