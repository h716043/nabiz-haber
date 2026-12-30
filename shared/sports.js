import { safeEdgeFetch } from './safeUrl.js';

const TEAM_TR = {
  Besiktas: 'Beşiktaş',
  Fenerbahce: 'Fenerbahçe',
  Basaksehir: 'Başakşehir',
  'Istanbul Basaksehir': 'Başakşehir',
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
  if (d.includes('full time') || d.includes('final')) return 'Bitti';
  if (d.includes('halftime') || d.includes('half time')) return 'Devre Arası';
  if (d.includes('in progress') || d.includes('live')) return 'Canlı';
  if (d.includes('postponed')) return 'Ertelendi';
  if (d.includes('scheduled')) return 'Oynanacak';
  return desc;
}

export async function fetchSuperLig() {
  const [standingsRes, scoresRes] = await Promise.allSettled([
    safeEdgeFetch('https://site.api.espn.com/apis/v2/sports/soccer/tur.1/standings', {
      timeoutMs: 6000,
      maxBytes: 512 * 1024,
    }),
    safeEdgeFetch('https://site.api.espn.com/apis/site/v2/sports/soccer/tur.1/scoreboard', {
      timeoutMs: 6000,
      maxBytes: 256 * 1024,
    }),
  ]);

  let standings = [];
  if (standingsRes.status === 'fulfilled' && standingsRes.value.ok) {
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
  }

  let matches = [];
  if (scoresRes.status === 'fulfilled' && scoresRes.value.ok) {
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
  }

  if (standings.length === 0) {
    try {
      const seasonYear = new Date().getMonth() >= 6 ? new Date().getFullYear() : new Date().getFullYear() - 1;
      const season = `${seasonYear}-${seasonYear + 1}`;
      const tsdbRes = await safeEdgeFetch(
        `https://www.thesportsdb.com/api/v1/json/123/lookuptable.php?l=4339&s=${season}`,
        { timeoutMs: 6000, maxBytes: 256 * 1024 }
      );
      if (tsdbRes.ok) {
        const table = JSON.parse(tsdbRes.text)?.table || [];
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
      }
    } catch {
      // ignore gracefully
    }
  }

  return {
    league: 'Süper Lig',
    standings,
    matches,
    updatedAt: new Date().toISOString(),
  };
}
