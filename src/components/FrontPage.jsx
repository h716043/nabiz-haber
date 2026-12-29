import React from 'react';
import { ChevronRight, Flame, Radio } from 'lucide-react';
import {
  ClusterStripCard,
  EditorialCard,
  LeadHeroCard,
  SecondaryLeadCard,
} from './NewsCards.jsx';
import { formatClock, getCategoryLabel } from '../utils/format.js';

export function FrontPage({
  articles,
  wireItems,
  clusters,
  showSpotlights,
  allByCategory,
  searchQuery,
  savedIds,
  readIds,
  keywords,
  onOpenArticle,
  onToggleSave,
  onSelectCategory,
}) {
  if (!articles.length) return null;

  // Prefer photo-equipped fresh stories for the hero lead + 4 side cards
  // so the newspaper front page always feels rich and editorial
  const withPhoto = articles.slice(0, 28).filter((a) => Boolean(a.image));
  const lead = withPhoto[0] || articles[0];
  const heroIds = new Set([lead.id]);

  const sideLeads = [];
  for (const a of withPhoto) {
    if (sideLeads.length >= 4) break;
    if (heroIds.has(a.id)) continue;
    sideLeads.push(a);
    heroIds.add(a.id);
  }
  if (sideLeads.length < 4) {
    for (const a of articles) {
      if (sideLeads.length >= 4) break;
      if (heroIds.has(a.id)) continue;
      sideLeads.push(a);
      heroIds.add(a.id);
    }
  }
  const gridArticles = articles.filter((a) => !heroIds.has(a.id));

  const wireList = wireItems?.length ? wireItems.slice(0, 24) : articles.slice(0, 20);
  const spotlightCats = ['ekonomi', 'dunya', 'teknoloji', 'spor'];

  return (
    <>
      <section className="front-hero" aria-label="Günün manşetleri">
        <LeadHeroCard
          article={lead}
          query={searchQuery}
          isSaved={savedIds.has(lead.id)}
          isRead={readIds.has(lead.id)}
          keywords={keywords}
          onOpen={onOpenArticle}
          onToggleSave={onToggleSave}
        />

        <div className="hero-side-stack">
          {sideLeads.map((item) => (
            <SecondaryLeadCard
              key={item.id}
              article={item}
              query={searchQuery}
              isRead={readIds.has(item.id)}
              keywords={keywords}
              onOpen={onOpenArticle}
            />
          ))}
        </div>

        <aside className="wire-panel" aria-label="Canlı dakika dakika haber akışı">
          <div className="wire-header">
            <h2 className="wire-title">
              <Radio size={14} color="var(--accent-crimson)" />
              Dakika Dakika Akış
            </h2>
            <span className="time-text tabular" style={{ color: 'var(--accent-crimson)', fontWeight: 600 }}>
              CANLI
            </span>
          </div>
          <div className="wire-scroll">
            {wireList.map((item) => (
              <button
                key={`wire-${item.id}`}
                type="button"
                className={`wire-item ${readIds.has(item.id) ? 'read' : ''}`}
                onClick={() => onOpenArticle(item)}
              >
                <div className="wire-item-top">
                  <span className="wire-time tabular">{formatClock(item.publishedAt)}</span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: 'var(--ink-muted)',
                    }}
                  >
                    <span className="src-dot" style={{ background: item.sourceColor }} />
                    {item.short}
                  </span>
                </div>
                <span className="wire-headline">{item.title}</span>
              </button>
            ))}
          </div>
        </aside>
      </section>

      {clusters?.length >= 2 && (
        <section className="cluster-section" aria-label="Çok kaynaklı gündem başlıkları">
          <div className="section-head">
            <h2 className="section-title">
              <Flame size={19} color="var(--accent-crimson)" />
              Çok Konuşulanlar · Farklı Kaynaklar
            </h2>
            <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
              Aynı haberi işleyen kuruluşlar bir arada
            </span>
          </div>
          <div className="cluster-row">
            {clusters.slice(0, 4).map((c) => (
              <ClusterStripCard key={`cl-${c.id}`} article={c} onOpen={onOpenArticle} />
            ))}
          </div>
        </section>
      )}

      {showSpotlights &&
        spotlightCats.map((catId) => {
          const items = allByCategory?.[catId] || [];
          if (items.length < 4) return null;
          return (
            <section key={catId} className="spotlight-section">
              <div className="section-head">
                <h2 className="section-title">{getCategoryLabel(catId)}</h2>
                <button
                  type="button"
                  className="section-link"
                  onClick={() => onSelectCategory(catId)}
                >
                  Tümünü gör
                  <ChevronRight size={14} />
                </button>
              </div>
              <div className="spotlight-grid">
                {items.slice(0, 4).map((item) => (
                  <EditorialCard
                    key={`${catId}-${item.id}`}
                    article={item}
                    query={searchQuery}
                    isSaved={savedIds.has(item.id)}
                    isRead={readIds.has(item.id)}
                    keywords={keywords}
                    onOpen={onOpenArticle}
                    onToggleSave={onToggleSave}
                  />
                ))}
              </div>
            </section>
          );
        })}

      {gridArticles.length > 0 && (
        <section>
          <div className="section-head">
            <h2 className="section-title">Tüm Güncel Haberler</h2>
          </div>
          <div className="news-grid">
            {gridArticles.map((item) => (
              <EditorialCard
                key={item.id}
                article={item}
                query={searchQuery}
                isSaved={savedIds.has(item.id)}
                isRead={readIds.has(item.id)}
                keywords={keywords}
                onOpen={onOpenArticle}
                onToggleSave={onToggleSave}
              />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
