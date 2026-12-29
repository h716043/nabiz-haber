import React from 'react';
import { Bookmark, List, Newspaper, Search, Zap } from 'lucide-react';

export function MobileBottomNav({
  activeCategory,
  viewMode,
  bookmarkCount,
  onSelectHome,
  onSelectFlash,
  onSelectWire,
  onFocusSearch,
  onSelectSaved,
}) {
  return (
    <nav className="mobile-bottom-nav" aria-label="Mobil alt gezinme">
      <button
        type="button"
        className={`mob-nav-btn ${activeCategory === 'tumu' && viewMode !== 'list' ? 'active' : ''}`}
        onClick={onSelectHome}
      >
        <Newspaper size={18} />
        <span>Manşet</span>
      </button>
      <button
        type="button"
        className={`mob-nav-btn ${activeCategory === 'sondakika' ? 'active flash' : ''}`}
        onClick={onSelectFlash}
      >
        <Zap size={18} />
        <span>Son Dakika</span>
      </button>
      <button
        type="button"
        className={`mob-nav-btn ${viewMode === 'list' && activeCategory !== 'kaydedilenler' && activeCategory !== 'sondakika' ? 'active' : ''}`}
        onClick={onSelectWire}
      >
        <List size={18} />
        <span>Akış</span>
      </button>
      <button type="button" className="mob-nav-btn" onClick={onFocusSearch}>
        <Search size={18} />
        <span>Ara</span>
      </button>
      <button
        type="button"
        className={`mob-nav-btn ${activeCategory === 'kaydedilenler' ? 'active' : ''}`}
        onClick={onSelectSaved}
      >
        <span style={{ position: 'relative', display: 'inline-flex' }}>
          <Bookmark size={18} />
          {bookmarkCount > 0 && <span className="mob-nav-badge">{bookmarkCount}</span>}
        </span>
        <span>Kayıtlı</span>
      </button>
    </nav>
  );
}
