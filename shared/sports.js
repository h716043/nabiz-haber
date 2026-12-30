import { safeEdgeFetch } from './safeUrl.js';

const TEAM_TR = {
  Besiktas: 'Beşiktaş',
  'Beşiktaş JK': 'Beşiktaş',
  Fenerbahce: 'Fenerbahçe',
  'Fenerbahçe SK': 'Fenerbahçe',
  'Galatasaray SK': 'Galatasaray',
  Basaksehir: 'Başakşehir',
  'Istanbul Basaksehir': 'Başakşehir',
  'İstanbul Başakşehir FK': 'Başakşehir',
  Kasimpasa: 'Kasımpaşa',
  'Caykur Rizespor': 'Çaykur Rizespor',
  Goztepe: 'Göztepe',
  Eyupspor: 'Eyüpspor',
  Gaziantep: 'Gaziantep FK',
  Genclerbirligi: 'Gençlerbirliği',
  'Fatih Karagumruk': 'Karagümrük',
  'Adana Demirspor': 'Adana Demirspor',
  Konyaspor: 'Konyaspor',
  Alanyaspor: 'Alanyaspor',
  Samsunspor: 'Samsunspor',
  Antalyaspor: 'Antalyaspor',
  Kayserispor: 'Kayserispor',
  Sivasspor: 'Sivasspor',
  Kocaelispor: 'Kocaelispor',
};

function trTeam(name = '') {
  return TEAM_TR[name] || name;
}

function trStatus(desc = '') {
  const d = String(desc).toLowerCase();
  if (d.includes('full time') || d.includes('final') || d === 'finished') return 'Bitti';
  if (d.includes('halftime') || d.includes('half time') || d === 'paused') return 'Devre Arası';
  if (d.includes('in progress') || d.includes('live') || d === 'in_play') return 'Canlı';
  if (d.includes('postponed')) return 'Ertelendi';
  if (d.includes('scheduled') || d === 'timed' || d === 'not started') return 'Oynanacak';
  return desc || 'Oynanacak';
}

