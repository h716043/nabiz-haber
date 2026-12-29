import React from 'react';
import { Bell, Bookmark, ExternalLink, Layers, Zap } from 'lucide-react';
import { NewsImage } from './NewsImage.jsx';
import {
  findMatchingKeywords,
  formatClock,
  formatRelativeTime,
  getCategoryLabel,
  isSafeExternalUrl,
  splitHighlightParts,
} from '../utils/format.js';

export function HighlightedText({ text, query }) {
  if (!query || !query.trim()) return text;
  const parts = splitHighlightParts(text, query);
  return parts.map((part, i) =>
    part.match ? (
      <mark key={i} className="hl">
        {part.text}
      </mark>
    ) : (
      <React.Fragment key={i}>{part.text}</React.Fragment>
    )
  );
}

function CardBadges({ article, matchedKeywords }) {
  return (
    <div className="badges-row">
      {article.isFlash && (
        <span className="badge-flash">
          <Zap size={10} fill="currentColor" />
          FLAŞ
        </span>
      )}
      <span className="badge-cat">{getCategoryLabel(article.category)}</span>
      {article.clusterSize > 1 && (
        <span className="badge-cluster" title={`${article.clusterSize} farklı kaynaktan haber`}>
          <Layers size={10} />
          {article.clusterSize}
        </span>
      )}
      {matchedKeywords.length > 0 && (
        <span className="badge-watch" title={`Takip kelimesi: ${matchedKeywords.join(', ')}`}>
          <Bell size={9} />
          {matchedKeywords[0]}
        </span>
      )}
    </div>
  );
}

