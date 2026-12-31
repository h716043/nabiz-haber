import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Bookmark,
  Check,
  ChevronDown,
  Columns2,
  Download,
  EyeOff,
  Filter,
  LayoutGrid,
  List,
  MapPin,
  Newspaper,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { isNativeApp } from '../utils/api.js';
import { APK_URL } from '../../shared/version.js';

const BASE_CATEGORIES = [
  { id: 'tumu', label: 'Tümü' },
  { id: 'sondakika', label: 'Son Dakika', flash: true },
  { id: 'banaozel', label: 'Bana Özel', personal: true },
  { id: 'sehrim', label: 'Şehrim', city: true },
  { id: 'gundem', label: 'Gündem' },
  { id: 'ekonomi', label: 'Ekonomi' },
  { id: 'dunya', label: 'Dünya' },
  { id: 'intl', label: 'Dünya (EN)' },
  { id: 'teknoloji', label: 'Teknoloji' },
  { id: 'spor', label: 'Spor' },
  { id: 'saglik', label: 'Sağlık' },
  { id: 'kultur', label: 'Kültür' },
  { id: 'takiptekiler', label: 'Takipte', watch: true },
  { id: 'kaydedilenler', label: 'Kayıtlı', saved: true },
];

export function NavAndFilters({
  activeCategory,
  onCategoryChange,
  counts = {},
  watchMatchCount = 0,
  bookmarkCount = 0,
  timeWindow,
  onTimeWindowChange,
  sortMode,
  onSortModeChange,
  viewMode,
  onViewModeChange,
  unreadOnly,
  onToggleUnreadOnly,
  hideNoise,
  onToggleHideNoise,
  noiseHiddenCount = 0,
  sources = [],
  selectedSources = [],
  onToggleSelectedSource,
  onClearSelectedSources,
  totalFiltered,
  trendingTopics = [],
  onSelectTopic,
  cityName = 'İstanbul',
  cityCount = 0,
  onOpenBrief,
  onStartRadio,
  onOpenLiveTv,
  onOpenQuakes,
  onOpenWall,
  onOpenAnalytics,
  onOpenMorning,
  smartFolders = [],
}) {
  const [sourceOpen, setSourceOpen] = useState(false);
  const popRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (popRef.current && !popRef.current.contains(e.target)) {
        setSourceOpen(false);
      }
    }
    if (sourceOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [sourceOpen]);

  return (
    <div className="sticky-nav">
      <div className="container">
        <nav className="cat-nav" aria-label="Haber kategorileri">
          {BASE_CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.id;
            const count = cat.watch
              ? watchMatchCount
              : cat.saved
              ? bookmarkCount
              : cat.city
              ? cityCount
              : counts[cat.id];
            const label = cat.city ? cityName : cat.label;
            return (
              <button
                key={cat.id}
                type="button"
                className={`cat-tab ${isActive ? 'active' : ''} ${cat.flash ? 'flash-tab' : ''}`}
                onClick={() => onCategoryChange(cat.id)}
              >
                {cat.flash && <Zap size={13} fill={isActive ? 'currentColor' : 'none'} />}
                {cat.personal && <Sparkles size={13} />}
                {cat.city && <MapPin size={13} />}
                {cat.watch && <Bell size={13} />}
                {cat.saved && <Bookmark size={13} />}
                <span>{label}</span>
                {typeof count === 'number' && count > 0 && (
                  <span className="cat-count tabular">{count}</span>
                )}
              </button>
            );
          })}
          {smartFolders.map((folder) => {
            const fid = `folder:${folder.id}`;
            return (
              <button
                key={fid}
                type="button"
                className={`cat-tab ${activeCategory === fid ? 'active' : ''}`}
                onClick={() => onCategoryChange(fid)}
              >
                <Sparkles size={12} />
                <span>{folder.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="filter-bar">
          <div className="filter-group">
            <select
              className="filter-select"
              value={timeWindow}
              onChange={(e) => onTimeWindowChange(e.target.value)}
              aria-label="Zaman aralığı"
            >
              <option value="all">Zaman: Tümü</option>
              <option value="30m">Son 30 dakika</option>
              <option value="1h">Son 1 saat</option>
              <option value="6h">Son 6 saat</option>
              <option value="today">Bugün</option>
              <option value="24h">Son 24 saat</option>
            </select>

            <select
              className="filter-select"
              value={sortMode}
              onChange={(e) => onSortModeChange(e.target.value)}
              aria-label="Sıralama"
            >
              <option value="newest">Sırala: En Yeni</option>
              <option value="flash">Sırala: Flaş Önce</option>
              <option value="clustered">Sırala: Çok Kaynaklı</option>
            </select>

            <div className="popover-wrap" ref={popRef}>
              <button
                type="button"
                className={`filter-pill-btn ${selectedSources.length > 0 ? 'active' : ''}`}
                onClick={() => setSourceOpen((o) => !o)}
              >
                <Filter size={13} />
                <span>
                  {selectedSources.length > 0
                    ? `Kaynak (${selectedSources.length})`
                    : 'Kaynak Filtrele'}
                </span>
                <ChevronDown size={13} />
              </button>

              {sourceOpen && (
                <div className="popover-menu">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '2px 6px 8px',
                      borderBottom: '1px solid var(--border)',
                      marginBottom: 6,
                      fontSize: 12,
                    }}
                  >
                    <strong>Yayın Filtresi</strong>
                    {selectedSources.length > 0 && (
                      <button
                        type="button"
                        onClick={onClearSelectedSources}
                        style={{
                          background: 'none',
                          border: 0,
                          color: 'var(--accent-crimson)',
                          fontWeight: 600,
                          fontSize: 11.5,
                        }}
                      >
                        Temizle
                      </button>
                    )}
                  </div>
                  {sources.map((src) => {
                    const checked = selectedSources.includes(src.name);
                    return (
                      <button
                        key={src.name}
                        type="button"
                        className="popover-item"
                        onClick={() => onToggleSelectedSource(src.name)}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                          <span
                            className="src-dot"
                            style={{ background: src.color || '#334155' }}
                          />
                          <span>{src.name}</span>
                        </span>
                        {checked && <Check size={14} color="var(--accent-crimson)" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              className={`filter-pill-btn ${unreadOnly ? 'active' : ''}`}
              onClick={onToggleUnreadOnly}
              title="Sadece henüz okumadığın haberleri göster"
            >
              <EyeOff size={13} />
              <span>Okunmamış</span>
            </button>

            <button
              type="button"
              className={`filter-pill-btn ${hideNoise ? 'active' : ''}`}
              onClick={onToggleHideNoise}
              title="Resmi ilan, SEO liste/mesaj ve tık tuzağı başlıklarını gizle"
            >
              <ShieldCheck size={13} />
              <span>Temiz{noiseHiddenCount > 0 ? ` (${noiseHiddenCount})` : ''}</span>
            </button>
          </div>

          <div className="filter-group">
            <span className="result-meta tabular">
              {totalFiltered} haber
            </span>
            <div className="segmented" role="group" aria-label="Görünüm modu">
              <button
                type="button"
                className={`seg-btn ${viewMode === 'manset' ? 'active' : ''}`}
                onClick={() => onViewModeChange('manset')}
                title="Manşet Dergi Görünümü"
              >
                <Newspaper size={13} />
                <span className="hide-xs">Manşet</span>
              </button>
              <button
                type="button"
                className={`seg-btn ${viewMode === 'grid' ? 'active' : ''}`}
                onClick={() => onViewModeChange('grid')}
                title="Kart Izgarası"
              >
                <LayoutGrid size={13} />
                <span className="hide-xs">Izgara</span>
              </button>
              <button
                type="button"
                className={`seg-btn ${viewMode === 'list' ? 'active' : ''}`}
                onClick={() => onViewModeChange('list')}
                title="Sıkı Liste / Akış"
              >
                <List size={13} />
                <span className="hide-xs">Akış</span>
              </button>
              <button
                type="button"
                className={`seg-btn hide-md ${viewMode === 'split' ? 'active' : ''}`}
                onClick={() => onViewModeChange('split')}
                title="Bölünmüş Ekran Okuma Modu (Sol liste + Sağ okuyucu)"
              >
                <Columns2 size={13} />
                <span>Split</span>
              </button>
            </div>
          </div>
        </div>

        {(trendingTopics.length > 0 || onOpenBrief) && (
          <div className="trending-strip" aria-label="Hızlı araçlar ve gündemdeki konular">
            {onOpenBrief && (
              <button type="button" className="trend-pill show-xs-only" onClick={onOpenBrief} style={{ borderColor: 'var(--accent-crimson-border)', color: 'var(--accent-crimson)', fontWeight: 600 }}>
                Özet
              </button>
            )}
            {onStartRadio && (
              <button type="button" className="trend-pill show-xs-only" onClick={onStartRadio}>
                Radyo
              </button>
            )}
            {onOpenLiveTv && (
              <button type="button" className="trend-pill show-xs-only" onClick={onOpenLiveTv}>
                Canlı TV
              </button>
            )}
            {onOpenQuakes && (
              <button type="button" className="trend-pill show-xs-only" onClick={onOpenQuakes}>
                Depremler
              </button>
            )}
            {onOpenWall && (
              <button type="button" className="trend-pill show-xs-only" onClick={onOpenWall}>
                Duvar
              </button>
            )}
            {onOpenAnalytics && (
              <button type="button" className="trend-pill show-xs-only" onClick={onOpenAnalytics}>
                Analiz
              </button>
            )}
            {onOpenMorning && (
              <button type="button" className="trend-pill show-xs-only" onClick={onOpenMorning}>
                Sabah
              </button>
            )}
            {!isNativeApp() && (
              <a
                href={APK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="trend-pill show-xs-only"
                style={{
                  alignItems: 'center',
                  gap: 4,
                  background: 'var(--accent-crimson)',
                  borderColor: 'var(--accent-crimson)',
                  color: '#fff',
                  fontWeight: 700,
                }}
              >
                <Download size={11} />
                <span>APK İndir</span>
              </a>
            )}
            {trendingTopics.length > 0 && <span className="trending-label">Gündem:</span>}
            {trendingTopics.map((t) => (
              <button
                key={t.term}
                type="button"
                className="trend-pill"
                onClick={() => onSelectTopic(t.term)}
                title={`${t.count} haberde geçiyor`}
              >
                <span>#{t.term}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
