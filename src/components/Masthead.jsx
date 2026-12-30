import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Bookmark,
  Contrast,
  Download,
  Flame,
  Headphones,
  Monitor,
  Moon,
  RefreshCw,
  Search,
  Settings2,
  Sun,
  Sunrise,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { WeatherBadge } from './WeatherBadge.jsx';
import { isNativeApp } from '../utils/api.js';

const APK_URL = 'https://github.com/h716043/nabiz-haber/releases/latest/download/NABIZ-Haber.apk';
import {
  formatLiveClock,
  formatMastheadDate,
  formatMarketPrice,
  formatPercent,
} from '../utils/format.js';

export function Masthead({
  searchQuery,
  onSearchChange,
  searchInputRef,
  activeFeeds,
  totalFeeds,
  lastUpdated,
  isRefreshing,
  onRefresh,
  refreshInterval,
  onRefreshIntervalChange,
  theme,
  onToggleTheme,
  bookmarkCount,
  onOpenBookmarks,
  watchCount,
  watchMatchCount,
  onOpenKeywords,
  onOpenSources,
  onGoHome,
  markets,
  weatherCity,
  onWeatherCityChange,
  soundEnabled,
  onToggleSound,
  onOpenMarket,
  onOpenBrief,
  onStartRadio,
  onOpenLiveTv,
  onOpenWall,
  onOpenAnalytics,
  onOpenMorning,
}) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const healthDotClass =
    totalFeeds === 0 ? 'warn' : activeFeeds >= totalFeeds * 0.75 ? 'ok' : 'warn';

  const lastUpdateTime = lastUpdated
    ? new Intl.DateTimeFormat('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(lastUpdated))
    : '—';

  return (
    <>
      <div className="utility-bar">
        <div className="container utility-inner">
          <div className="utility-left">
            <button
              type="button"
              className="live-pill"
              onClick={onOpenSources}
              title="Kaynak sağlığı ve yayın durumu"
            >
              <span className={`pulse-dot ${healthDotClass}`} />
              <span>
                CANLI · {totalFeeds > 0 ? `${activeFeeds}/${totalFeeds}` : 'Bağlanıyor'}
              </span>
              <span style={{ opacity: 0.7 }}>· {lastUpdateTime}</span>
            </button>
            <span className="utility-date">{formatMastheadDate(now)}</span>
            <span className="utility-clock tabular">{formatLiveClock(now)}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <WeatherBadge cityId={weatherCity} onCityChange={onWeatherCityChange} />
            {!isNativeApp() && (
              <a
                href={APK_URL}
                className="live-pill apk-pill hide-xs"
                target="_blank"
                rel="noopener noreferrer"
                title="NABIZ Android APK dosyasını indir (4,8 MB)"
              >
                <Download size={12} />
                <span>Android APK</span>
              </a>
            )}
            <span className="utility-note hide-md">
              Bağımsız çok kaynaklı anlık haber akışı
            </span>
          </div>
        </div>
      </div>

      {markets?.items?.length > 0 && (
        <div className="market-bar" aria-label="Canlı piyasa verileri">
          <div className="container market-bar-inner">
            <div className="market-strip">
              {markets.items.map((item) => {
                const deltaText = formatPercent(item.change);
                const dir =
                  item.change == null ? 'flat' : item.change > 0 ? 'up' : item.change < 0 ? 'down' : 'flat';
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="market-chip market-chip-btn"
                    onClick={() => onOpenMarket?.(item.id)}
                    title={`${item.label} grafik ve çeviriciyi aç · Kaynak: ${item.provider}`}
                  >
                    <span className="market-sym">{item.symbol}</span>
                    <span className="market-price tabular">
                      {formatMarketPrice(item.price, item.unit, item.decimals)}
                    </span>
                    {deltaText && (
                      <span className={`market-delta tabular ${dir}`}>{deltaText}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <header className="masthead">
        <div className="container masthead-inner">
          <button type="button" className="brand-btn" onClick={onGoHome}>
            <div className="brand-mark" aria-hidden="true">
              <Activity size={22} strokeWidth={2.5} />
            </div>
            <div className="brand-text">
              <span className="brand-name">NABIZ</span>
              <span className="brand-sub">Güncel · Flaş · Son Dakika</span>
            </div>
          </button>

          <div className="masthead-search" role="search">
            <Search size={16} className="search-icon" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Haber, konu, şehir veya kaynak ara…"
              aria-label="Haberlerde ara"
            />
            {searchQuery ? (
              <button
                type="button"
                className="search-clear"
                onClick={() => onSearchChange('')}
                aria-label="Aramayı temizle"
              >
                <X size={13} />
              </button>
            ) : (
              <span className="search-kbd">/</span>
            )}
          </div>

          <div className="masthead-actions">
            <button
              type="button"
              className="icon-btn hide-xs"
              onClick={onOpenBrief}
              title="60 saniyede günün özeti"
              aria-label="Günün özeti"
            >
              <Flame size={15} color="var(--accent-crimson)" />
              <span className="hide-md">Özet</span>
            </button>

            <button
              type="button"
              className="icon-btn square hide-xs"
              onClick={onStartRadio}
              title="Son dakika haberlerini sesli dinle"
              aria-label="Radyo modu"
            >
              <Headphones size={15} />
            </button>

            <button
              type="button"
              className="icon-btn square hide-xs"
              onClick={onOpenLiveTv}
              title="Canlı haber yayınları"
              aria-label="Canlı yayınlar"
            >
              <Tv size={15} />
            </button>

            <button
              type="button"
              className="icon-btn square hide-xs"
              onClick={onOpenWall}
              title="Tam ekran haber duvarı"
              aria-label="Haber duvarı"
            >
              <Monitor size={15} />
            </button>

            <button
              type="button"
              className="icon-btn square hide-xs"
              onClick={onOpenAnalytics}
              title="Gündem ve medya analizi"
              aria-label="Medya analizi"
            >
              <BarChart3 size={15} />
            </button>

            <button
              type="button"
              className="icon-btn square hide-xs"
              onClick={onOpenMorning}
              title="Sabah özeti, namaz vakitleri ve ekonomi takvimi"
              aria-label="Sabah paneli"
            >
              <Sunrise size={15} />
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={onOpenKeywords}
              title="Anahtar kelime takibi ve bildirimler"
              aria-label="Anahtar kelime takibi"
            >
              <Bell size={15} />
              <span className="hide-xs">Takip</span>
              {watchMatchCount > 0 ? (
                <span className="btn-badge">{watchMatchCount > 99 ? '99+' : watchMatchCount}</span>
              ) : watchCount > 0 ? (
                <span className="btn-badge" style={{ background: 'var(--accent-amber)' }}>
                  {watchCount}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={onOpenBookmarks}
              title="Kaydedilen haberler"
              aria-label="Kaydedilen haberler"
            >
              <Bookmark size={15} />
              <span className="hide-xs">Kayıtlı</span>
              {bookmarkCount > 0 && <span className="btn-badge">{bookmarkCount}</span>}
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={onOpenSources}
              title="Kaynaklar ve özel RSS ekle"
              aria-label="Kaynakları yönet"
            >
              <Settings2 size={15} />
              <span className="hide-xs">Kaynaklar</span>
            </button>

            <select
              className="refresh-select hide-xs"
              value={refreshInterval}
              onChange={(e) => onRefreshIntervalChange(Number(e.target.value))}
              aria-label="Otomatik yenileme aralığı"
              title="Otomatik yenileme sıklığı"
            >
              <option value={0}>Oto: Kapalı</option>
              <option value={30000}>Oto: 30 sn</option>
              <option value={60000}>Oto: 1 dk</option>
              <option value={180000}>Oto: 3 dk</option>
              <option value={300000}>Oto: 5 dk</option>
            </select>

            <button
              type="button"
              className={`icon-btn square hide-xs ${soundEnabled ? 'active' : ''}`}
              onClick={onToggleSound}
              title={soundEnabled ? 'Flaş sesli uyarısını kapat' : 'Flaş sesli uyarısını aç'}
              aria-label="Flaş sesli uyarısı"
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>

            <button
              type="button"
              className="icon-btn square"
              onClick={onRefresh}
              disabled={isRefreshing}
              title="Şimdi yenile (R)"
              aria-label="Haberleri yenile"
            >
              <RefreshCw size={15} className={isRefreshing ? 'spin' : ''} />
            </button>

            <button
              type="button"
              className="icon-btn square"
              onClick={onToggleTheme}
              title={`Tema: ${theme === 'light' ? 'Açık → Koyu' : theme === 'dark' ? 'Koyu → OLED Siyah' : 'OLED → Açık'}`}
              aria-label="Tema değiştir"
            >
              {theme === 'light' ? <Moon size={15} /> : theme === 'dark' ? <Contrast size={15} /> : <Sun size={15} />}
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
