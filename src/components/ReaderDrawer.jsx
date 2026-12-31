import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Headphones,
  Highlighter,
  Image as ImageIcon,
  Layers,
  Loader2,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { apiUrl, openExternal } from '../utils/api.js';
import { findGlossaryTerms } from '../../shared/glossary.js';
import { analyzeNoise } from '../../shared/noiseFilter.js';
import { shareOrDownloadNewsCard } from '../utils/shareCard.js';
import {
  formatClock,
  formatFullDateTime,
  formatRelativeTime,
  getCategoryLabel,
  isSafeExternalUrl,
} from '../utils/format.js';

export function ReaderDrawer({
  article,
  isInline = false,
  isSaved,
  bookmarkTag = 'okunacak',
  onSetBookmarkTag,
  offlineEntry,
  readerFont = 'serif',
  onToggleReaderFont,
  onSaveOffline,
  onListenArticle,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onClose,
  onToggleSave,
  onToast,
  note = '',
  onSaveNote,
  highlights = [],
  onToggleHighlight,
  factCheck = null,
}) {
  const [fontSize, setFontSize] = useState(17);
  const [loadingFull, setLoadingFull] = useState(false);
  const [fullData, setFullData] = useState(null);
  const [fullError, setFullError] = useState('');
  const [readProgress, setReadProgress] = useState(0);
  const [compareMode, setCompareMode] = useState('timeline');
  const [aiSummary, setAiSummary] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiChat, setAiChat] = useState([]);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAskBusy, setAiAskBusy] = useState(false);
  const [compareAi, setCompareAi] = useState(null);
  const [compareAiBusy, setCompareAiBusy] = useState(false);
  const [plainHeadline, setPlainHeadline] = useState(null);
  const [declickBusy, setDeclickBusy] = useState(false);
  const [activeTerm, setActiveTerm] = useState(null);
  const [cardBusy, setCardBusy] = useState(false);

  useEffect(() => {
    setFullData(offlineEntry || null);
    setFullError('');
    setLoadingFull(false);
    setReadProgress(0);
    setCompareMode('timeline');
    setAiSummary(null);
    setAiLoading(false);
    setAiChat([]);
    setAiQuestion('');
    setAiAskBusy(false);
    setCompareAi(null);
    setCompareAiBusy(false);
    setPlainHeadline(null);
    setDeclickBusy(false);
    setActiveTerm(null);
  }, [article?.id]);

  if (!article) return null;

  const safeLink = isSafeExternalUrl(article.link) ? article.link : '';
  const isClickbait = analyzeNoise(article).type === 'clickbait' || /\?|…|\.{3}|işte|belli oldu/i.test(article.title || '');
  const glossaryHits = findGlossaryTerms(
    `${article.title || ''} ${article.summary || ''} ${(fullData?.blocks || []).slice(0, 12).map((b) => b.text).join(' ')}`
  );

  async function solveClickbait() {
    setDeclickBusy(true);
    try {
      const bodyText = fullData?.blocks?.length
        ? fullData.blocks.slice(0, 12).map((b) => b.text).join(' ')
        : article.summary || '';
      const res = await fetch(apiUrl('/api/ai-declickbait'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: article.title, text: bodyText }),
      });
      const data = await res.json();
      if (res.ok && data.plainHeadline) setPlainHeadline(data);
    } catch {
      onToast?.('Başlık çözülemedi.');
    } finally {
      setDeclickBusy(false);
    }
  }

  async function loadFullArticle(saveAfter = false) {
    if (!safeLink) return;
    setLoadingFull(true);
    setFullError('');
    try {
      const res = await fetch(apiUrl(`/api/article?url=${encodeURIComponent(safeLink)}`));
      const data = await res.json();
      if (!res.ok || !data.extractedOk) {
        setFullError(
          data.error ||
            'Bu kaynak tam metin okuyucu moduna izin vermiyor. Doğrudan kaynağında açabilirsiniz.'
        );
      } else {
        setFullData(data);
        if (saveAfter && onSaveOffline) {
          onSaveOffline(article, data);
        }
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

  async function generateAiSummary() {
    setAiLoading(true);
    try {
      const bodyText = fullData?.blocks?.length
        ? fullData.blocks.slice(0, 20).map((b) => b.text).join(' ')
        : article.summary || article.title;
      const res = await fetch(apiUrl('/api/summarize'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: article.title, text: bodyText }),
      });
      const data = await res.json();
      if (res.ok && data.bullets?.length) {
        setAiSummary(data);
      } else {
        onToast?.(data.error || 'Özet oluşturulamadı.');
      }
    } catch {
      onToast?.('Özet bağlantısında hata oluştu.');
    } finally {
      setAiLoading(false);
    }
  }

  async function askAi(customQuestion) {
    const q = String(customQuestion ?? aiQuestion).trim();
    if (!q || aiAskBusy) return;
    setAiAskBusy(true);
    setAiQuestion('');
    setAiChat((prev) => [...prev, { role: 'user', text: q }]);
    try {
      const bodyText = fullData?.blocks?.length
        ? fullData.blocks.slice(0, 24).map((b) => b.text).join(' ')
        : article.summary || article.title;
      const res = await fetch(apiUrl('/api/ai-ask'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: article.title, text: bodyText, question: q }),
      });
      const data = await res.json();
      setAiChat((prev) => [
        ...prev,
        {
          role: 'ai',
          text: data.answer || data.error || 'Yanıt alınamadı.',
          provider: data.provider || '',
        },
      ]);
    } catch {
      setAiChat((prev) => [...prev, { role: 'ai', text: 'Bağlantı hatası oluştu.' }]);
    } finally {
      setAiAskBusy(false);
    }
  }

  async function runCompareAi(allCoverage) {
    if (compareAiBusy || !allCoverage?.length) return;
    setCompareAiBusy(true);
    try {
      const res = await fetch(apiUrl('/api/ai-compare'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: allCoverage.slice(0, 6).map((c) => ({
            source: c.source,
            title: c.title,
            summary: c.summary || '',
          })),
        }),
      });
      const data = await res.json();
      if (res.ok && data.analysis) setCompareAi(data);
      else onToast?.(data.error || 'Çerçeve analizi oluşturulamadı.');
    } catch {
      onToast?.('Analiz bağlantısında hata oluştu.');
    } finally {
      setCompareAiBusy(false);
    }
  }

  async function handleShareCard() {
    setCardBusy(true);
    try {
      const res = await shareOrDownloadNewsCard(article);
      if (res === 'downloaded') onToast?.('Gazete kupürü PNG olarak indirildi.');
      else if (res === 'shared') onToast?.('Gazete kupürü paylaşıldı.');
    } catch {
      onToast?.('Kupür görseli oluşturulamadı.');
    } finally {
      setCardBusy(false);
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

  const drawerBody = (
    <div className={`reader-drawer ${isInline ? 'inline' : ''}`} onClick={(e) => e.stopPropagation()}>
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
              onClick={() => onListenArticle?.(article, fullData)}
              title="Bu haberi sesli dinle"
              aria-label="Sesli dinle"
            >
              <Headphones size={15} />
            </button>
            <button
              type="button"
              className="icon-btn square"
              onClick={onToggleReaderFont}
              title={readerFont === 'serif' ? 'Sans yazı tipine geç' : 'Serif yazı tipine geç'}
              aria-label="Yazı tipi değiştir"
              style={{ fontSize: 11.5, fontWeight: 700, fontFamily: readerFont === 'serif' ? 'var(--font-sans)' : 'var(--font-serif)' }}
            >
              {readerFont === 'serif' ? 'Aa' : 'Aa'}
            </button>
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
              onClick={handleShareCard}
              disabled={cardBusy}
              title="Gazete kupürü görseli indir / paylaş (PNG)"
              aria-label="Kupür PNG"
            >
              {cardBusy ? <Loader2 size={14} className="spin" /> : <ImageIcon size={15} />}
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

          {factCheck && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '9px 12px', borderRadius: 8, background: 'var(--up-soft)', border: '1px solid var(--up)', marginBottom: 12, fontSize: 12.5, flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--up)', fontWeight: 700 }}>
                <ShieldCheck size={15} /> Doğrulama Mevcut ({factCheck.source}):
                <span style={{ fontWeight: 500, color: 'var(--ink-strong)' }}>{factCheck.title}</span>
              </span>
              <button
                type="button"
                className="btn-secondary"
                style={{ height: 26, padding: '0 9px', fontSize: 11.5 }}
                onClick={() => openExternal(factCheck.link)}
              >
                İncele <ExternalLink size={11} />
              </button>
            </div>
          )}

          {isClickbait && !plainHeadline && (
            <div style={{ marginBottom: 12 }}>
              <button
                type="button"
                className="filter-pill-btn active"
                disabled={declickBusy}
                onClick={solveClickbait}
              >
                {declickBusy ? <Loader2 size={12} className="spin" /> : <Sparkles size={12} />}
                Tık Tuzağını Çöz (Gerçek Yanıtı Göster)
              </button>
            </div>
          )}

          {plainHeadline && (
            <div style={{ padding: '9px 12px', borderRadius: 8, background: 'var(--accent-amber-soft)', border: '1px solid var(--accent-amber-border)', marginBottom: 12, fontSize: 13.5, color: 'var(--ink-strong)' }}>
              <strong style={{ color: 'var(--accent-amber)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 2 }}>
                Gerçek Yanıt · {plainHeadline.provider}
              </strong>
              {plainHeadline.plainHeadline}
            </div>
          )}

          {glossaryHits.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <div className="chip-list" style={{ margin: 0, alignItems: 'center' }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <BookOpen size={12} /> Kavramlar:
                </span>
                {glossaryHits.map((g) => (
                  <button
                    key={g.term}
                    type="button"
                    className={`kw-preset ${activeTerm?.term === g.term ? 'active' : ''}`}
                    style={{ fontSize: 11, padding: '2px 8px', borderStyle: 'solid', color: activeTerm?.term === g.term ? 'var(--accent-navy)' : 'var(--ink-secondary)' }}
                    onClick={() => setActiveTerm((prev) => (prev?.term === g.term ? null : g))}
                  >
                    {g.term}
                  </button>
                ))}
              </div>
              {activeTerm && (
                <div style={{ marginTop: 6, padding: '8px 10px', borderRadius: 6, background: 'var(--bg-elevated)', border: '1px solid var(--border)', fontSize: 12.5, color: 'var(--ink)' }}>
                  <strong style={{ color: 'var(--accent-navy)' }}>{activeTerm.term}:</strong> {activeTerm.desc}
                </div>
              )}
            </div>
          )}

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

          {isSaved && onSetBookmarkTag && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 11.5, color: 'var(--ink-muted)', fontWeight: 600 }}>Klasör:</span>
              {[
                ['okunacak', 'Okunacak'],
                ['onemli', 'Önemli'],
                ['arsiv', 'Arşiv'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`filter-pill-btn ${bookmarkTag === id ? 'active' : ''}`}
                  style={{ height: 26, fontSize: 11.5, padding: '0 9px' }}
                  onClick={() => onSetBookmarkTag(article.id, id)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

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

          <div
            className="reader-body"
            style={{
              fontSize,
              fontFamily: readerFont === 'sans' ? 'var(--font-sans)' : 'var(--font-serif)',
            }}
          >
            {article.summary && <p className="reader-lead">{article.summary}</p>}

            <div className="reader-fulltext-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {offlineEntry ? (
                  <WifiOff size={15} color="var(--up)" />
                ) : (
                  <FileText size={16} color="var(--accent-navy)" />
                )}
                <span>
                  {fullData
                    ? offlineEntry
                      ? `Çevrimdışı kayıtlı (${fullData.wordCount} kelime)`
                      : `Okuyucu modu yüklendi (${fullData.wordCount} kelime)`
                    : 'Özet görünümü gösteriliyor'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {!fullData && safeLink && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                    onClick={() => loadFullArticle(false)}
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
                {fullData && !offlineEntry && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ height: 34, padding: '0 11px', fontSize: 12 }}
                    onClick={() => onSaveOffline?.(article, fullData)}
                    title="Tam metni cihazda çevrimdışı okuma için sakla"
                  >
                    <Download size={13} />
                    Çevrimdışı Kaydet
                  </button>
                )}
                {!fullData && safeLink && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ height: 34, padding: '0 11px', fontSize: 12 }}
                    onClick={() => loadFullArticle(true)}
                    disabled={loadingFull}
                    title="Tam metni getir ve çevrimdışı kaydet"
                  >
                    <Download size={13} />
                    Kaydet
                  </button>
                )}
                {!aiSummary && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ height: 34, padding: '0 11px', fontSize: 12 }}
                    onClick={generateAiSummary}
                    disabled={aiLoading}
                    title={article.lang === 'en' ? 'Türkçe 3 maddelik AI özeti / çevirisi oluştur' : '3 maddelik AI özeti oluştur'}
                  >
                    {aiLoading ? <Loader2 size={13} className="spin" /> : <Sparkles size={13} />}
                    {article.lang === 'en' ? 'TR Özet / Çeviri' : 'AI Özet'}
                  </button>
                )}
                {safeLink && (
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                    onClick={() => openExternal(safeLink)}
                  >
                    Kaynağında Oku
                    <ExternalLink size={13} />
                  </button>
                )}
              </div>
            </div>

            {aiSummary && (
              <div className="ai-summary-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 12.5, color: 'var(--accent-navy)' }}>
                    <Sparkles size={14} /> 3 Maddede Özet
                  </span>
                  <span className="src-pill" style={{ fontSize: 10 }}>
                    {aiSummary.tone} · {aiSummary.provider}
                  </span>
                </div>
                <ul style={{ margin: '0 0 8px', paddingLeft: 18, fontSize: 13.5, lineHeight: 1.5 }}>
                  {aiSummary.bullets.map((b, i) => (
                    <li key={i} style={{ marginBottom: 4 }}>{b}</li>
                  ))}
                </ul>
                {aiSummary.whyItMatters && (
                  <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', borderTop: '1px solid var(--border)', paddingTop: 7 }}>
                    <strong style={{ color: 'var(--ink-strong)' }}>Neden önemli?</strong> {aiSummary.whyItMatters}
                  </div>
                )}
              </div>
            )}

            <div className="ai-chat-box">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--ink-strong)' }}>
                  <Sparkles size={13} color="var(--accent-navy)" /> Bu Haberi Sor (AI Asistan)
                </span>
              </div>
              <div className="chip-list" style={{ marginTop: 0, marginBottom: 8 }}>
                {[
                  'Beni nasıl etkiler?',
                  'Terimleri sade anlat',
                  'Öne çıkan rakamlar?',
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="kw-preset"
                    style={{ fontSize: 11 }}
                    disabled={aiAskBusy}
                    onClick={() => askAi(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
              {aiChat.length > 0 && (
                <div className="ai-chat-log">
                  {aiChat.map((msg, idx) => (
                    <div key={idx} className={`ai-chat-msg ${msg.role}`}>
                      <div style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</div>
                      {msg.provider && (
                        <div style={{ fontSize: 10, opacity: 0.65, marginTop: 3 }}>{msg.provider}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  askAi();
                }}
                style={{ display: 'flex', gap: 6 }}
              >
                <input
                  type="text"
                  className="text-input"
                  style={{ height: 34, fontSize: 12.5 }}
                  placeholder="Haberle ilgili bir soru yaz…"
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ height: 34, padding: '0 12px', fontSize: 12 }}
                  disabled={aiAskBusy || !aiQuestion.trim()}
                >
                  {aiAskBusy ? <Loader2 size={13} className="spin" /> : <Send size={13} />}
                </button>
              </form>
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
              const isHl = highlights.includes(block.text);
              return (
                <p
                  key={idx}
                  className={isHl ? 'reader-hl-p' : ''}
                  style={{ cursor: onToggleHighlight ? 'pointer' : 'inherit' }}
                  title={onToggleHighlight ? (isHl ? 'Vurguyu kaldır' : 'Alıntıyı vurgulamak için tıkla') : undefined}
                  onClick={() => onToggleHighlight?.(article.id, block.text)}
                >
                  {block.text}
                </p>
              );
            })}
          </div>

          {onSaveNote && (
            <div style={{ marginTop: 18, padding: 12, borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--ink-strong)' }}>
                  <Highlighter size={13} color="var(--accent-amber)" /> Kişisel Notum ({highlights.length} vurgu)
                </span>
              </div>
              <textarea
                rows={2}
                className="text-input"
                style={{ width: '100%', height: 'auto', padding: '8px 10px', fontSize: 12.5, resize: 'vertical' }}
                placeholder="Bu haberle ilgili kişisel not ekle… (yalnızca cihazında saklanır)"
                value={note}
                onChange={(e) => onSaveNote(article.id, e.target.value)}
              />
            </div>
          )}

          {article.related?.length > 0 && (() => {
            const allCoverage = [
              {
                id: article.id,
                title: article.title,
                summary: article.summary || '',
                link: article.link,
                source: article.source,
                short: article.short,
                sourceColor: article.sourceColor,
                publishedAt: article.publishedAt,
                isLead: true,
              },
              ...article.related,
            ];
            const chronological = [...allCoverage].sort((a, b) => a.publishedAt - b.publishedAt);
            const firstTime = chronological[0].publishedAt;

            return (
              <div className="related-box">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
                  <h3 className="related-title" style={{ margin: 0 }}>
                    Çift Perspektif · {allCoverage.length} Kaynak
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ height: 28, padding: '0 10px', fontSize: 11.5 }}
                      disabled={compareAiBusy}
                      onClick={() => runCompareAi(allCoverage)}
                    >
                      {compareAiBusy ? <Loader2 size={12} className="spin" /> : <Sparkles size={12} />}
                      AI Çerçeve Analizi
                    </button>
                    <div className="segmented">
                      <button
                        type="button"
                        className={`seg-btn ${compareMode === 'timeline' ? 'active' : ''}`}
                        onClick={() => setCompareMode('timeline')}
                      >
                        <Clock size={12} /> Zaman Çizelgesi
                      </button>
                      <button
                        type="button"
                        className={`seg-btn ${compareMode === 'side' ? 'active' : ''}`}
                        onClick={() => setCompareMode('side')}
                      >
                        <Columns2 size={12} /> Yan Yana
                      </button>
                    </div>
                  </div>
                </div>

                {compareAi && (
                  <div className="ai-summary-card" style={{ marginTop: 0, marginBottom: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                      <strong style={{ fontSize: 12, color: 'var(--accent-navy)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Sparkles size={13} /> Kaynak Çerçeve & Vurgu Analizi
                      </strong>
                      <span className="src-pill" style={{ fontSize: 10 }}>{compareAi.provider}</span>
                    </div>
                    <div style={{ fontSize: 13, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{compareAi.analysis}</div>
                  </div>
                )}

                {compareMode === 'timeline' ? (
                  <div className="related-list">
                    {chronological.map((rel, idx) => {
                      const diffMin = Math.max(0, Math.round((rel.publishedAt - firstTime) / 60_000));
                      return (
                        <a
                          key={rel.id}
                          href={isSafeExternalUrl(rel.link) ? rel.link : '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="timeline-row"
                        >
                          <span className="timeline-dot-col">
                            <span className="timeline-dot" style={{ background: rel.sourceColor }} />
                          </span>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 11.5, marginBottom: 3 }}>
                              <strong style={{ color: 'var(--ink-strong)' }}>{rel.source}</strong>
                              <span className="tabular" style={{ color: 'var(--ink-muted)' }}>{formatClock(rel.publishedAt)}</span>
                              {idx === 0 ? (
                                <span className="badge-first">İlk veren</span>
                              ) : diffMin > 0 ? (
                                <span style={{ fontSize: 10.5, color: 'var(--ink-muted)' }}>+{diffMin} dk sonra</span>
                              ) : null}
                            </div>
                            <div style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--ink-strong)', lineHeight: 1.35 }}>
                              {rel.title}
                            </div>
                          </div>
                          <ExternalLink size={13} style={{ flexShrink: 0, color: 'var(--ink-muted)' }} />
                        </a>
                      );
                    })}
                  </div>
                ) : (
                  <div className="compare-grid">
                    {allCoverage.map((rel) => (
                      <a
                        key={rel.id}
                        href={isSafeExternalUrl(rel.link) ? rel.link : '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="compare-card"
                        style={{ borderTop: `3px solid ${rel.sourceColor}` }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 6 }}>
                          <strong style={{ color: 'var(--ink-strong)' }}>{rel.source}</strong>
                          <span className="tabular" style={{ color: 'var(--ink-muted)' }}>{formatRelativeTime(rel.publishedAt)}</span>
                        </div>
                        <div style={{ fontFamily: 'var(--font-serif)', fontSize: 15, fontWeight: 600, color: 'var(--ink-strong)', lineHeight: 1.3, marginBottom: 6 }}>
                          {rel.title}
                        </div>
                        {rel.summary && (
                          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                            {rel.summary}
                          </p>
                        )}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>
  );

  if (isInline) return drawerBody;
  return (
    <div
      className="drawer-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Haber okuyucu"
    >
      {drawerBody}
    </div>
  );
}
