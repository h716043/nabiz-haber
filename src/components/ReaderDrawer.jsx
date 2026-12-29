import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  FileText,
  Layers,
  Loader2,
  Share2,
  X,
  Zap,
} from 'lucide-react';
import {
  formatFullDateTime,
  formatRelativeTime,
  getCategoryLabel,
  isSafeExternalUrl,
} from '../utils/format.js';

export function ReaderDrawer({
  article,
  isSaved,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onClose,
  onToggleSave,
  onToast,
}) {
  const [fontSize, setFontSize] = useState(17);
  const [loadingFull, setLoadingFull] = useState(false);
  const [fullData, setFullData] = useState(null);
  const [fullError, setFullError] = useState('');
  const [readProgress, setReadProgress] = useState(0);

  useEffect(() => {
    setFullData(null);
    setFullError('');
    setLoadingFull(false);
    setReadProgress(0);
  }, [article?.id]);

  if (!article) return null;

  const safeLink = isSafeExternalUrl(article.link) ? article.link : '';

  async function loadFullArticle() {
    if (!safeLink) return;
    setLoadingFull(true);
    setFullError('');
    try {
      const res = await fetch(`/api/article?url=${encodeURIComponent(safeLink)}`);
      const data = await res.json();
      if (!res.ok || !data.extractedOk) {
        setFullError(
          data.error ||
            'Bu kaynak tam metin okuyucu moduna izin vermiyor. Doğrudan kaynağında açabilirsiniz.'
        );
      } else {
        setFullData(data);
      }
    } catch {
      setFullError('Tam metin alınırken bağlantı hatası oluştu.');
    } finally {
      setLoadingFull(false);
    }
  }

  async function copyLink() {
    if (!safeLink) return;
    try {
      await navigator.clipboard.writeText(`${article.title}\n${safeLink}`);
      onToast?.('Haber bağlantısı kopyalandı.');
    } catch {
      onToast?.('Bağlantı kopyalanamadı.');
    }
  }

  async function shareArticle() {
    if (!safeLink) return;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: article.title, text: article.summary || article.title, url: safeLink });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    copyLink();
  }

  const displayImage = fullData?.image || article.image;

  return (
    <div
      className="drawer-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Haber okuyucu"
    >
      <div className="reader-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="reader-topbar">
          <div className="reader-nav-group">
            <button
              type="button"
              className="icon-btn square"
              disabled={!hasPrev}
              onClick={onPrev}
              title="Önceki haber (K)"
              aria-label="Önceki haber"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className="icon-btn square"
              disabled={!hasNext}
              onClick={onNext}
              title="Sonraki haber (J)"
              aria-label="Sonraki haber"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="reader-nav-group">
            <button
              type="button"
              className="icon-btn square"
              onClick={() => setFontSize((s) => Math.max(14, s - 1))}
              title="Yazıyı küçült"
              aria-label="Yazıyı küçült"
              style={{ fontSize: 12, fontWeight: 700 }}
            >
              A-
            </button>
            <button
              type="button"
              className="icon-btn square"
              onClick={() => setFontSize((s) => Math.min(23, s + 1))}
              title="Yazıyı büyüt"
              aria-label="Yazıyı büyüt"
              style={{ fontSize: 13, fontWeight: 700 }}
            >
              A+
            </button>
            <button
              type="button"
              className={`icon-btn square ${isSaved ? 'active' : ''}`}
              onClick={() => onToggleSave(article)}
              title={isSaved ? 'Kaydedilenlerden çıkar (B)' : 'Kaydet (B)'}
              aria-label="Kaydet"
            >
              <Bookmark size={15} fill={isSaved ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              className="icon-btn square"
              onClick={shareArticle}
              title="Haberi paylaş"
              aria-label="Paylaş"
            >
              <Share2 size={15} />
            </button>
            <button
              type="button"
              className="icon-btn square"
              onClick={copyLink}
              title="Bağlantıyı kopyala"
              aria-label="Bağlantıyı kopyala"
            >
              <Copy size={15} />
            </button>
            <button
              type="button"
              className="icon-btn square"
              onClick={onClose}
              title="Kapat (Esc)"
              aria-label="Kapat"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        <div className="reader-progress-track" aria-hidden="true">
          <div className="reader-progress-fill" style={{ width: `${readProgress}%` }} />
        </div>

        <div
          className="reader-scroll"
          onScroll={(e) => {
            const el = e.currentTarget;
            const max = el.scrollHeight - el.clientHeight;
            setReadProgress(max > 0 ? Math.min(100, Math.round((el.scrollTop / max) * 100)) : 100);
          }}
        >
          <div className="badges-row">
            {article.isFlash && (
              <span className="badge-flash">
                <Zap size={10} fill="currentColor" />
                FLAŞ / SON DAKİKA
              </span>
            )}
            <span className="badge-cat">{getCategoryLabel(article.category)}</span>
            {article.clusterSize > 1 && (
              <span className="badge-cluster">
                <Layers size={11} />
                {article.clusterSize} farklı kaynak
              </span>
            )}
          </div>

          <h1 className="reader-title">{article.title}</h1>

          <div className="reader-meta">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, color: 'var(--ink-strong)' }}>
              <span className="src-dot" style={{ background: article.sourceColor }} />
              {article.source}
            </span>
            <span>·</span>
            <span className="tabular">{formatFullDateTime(article.publishedAt)}</span>
            <span style={{ color: 'var(--ink-muted)' }}>({formatRelativeTime(article.publishedAt)})</span>
            {fullData?.readingMinutes && (
              <>
                <span>·</span>
                <span>~{fullData.readingMinutes} dk okuma</span>
              </>
            )}
          </div>

          {displayImage && (
            <img
              src={displayImage}
              alt={article.title}
              className="reader-hero-img"
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          )}

          <div className="reader-body" style={{ fontSize }}>
            {article.summary && <p className="reader-lead">{article.summary}</p>}

            <div className="reader-fulltext-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FileText size={16} color="var(--accent-navy)" />
                <span>
                  {fullData
                    ? `Okuyucu modu yüklendi (${fullData.wordCount} kelime)`
                    : 'Özet görünümü gösteriliyor'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {!fullData && safeLink && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                    onClick={loadFullArticle}
                    disabled={loadingFull}
                  >
                    {loadingFull ? (
                      <>
                        <Loader2 size={14} className="spin" />
                        Yükleniyor…
                      </>
                    ) : (
                      'Tam Metni Getir'
                    )}
                  </button>
                )}
                {safeLink && (
                  <a
                    href={safeLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary"
                    style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                  >
                    Kaynağında Oku
                    <ExternalLink size={13} />
                  </a>
                )}
              </div>
            </div>

            {fullError && (
              <div
                style={{
                  fontFamily: 'var(--font-sans)',
                  fontSize: 13,
                  color: 'var(--accent-amber)',
                  background: 'var(--accent-amber-soft)',
                  border: '1px solid var(--accent-amber-border)',
                  borderRadius: 8,
                  padding: '10px 14px',
                  marginBottom: 16,
                }}
              >
                {fullError}
              </div>
            )}

            {fullData?.blocks?.map((block, idx) => {
              if (block.type === 'h2') return <h2 key={idx}>{block.text}</h2>;
              if (block.type === 'h3') return <h3 key={idx}>{block.text}</h3>;
              if (block.type === 'blockquote') return <blockquote key={idx}>{block.text}</blockquote>;
              return <p key={idx}>{block.text}</p>;
            })}
          </div>

          {article.related?.length > 0 && (
            <div className="related-box">
              <h3 className="related-title">Bu Haberi İşleyen Diğer Kaynaklar</h3>
              <div className="related-list">
                {article.related.map((rel) => (
                  <a
                    key={rel.id}
                    href={isSafeExternalUrl(rel.link) ? rel.link : '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="related-item"
                  >
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 11.5,
                          fontWeight: 700,
                          color: 'var(--ink-secondary)',
                          marginBottom: 2,
                        }}
                      >
                        <span className="src-dot" style={{ background: rel.sourceColor }} />
                        <span>{rel.source}</span>
                        <span>·</span>
                        <span className="tabular">{formatRelativeTime(rel.publishedAt)}</span>
                      </div>
                      <div
                        style={{
                          fontSize: 14,
                          fontWeight: 500,
                          color: 'var(--ink-strong)',
                          lineHeight: 1.35,
                        }}
                      >
                        {rel.title}
                      </div>
                    </div>
                    <ExternalLink size={14} style={{ flexShrink: 0, color: 'var(--ink-muted)' }} />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
