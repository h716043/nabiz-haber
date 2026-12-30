import React, { useMemo, useState } from 'react';
import { CloudLightning, ExternalLink, Fuel, X } from 'lucide-react';
import { extractLiveAlerts } from '../../shared/alerts.js';
import { isSafeExternalUrl } from '../utils/format.js';

export function AlertsStrip({ articles = [], onOpenArticle }) {
  const [dismissed, setDismissed] = useState(false);

  const alerts = useMemo(() => extractLiveAlerts(articles), [articles]);
  const topWeather = alerts.weather[0] || null;
  const topFuel = alerts.fuel[0] || null;

  if (dismissed || (!topWeather && !topFuel)) return null;

  return (
    <div className="alerts-strip" aria-label="Hava ve akaryakıt uyarıları">
      <div className="container alerts-inner">
        <div className="alerts-items">
          {topWeather && (
            <button
              type="button"
              className={`alert-chip weather ${topWeather.level}`}
              onClick={() => {
                const match = articles.find((a) => a.id === topWeather.id);
                if (match && onOpenArticle) onOpenArticle(match);
                else if (isSafeExternalUrl(topWeather.link)) window.open(topWeather.link, '_blank', 'noopener');
              }}
              title={topWeather.title}
            >
              <CloudLightning size={13} />
              <strong>{topWeather.levelLabel}:</strong>
              <span className="alert-chip-text">{topWeather.title}</span>
            </button>
          )}
          {topFuel && (
            <button
              type="button"
              className={`alert-chip fuel ${topFuel.direction}`}
              onClick={() => {
                const match = articles.find((a) => a.id === topFuel.id);
                if (match && onOpenArticle) onOpenArticle(match);
                else if (isSafeExternalUrl(topFuel.link)) window.open(topFuel.link, '_blank', 'noopener');
              }}
              title={topFuel.title}
            >
              <Fuel size={13} />
              <strong>Akaryakıt:</strong>
              <span className="alert-chip-text">{topFuel.title}</span>
            </button>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          {topWeather && (
            <a
              href={alerts.mgmUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="alert-ext-link hide-xs"
              title="Meteoroloji Genel Müdürlüğü uyarı haritası"
            >
              MGM <ExternalLink size={11} />
            </a>
          )}
          <button
            type="button"
            className="alert-dismiss"
            onClick={() => setDismissed(true)}
            aria-label="Uyarı şeridini kapat"
          >
            <X size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