export function LeadHeroCard({
  article,
  query,
  isSaved,
  isRead,
  keywords,
  onOpen,
  onToggleSave,
}) {
  const matched = findMatchingKeywords(article, keywords);
  return (
    <article
      className={`hero-lead ${isRead ? 'read' : ''}`}
      onClick={() => onOpen(article)}
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(article)}
    >
      <NewsImage
        src={article.image}
        alt={article.title}
        sourceShort={article.short}
        sourceColor={article.sourceColor}
        category={article.category}
        aspectRatio="16 / 9"
        eager
      />
      <div className="hero-lead-body">
        <div className="card-meta-top">
          <CardBadges article={article} matchedKeywords={matched} />
          <span className="time-text tabular">{formatRelativeTime(article.publishedAt)}</span>
        </div>

        <h1 className="hero-lead-title">
          <HighlightedText text={article.title} query={query} />
        </h1>

        {article.summary && (
          <p className="hero-lead-summary">
            <HighlightedText text={article.summary} query={query} />
          </p>
        )}

        {article.related?.length > 0 && (
          <div className="source-pills" style={{ marginTop: 4 }}>
            <span className="src-pill">
              <span className="src-dot" style={{ background: article.sourceColor }} />
              {article.short}
            </span>
            {article.related.slice(0, 5).map((r) => (
              <span key={r.id} className="src-pill" title={r.title}>
                <span className="src-dot" style={{ background: r.sourceColor }} />
                {r.short}
              </span>
            ))}
          </div>
        )}

        <div className="card-footer">
          <div className="source-meta">
            <span className="src-dot" style={{ background: article.sourceColor }} />
            <span className="source-name">{article.source}</span>
            <span>·</span>
            <span className="time-text tabular">{formatClock(article.publishedAt)}</span>
          </div>
          <div className="card-actions" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={`mini-action ${isSaved ? 'saved' : ''}`}
              onClick={() => onToggleSave(article)}
              title={isSaved ? 'Kaydedilenlerden çıkar' : 'Kaydet'}
              aria-label="Kaydet"
            >
              <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} />
            </button>
            {isSafeExternalUrl(article.link) && (
              <a
                href={article.link}
                target="_blank"
                rel="noopener noreferrer"
                className="mini-action"
                title="Kaynağında aç"
                aria-label="Kaynağında aç"
              >
                <ExternalLink size={14} />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export function SecondaryLeadCard({ article, query, isRead, keywords, onOpen }) {
  const matched = findMatchingKeywords(article, keywords);
  return (
    <article
      className={`side-card ${isRead ? 'read' : ''}`}
      onClick={() => onOpen(article)}
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(article)}
    >
      <div className="side-card-thumb">
        <NewsImage
          src={article.image}
          alt={article.title}
          sourceShort={article.short}
          sourceColor={article.sourceColor}
          category={article.category}
          aspectRatio="4 / 3"
        />
      </div>
      <div className="side-card-body">
        <CardBadges article={article} matchedKeywords={matched} />
        <h3 className="side-card-title">
          <HighlightedText text={article.title} query={query} />
        </h3>
        <div
          style={{
            marginTop: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 11,
            color: 'var(--ink-muted)',
          }}
        >
          <span className="src-dot" style={{ background: article.sourceColor }} />
          <span className="source-name" style={{ fontSize: 11 }}>{article.source}</span>
          <span>·</span>
          <span className="time-text tabular">{formatRelativeTime(article.publishedAt)}</span>
        </div>
      </div>
    </article>
  );
}

export function EditorialCard({
  article,
  query,
  isSaved,
  isRead,
  keywords,
  onOpen,
  onToggleSave,
}) {
  const matched = findMatchingKeywords(article, keywords);
  return (
    <article
      className={`news-card ${isRead ? 'read' : ''} ${matched.length > 0 ? 'watched' : ''}`}
      onClick={() => onOpen(article)}
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(article)}
    >
      <NewsImage
        src={article.image}
        alt={article.title}
        sourceShort={article.short}
        sourceColor={article.sourceColor}
        category={article.category}
        aspectRatio="16 / 10"
      />
      <div className="news-card-body">
        <div className="card-meta-top">
          <CardBadges article={article} matchedKeywords={matched} />
          <span className="time-text tabular">{formatRelativeTime(article.publishedAt)}</span>
        </div>
        <h3 className="card-title">
          <HighlightedText text={article.title} query={query} />
        </h3>
        {article.summary && (
          <p className="card-summary">
            <HighlightedText text={article.summary} query={query} />
          </p>
        )}
        <div className="card-footer">
          <div className="source-meta">
            <span className="src-dot" style={{ background: article.sourceColor }} />
            <span className="source-name">{article.source}</span>
          </div>
          <div className="card-actions" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={`mini-action ${isSaved ? 'saved' : ''}`}
              onClick={() => onToggleSave(article)}
              title={isSaved ? 'Kaydedilenlerden çıkar' : 'Kaydet'}
              aria-label="Kaydet"
            >
              <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} />
            </button>
            {isSafeExternalUrl(article.link) && (
              <a
                href={article.link}
                target="_blank"
                rel="noopener noreferrer"
                className="mini-action"
                title="Kaynağında aç"
                aria-label="Kaynağında aç"
              >
                <ExternalLink size={14} />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export function CompactWireRow({
  article,
  query,
  isSaved,
  isRead,
  keywords,
  onOpen,
  onToggleSave,
}) {
  const matched = findMatchingKeywords(article, keywords);
  return (
    <div
      className={`compact-row ${isRead ? 'read' : ''} ${matched.length > 0 ? 'watched' : ''}`}
      onClick={() => onOpen(article)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(article)}
    >
      <span className={`compact-time tabular ${article.isFlash ? 'flash' : ''}`}>
        {formatClock(article.publishedAt)}
      </span>
      <span className="compact-source" title={article.source}>
        <span className="src-dot" style={{ background: article.sourceColor }} />
        <span>{article.source}</span>
      </span>
      <div className="compact-title-wrap">
        {article.isFlash && (
          <span className="badge-flash" style={{ flexShrink: 0 }}>FLAŞ</span>
        )}
        {article.clusterSize > 1 && (
          <span className="badge-cluster" style={{ flexShrink: 0 }}>
            <Layers size={10} />
            {article.clusterSize}
          </span>
        )}
        {matched.length > 0 && (
          <span className="badge-watch" style={{ flexShrink: 0 }}>{matched[0]}</span>
        )}
        <span className="compact-title">
          <HighlightedText text={article.title} query={query} />
        </span>
      </div>
      <div className="card-actions" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={`mini-action ${isSaved ? 'saved' : ''}`}
          onClick={() => onToggleSave(article)}
          title={isSaved ? 'Kaydedilenlerden çıkar' : 'Kaydet'}
          aria-label="Kaydet"
        >
          <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} />
        </button>
        {isSafeExternalUrl(article.link) && (
          <a
            href={article.link}
            target="_blank"
            rel="noopener noreferrer"
            className="mini-action"
            title="Kaynağında aç"
            aria-label="Kaynağında aç"
          >
            <ExternalLink size={14} />
          </a>
        )}
      </div>
    </div>
  );
}

export function ClusterStripCard({ article, onOpen }) {
  return (
    <article
      className="cluster-card"
      onClick={() => onOpen(article)}
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onOpen(article)}
    >
      <div className="card-meta-top">
        <span className="badge-cluster" style={{ color: 'var(--accent-navy)', fontWeight: 700 }}>
          <Layers size={11} />
          {article.clusterSize} kaynakta gündemde
        </span>
        <span className="time-text tabular">{formatRelativeTime(article.publishedAt)}</span>
      </div>
      <h4 className="cluster-title">{article.title}</h4>
      <div className="source-pills">
        <span className="src-pill">
          <span className="src-dot" style={{ background: article.sourceColor }} />
          {article.short}
        </span>
        {(article.related || []).slice(0, 5).map((r) => (
          <span key={r.id} className="src-pill" title={r.source}>
            <span className="src-dot" style={{ background: r.sourceColor }} />
            {r.short}
          </span>
        ))}
      </div>
    </article>
  );
}
