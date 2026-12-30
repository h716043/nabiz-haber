import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Trophy } from 'lucide-react';
import { formatClock } from '../utils/format.js';

export function SuperLigCard({ data, league = 'superlig', onLeagueChange }) {
  const [expanded, setExpanded] = useState(false);

  if (!data || (!data.standings?.length && !data.matches?.length)) {
    if (!onLeagueChange) return null;
  }

  const shownStandings = expanded ? (data?.standings || []) : (data?.standings || []).slice(0, 6);

  return (
    <section className="sport-box" aria-label="Futbol puan durumu ve maçlar">
      <div className="sport-head" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 14, color: 'var(--ink-strong)' }}>
            <Trophy size={16} color="var(--accent-amber)" />
            <span>{data?.league || 'Süper Lig'} — Puan Durumu & Fikstür</span>
          </span>
          {onLeagueChange && (
            <div className="segmented">
              <button
                type="button"
                className={`seg-btn ${league === 'superlig' ? 'active' : ''}`}
                onClick={() => onLeagueChange('superlig')}
              >
                Süper Lig
              </button>
              <button
                type="button"
                className={`seg-btn ${league === 'ucl' ? 'active' : ''}`}
                onClick={() => onLeagueChange('ucl')}
              >
                Şamp. Ligi
              </button>
            </div>
          )}
        </div>
        {data?.standings?.length > 6 && (
          <button
            type="button"
            className="section-link"
            onClick={() => setExpanded((e) => !e)}
          >
            {expanded ? 'Daralt' : `Tüm Tablo (${data.standings.length})`}
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        )}
      </div>

      {data?.note && (
        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', padding: '6px 14px 0' }}>
          {data.note}
        </div>
      )}

      {(!data?.standings?.length && !data?.matches?.length) && (
        <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', padding: '14px' }}>
          Bu lig için şu an açık puan durumu verisi alınamadı.
        </div>
      )}

      <div className="sport-grid">
        {shownStandings.length > 0 && (
          <div style={{ overflowX: 'auto' }}>
            <table className="league-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Takım</th>
                  <th>O</th>
                  <th>G</th>
                  <th>B</th>
                  <th>M</th>
                  <th>Av</th>
                  <th>P</th>
                </tr>
              </thead>
              <tbody>
                {shownStandings.map((row) => (
                  <tr key={row.team}>
                    <td className="tabular">{row.rank}</td>
                    <td className="team-cell">
                      {row.logo && (
                        <img
                          src={row.logo}
                          alt=""
                          width="16"
                          height="16"
                          style={{ objectFit: 'contain' }}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      )}
                      <span>{row.team}</span>
                    </td>
                    <td className="tabular">{row.played}</td>
                    <td className="tabular">{row.won}</td>
                    <td className="tabular">{row.drawn}</td>
                    <td className="tabular">{row.lost}</td>
                    <td className="tabular">{row.diff}</td>
                    <td className="tabular" style={{ fontWeight: 700, color: 'var(--ink-strong)' }}>{row.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data.matches?.length > 0 && (
          <div className="matches-col">
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ink-muted)', marginBottom: 6 }}>
              Son / Yaklaşan Maçlar
            </div>
            {data.matches.slice(0, 6).map((m) => (
              <div key={m.id} className="match-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: 'var(--ink-muted)', marginBottom: 2 }}>
                  <span>{m.status}</span>
                  <span className="tabular">{formatClock(Date.parse(m.date))}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 600, color: 'var(--ink-strong)' }}>
                  <span>{m.home}</span>
                  <span className="tabular" style={{ fontFamily: 'var(--font-mono)' }}>
                    {m.state === 'pre' ? 'vs' : `${m.homeScore} - ${m.awayScore}`}
                  </span>
                  <span>{m.away}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