export async function fetchSuperLig({ footballDataKey = '', league = 'superlig' } = {}) {
  const isUCL = league === 'ucl';
  const fdCode = isUCL ? 'CL' : 'TR1';
  const espnSlug = isUCL ? 'uefa.champions' : 'tur.1';
  const tsdbLeagueId = isUCL ? '4480' : '4339';
  const leagueLabel = isUCL ? 'Şampiyonlar Ligi' : 'Süper Lig';

  // 1) Preferred when configured: football-data.org v4 (full 18+ team table & fixtures)
  if (footballDataKey) {
    try {
      const headers = { 'X-Auth-Token': footballDataKey, Accept: 'application/json' };
      const [stRes, mRes] = await Promise.allSettled([
        safeEdgeFetch(`https://api.football-data.org/v4/competitions/${fdCode}/standings`, {
          timeoutMs: 6000,
          maxBytes: 512 * 1024,
          headers,
        }),
        safeEdgeFetch(`https://api.football-data.org/v4/competitions/${fdCode}/matches?limit=12`, {
          timeoutMs: 6000,
          maxBytes: 512 * 1024,
          headers,
        }),
      ]);

      let standings = [];
      let matches = [];
      if (stRes.status === 'fulfilled' && stRes.value.ok) {
        const data = JSON.parse(stRes.value.text);
        const rows = data?.standings?.[0]?.table || [];
        standings = rows.map((r) => ({
          rank: Number(r.position) || 0,
          team: trTeam(r.team?.shortName || r.team?.name || ''),
          logo: r.team?.crest || '',
          played: Number(r.playedGames) || 0,
          won: Number(r.won) || 0,
          drawn: Number(r.draw) || 0,
          lost: Number(r.lost) || 0,
          diff: Number(r.goalDifference) > 0 ? `+${r.goalDifference}` : String(r.goalDifference || '0'),
          points: Number(r.points) || 0,
        }));
      }
      if (mRes.status === 'fulfilled' && mRes.value.ok) {
        const data = JSON.parse(mRes.value.text);
        const evs = Array.isArray(data?.matches) ? data.matches.slice(0, 12) : [];
        matches = evs.map((m) => ({
          id: String(m.id),
          date: m.utcDate,
          status: trStatus(m.status),
          state: m.status === 'FINISHED' ? 'post' : m.status === 'IN_PLAY' || m.status === 'PAUSED' ? 'in' : 'pre',
          home: trTeam(m.homeTeam?.shortName || m.homeTeam?.name || ''),
          homeScore: m.score?.fullTime?.home ?? '-',
          away: trTeam(m.awayTeam?.shortName || m.awayTeam?.name || ''),
          awayScore: m.score?.fullTime?.away ?? '-',
        }));
      }
      if (standings.length > 0 || matches.length > 0) {
        return {
          league: leagueLabel,
          standings,
          matches,
          provider: 'football-data.org',
          isPartial: false,
          note: '',
          updatedAt: new Date().toISOString(),
        };
      }
    } catch {
      // fall through to public open endpoints
    }
  }

  // 2) Public ESPN endpoints (full table when reachable)
  const [standingsRes, scoresRes] = await Promise.allSettled([
    safeEdgeFetch(`https://site.api.espn.com/apis/v2/sports/soccer/${espnSlug}/standings`, {
      timeoutMs: 6000,
      maxBytes: 512 * 1024,
    }),
    safeEdgeFetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${espnSlug}/scoreboard`, {
      timeoutMs: 6000,
      maxBytes: 256 * 1024,
    }),
  ]);

  let standings = [];
  let provider = 'ESPN';
  if (standingsRes.status === 'fulfilled' && standingsRes.value.ok) {
    try {
      const data = JSON.parse(standingsRes.value.text);
      const entries = data?.children?.[0]?.standings?.entries || [];
      standings = entries
        .map((entry) => {
          const stats = Object.fromEntries(
            (entry.stats || []).map((s) => [s.name, s.displayValue ?? s.value])
          );
          return {
            rank: Number(stats.rank) || 0,
            team: trTeam(entry.team?.displayName || entry.team?.shortDisplayName || ''),
            logo: entry.team?.logos?.[0]?.href || '',
            played: Number(stats.gamesPlayed) || 0,
            won: Number(stats.wins) || 0,
            drawn: Number(stats.ties) || 0,
            lost: Number(stats.losses) || 0,
            diff: String(stats.pointDifferential || '0'),
            points: Number(stats.points) || 0,
          };
        })
        .sort((a, b) => a.rank - b.rank || b.points - a.points);
    } catch {
      standings = [];
    }
  }

  let matches = [];
  if (scoresRes.status === 'fulfilled' && scoresRes.value.ok) {
    try {
      const data = JSON.parse(scoresRes.value.text);
      const events = Array.isArray(data?.events) ? data.events : [];
      matches = events.slice(0, 10).map((ev) => {
        const comp = ev.competitions?.[0];
        const home = comp?.competitors?.find((c) => c.homeAway === 'home') || comp?.competitors?.[0];
        const away = comp?.competitors?.find((c) => c.homeAway === 'away') || comp?.competitors?.[1];
        return {
          id: ev.id,
          date: ev.date,
          status: trStatus(ev.status?.type?.description || ''),
          state: ev.status?.type?.state || 'pre',
          home: trTeam(home?.team?.shortDisplayName || home?.team?.displayName || ''),
          homeScore: home?.score ?? '-',
          away: trTeam(away?.team?.shortDisplayName || away?.team?.displayName || ''),
          awayScore: away?.score ?? '-',
        };
      });
    } catch {
      matches = [];
    }
  }

  // 3) Fallback: TheSportsDB free tier (top 5 table + upcoming fixtures)
  if (standings.length === 0 || matches.length === 0) {
    const seasonYear = new Date().getMonth() >= 6 ? new Date().getFullYear() : new Date().getFullYear() - 1;
    const season = `${seasonYear}-${seasonYear + 1}`;
    const [tblRes, nextRes] = await Promise.allSettled([
      standings.length === 0
        ? safeEdgeFetch(
            `https://www.thesportsdb.com/api/v1/json/123/lookuptable.php?l=${tsdbLeagueId}&s=${season}`,
            { timeoutMs: 6000, maxBytes: 256 * 1024 }
          )
        : Promise.resolve({ ok: false }),
      matches.length === 0
        ? safeEdgeFetch(
            `https://www.thesportsdb.com/api/v1/json/123/eventsnextleague.php?id=${tsdbLeagueId}`,
            { timeoutMs: 6000, maxBytes: 256 * 1024 }
          )
        : Promise.resolve({ ok: false }),
    ]);

    if (standings.length === 0 && tblRes.status === 'fulfilled' && tblRes.value?.ok && tblRes.value.text) {
      try {
        const table = JSON.parse(tblRes.value.text)?.table || [];
        standings = table
          .map((row) => ({
            rank: Number(row.intRank) || 0,
            team: trTeam(row.strTeam || ''),
            logo: row.strBadge || '',
            played: Number(row.intPlayed) || 0,
            won: Number(row.intWin) || 0,
            drawn: Number(row.intDraw) || 0,
            lost: Number(row.intLoss) || 0,
            diff: Number(row.intGoalDifference) > 0 ? `+${row.intGoalDifference}` : String(row.intGoalDifference || '0'),
            points: Number(row.intPoints) || 0,
          }))
          .sort((a, b) => a.rank - b.rank || b.points - a.points);
        if (standings.length > 0) provider = 'TheSportsDB';
      } catch {
        // ignore
      }
    }

    if (matches.length === 0 && nextRes.status === 'fulfilled' && nextRes.value?.ok && nextRes.value.text) {
      try {
        const evs = JSON.parse(nextRes.value.text)?.events || [];
        matches = evs.slice(0, 10).map((ev) => ({
          id: String(ev.idEvent),
          date: ev.strTimestamp ? `${ev.strTimestamp.replace(/Z?$/, '')}Z` : ev.dateEvent,
          status: ev.intHomeScore != null ? 'Bitti' : 'Oynanacak',
          state: ev.intHomeScore != null ? 'post' : 'pre',
          home: trTeam(ev.strHomeTeam || ''),
          homeScore: ev.intHomeScore ?? '-',
          away: trTeam(ev.strAwayTeam || ''),
          awayScore: ev.intAwayScore ?? '-',
        }));
      } catch {
        // ignore
      }
    }
  }

  const isPartial = !isUCL && standings.length > 0 && standings.length <= 5;
  return {
    league: leagueLabel,
    standings,
    matches,
    provider,
    isPartial,
    note: isPartial
      ? 'Ücretsiz veri kaynağı ilk 5 takımı döndürüyor. Tam 18 takım için Worker secret olarak FOOTBALL_DATA_KEY eklenebilir.'
      : '',
    updatedAt: new Date().toISOString(),
  };
}
