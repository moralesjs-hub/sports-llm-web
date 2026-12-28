export type LeagueKey =
  | "nfl"
  | "nba"
  | "mlb"
  | "nhl"
  | "wnba"
  | "ncaaf"
  | "ncaab"
  | "soccer";

const LEAGUE_PATHS: Record<LeagueKey, string> = {
  nfl: "football/nfl",
  nba: "basketball/nba",
  mlb: "baseball/mlb",
  nhl: "hockey/nhl",
  wnba: "basketball/wnba",
  ncaaf: "football/college-football",
  ncaab: "basketball/mens-college-basketball",
  soccer: "soccer/eng.1",
};

export interface LiveGame {
  gameId: string;
  matchup: string;
  status: string;
  score: string;
  startTime?: string;
  broadcast?: string;
}

export async function getLiveScores(
  league: LeagueKey,
  date?: string
): Promise<LiveGame[]> {
  const path = LEAGUE_PATHS[league];
  const query = date ? `?dates=${encodeURIComponent(date)}` : "";
  const url = `https://site.api.espn.com/apis/site/v2/sports/${path}/scoreboard${query}`;

  const res = await fetch(url, { next: { revalidate: 30 } });
  if (!res.ok) {
    throw new Error(`ESPN scoreboard request failed for ${league}: ${res.status}`);
  }

  const data = await res.json();
  const events: Array<Record<string, unknown>> = data.events ?? [];

  return events.slice(0, 18).map((event) => {
    const competitions = (event.competitions as Array<Record<string, unknown>>) ?? [];
    const comp = competitions[0] ?? {};
    const competitors = (comp.competitors as Array<Record<string, unknown>>) ?? [];

    const away = competitors.find((c) => c.homeAway === "away") ?? competitors[1];
    const home = competitors.find((c) => c.homeAway === "home") ?? competitors[0];

    const awayTeam = (away?.team as Record<string, string>)?.displayName ?? "Away";
    const homeTeam = (home?.team as Record<string, string>)?.displayName ?? "Home";
    const awayScore = String(away?.score ?? "0");
    const homeScore = String(home?.score ?? "0");

    const statusObj = (event.status as Record<string, unknown>)?.type as
      | Record<string, string>
      | undefined;
    const broadcasts = (comp.broadcasts as Array<Record<string, unknown>>) ?? [];
    const broadcastNames = (broadcasts[0]?.names as string[] | undefined)?.join(", ");

    return {
      gameId: String(event.id ?? ""),
      matchup: `${awayTeam} @ ${homeTeam}`,
      status: statusObj?.shortDetail ?? statusObj?.description ?? "Scheduled",
      score: `${awayScore} - ${homeScore}`,
      startTime: typeof event.date === "string" ? event.date : undefined,
      broadcast: broadcastNames,
    };
  });
}

export async function getSportsNews(league: LeagueKey): Promise<string[]> {
  const path = LEAGUE_PATHS[league];
  const url = `https://site.api.espn.com/apis/site/v2/sports/${path}/news`;

  const res = await fetch(url, { next: { revalidate: 120 } });
  if (!res.ok) {
    throw new Error(`ESPN news request failed for ${league}: ${res.status}`);
  }

  const data = await res.json();
  const articles: Array<Record<string, string>> = data.articles ?? [];
  return articles.slice(0, 8).map((a) => {
    const headline = a.headline ?? "Untitled";
    const desc = a.description ? ` — ${a.description}` : "";
    return `${headline}${desc}`;
  });
}

export interface StandingEntry {
  group: string;
  team: string;
  record: string;
  winPct?: string;
  streak?: string;
}

export async function getStandings(league: LeagueKey): Promise<StandingEntry[]> {
  const path = LEAGUE_PATHS[league];
  const url = `https://site.api.espn.com/apis/v2/sports/${path}/standings`;

  const res = await fetch(url, { next: { revalidate: 300 } });
  if (!res.ok) {
    throw new Error(`ESPN standings request failed for ${league}: ${res.status}`);
  }

  const data = await res.json();
  const children: Array<Record<string, unknown>> = data.children ?? [];
  const results: StandingEntry[] = [];

  for (const child of children) {
    const groupName = String(child.name ?? child.abbreviation ?? league.toUpperCase());
    const standings = child.standings as Record<string, unknown> | undefined;
    const entries = (standings?.entries as Array<Record<string, unknown>>) ?? [];

    for (const entry of entries) {
      const teamObj = entry.team as Record<string, string> | undefined;
      const stats = (entry.stats as Array<Record<string, unknown>>) ?? [];

      const findStat = (name: string) =>
        stats.find((s) => s.name === name)?.displayValue as string | undefined;

      const wins = findStat("wins");
      const losses = findStat("losses");
      const ties = findStat("ties");
      const record =
        findStat("overall") ??
        (wins !== undefined && losses !== undefined
          ? ties && ties !== "0"
            ? `${wins}-${losses}-${ties}`
            : `${wins}-${losses}`
          : "N/A");

      results.push({
        group: groupName,
        team: teamObj?.displayName ?? teamObj?.name ?? "Unknown",
        record,
        winPct: findStat("winPercent"),
        streak: findStat("streak"),
      });
    }
  }

  return results.slice(0, 32);
}

export interface TeamSnapshot {
  team: string;
  record?: string;
  standingSummary?: string;
  nextEvent?: string;
  lastEvent?: string;
  news: string[];
}

export async function getTeamInfo(
  league: LeagueKey,
  teamQuery: string
): Promise<TeamSnapshot | { error: string }> {
  const path = LEAGUE_PATHS[league];
  const listUrl = `https://site.api.espn.com/apis/site/v2/sports/${path}/teams?limit=100`;

  const listRes = await fetch(listUrl, { next: { revalidate: 3600 } });
  if (!listRes.ok) {
    throw new Error(`ESPN teams list failed for ${league}: ${listRes.status}`);
  }

  const listData = await listRes.json();
  const sports = (listData.sports as Array<Record<string, unknown>>) ?? [];
  const leagues = (sports[0]?.leagues as Array<Record<string, unknown>>) ?? [];
  const teams = (leagues[0]?.teams as Array<Record<string, unknown>>) ?? [];

  const q = teamQuery.trim().toLowerCase();
  const match = teams
    .map((item) => item.team as Record<string, string>)
    .find(
      (t) =>
        t?.displayName?.toLowerCase().includes(q) ||
        t?.name?.toLowerCase().includes(q) ||
        t?.nickname?.toLowerCase().includes(q) ||
        t?.abbreviation?.toLowerCase() === q
    );

  if (!match?.id) {
    return { error: `No ${league.toUpperCase()} team found matching "${teamQuery}".` };
  }

  const detailUrl = `https://site.api.espn.com/apis/site/v2/sports/${path}/teams/${match.id}`;
  const newsUrl = `https://site.api.espn.com/apis/site/v2/sports/${path}/news?team=${match.id}`;

  const [detailRes, newsRes] = await Promise.all([
    fetch(detailUrl, { next: { revalidate: 120 } }),
    fetch(newsUrl, { next: { revalidate: 120 } }),
  ]);

  let record: string | undefined;
  let standingSummary: string | undefined;
  let nextEvent: string | undefined;

  if (detailRes.ok) {
    const detailData = await detailRes.json();
    const t = detailData.team as Record<string, unknown> | undefined;
    const recItems = (
      (t?.record as Record<string, unknown>)?.items as Array<Record<string, unknown>>
    ) ?? [];
    record = recItems[0]?.summary as string | undefined;
    standingSummary = t?.standingSummary as string | undefined;

    const nextArr = (t?.nextEvent as Array<Record<string, unknown>>) ?? [];
    if (nextArr[0]?.name) {
      const dateStr =
        typeof nextArr[0].date === "string"
          ? ` (${nextArr[0].date.slice(0, 10)})`
          : "";
      nextEvent = `${String(nextArr[0].name)}${dateStr}`;
    }
  }

  let news: string[] = [];
  if (newsRes.ok) {
    const newsData = await newsRes.json();
    const articles: Array<Record<string, string>> = newsData.articles ?? [];
    news = articles.slice(0, 5).map((a) => a.headline ?? "Untitled");
  }

  return {
    team: match.displayName,
    record,
    standingSummary,
    nextEvent,
    news,
  };
}

async function resolveTeam(
  league: LeagueKey,
  teamQuery: string
): Promise<{ id: string; displayName: string } | null> {
  const path = LEAGUE_PATHS[league];
  const listUrl = `https://site.api.espn.com/apis/site/v2/sports/${path}/teams?limit=100`;
  const res = await fetch(listUrl, { next: { revalidate: 3600 } });
  if (!res.ok) return null;

  const data = await res.json();
  const sports = (data.sports as Array<Record<string, unknown>>) ?? [];
  const leagues = (sports[0]?.leagues as Array<Record<string, unknown>>) ?? [];
  const teams = (leagues[0]?.teams as Array<Record<string, unknown>>) ?? [];

  const q = teamQuery.trim().toLowerCase();
  const match = teams
    .map((item) => item.team as Record<string, string>)
    .find(
      (t) =>
        t?.displayName?.toLowerCase().includes(q) ||
        t?.name?.toLowerCase().includes(q) ||
        t?.nickname?.toLowerCase().includes(q) ||
        t?.abbreviation?.toLowerCase() === q
    );

  return match?.id ? { id: match.id, displayName: match.displayName } : null;
}

export async function getTeamSchedule(league: LeagueKey, teamQuery: string) {
  const team = await resolveTeam(league, teamQuery);
  if (!team) {
    return { error: `No ${league.toUpperCase()} team found matching "${teamQuery}".` };
  }

  const path = LEAGUE_PATHS[league];
  const url = `https://site.api.espn.com/apis/site/v2/sports/${path}/teams/${team.id}/schedule`;
  const res = await fetch(url, { next: { revalidate: 300 } });
  if (!res.ok) {
    throw new Error(`ESPN schedule failed for ${team.displayName}: ${res.status}`);
  }

  const data = await res.json();
  const events: Array<Record<string, unknown>> = data.events ?? [];

  const games = events.slice(-12).map((event) => {
    const comps = (event.competitions as Array<Record<string, unknown>>) ?? [];
    const comp = comps[0] ?? {};
    const statusType = (comp.status as Record<string, unknown>)?.type as
      | Record<string, string>
      | undefined;
    const competitors = (comp.competitors as Array<Record<string, unknown>>) ?? [];
    const scores = competitors
      .map((c) => {
        const name = (c.team as Record<string, string>)?.shortDisplayName ?? "TBD";
        const scoreObj = c.score as Record<string, unknown> | string | undefined;
        const val =
          typeof scoreObj === "object" && scoreObj !== null
            ? scoreObj.displayValue
            : scoreObj;
        return val !== undefined ? `${name} ${val}` : name;
      })
      .join(" vs ");

    return {
      gameId: String(event.id ?? ""),
      date: typeof event.date === "string" ? event.date.slice(0, 10) : "TBD",
      matchup: String(event.name ?? scores),
      scores,
      status: statusType?.shortDetail ?? statusType?.description ?? "Scheduled",
    };
  });

  return { team: team.displayName, games };
}

export async function getTeamRoster(league: LeagueKey, teamQuery: string) {
  const team = await resolveTeam(league, teamQuery);
  if (!team) {
    return { error: `No ${league.toUpperCase()} team found matching "${teamQuery}".` };
  }

  const path = LEAGUE_PATHS[league];
  const url = `https://site.api.espn.com/apis/site/v2/sports/${path}/teams/${team.id}/roster`;
  const res = await fetch(url, { next: { revalidate: 3600 } });
  if (!res.ok) {
    throw new Error(`ESPN roster failed for ${team.displayName}: ${res.status}`);
  }

  const data = await res.json();
  const rawGroups = (data.athletes as Array<Record<string, unknown>>) ?? [];
  const players: Array<{
    name: string;
    position?: string;
    jersey?: string;
    status?: string;
  }> = [];

  for (const item of rawGroups) {
    const items = item.items as Array<Record<string, unknown>> | undefined;
    const list = items ?? [item];
    for (const p of list) {
      const pos = p.position as Record<string, string> | undefined;
      const st = p.status as Record<string, string> | undefined;
      players.push({
        name: String(p.fullName ?? p.displayName ?? "Unknown"),
        position: pos?.abbreviation ?? pos?.name,
        jersey: p.jersey ? String(p.jersey) : undefined,
        status: st?.name,
      });
    }
  }

  return { team: team.displayName, players: players.slice(0, 45) };
}

export async function getLeagueInjuries(league: LeagueKey, teamFilter?: string) {
  const path = LEAGUE_PATHS[league];
  const url = `https://site.api.espn.com/apis/site/v2/sports/${path}/injuries`;
  // NFL injuries payload exceeds Next.js's 2MB data cache limit (~11.7MB); keep cache for other leagues.
  const fetchOpts: RequestInit =
    league === "nfl"
      ? { cache: "no-store", signal: AbortSignal.timeout(8000) }
      : { next: { revalidate: 300 }, signal: AbortSignal.timeout(8000) };
  const res = await fetch(url, fetchOpts);
  if (!res.ok) {
    throw new Error(`ESPN injuries failed for ${league}: ${res.status}`);
  }

  const data = await res.json();
  const teams = (data.injuries as Array<Record<string, unknown>>) ?? [];
  const q = teamFilter?.trim().toLowerCase();

  const filtered = q
    ? teams.filter((t) => String(t.displayName ?? "").toLowerCase().includes(q))
    : teams.slice(0, 8);

  return filtered.map((t) => {
    const list = (t.injuries as Array<Record<string, unknown>>) ?? [];
    return {
      team: String(t.displayName ?? "Unknown"),
      injuries: list.slice(0, 10).map((inj) => {
        const athlete = inj.athlete as Record<string, string> | undefined;
        return {
          player: athlete?.displayName ?? "Unknown",
          position: (inj.position as Record<string, string> | undefined)?.abbreviation,
          status: String(inj.status ?? "Unknown"),
          comment: typeof inj.shortComment === "string" ? inj.shortComment : undefined,
        };
      }),
    };
  });
}

export async function getGameSummary(league: LeagueKey, gameId: string) {
  const path = LEAGUE_PATHS[league];
  const url = `https://site.api.espn.com/apis/site/v2/sports/${path}/summary?event=${encodeURIComponent(
    gameId
  )}`;
  const res = await fetch(url, { next: { revalidate: 30 } });
  if (!res.ok) {
    throw new Error(`ESPN game summary failed for ${gameId}: ${res.status}`);
  }

  const data = await res.json();
  const header = data.header as Record<string, unknown> | undefined;
  const comps = (header?.competitions as Array<Record<string, unknown>>) ?? [];
  const comp = comps[0] ?? {};
  const competitors = (comp.competitors as Array<Record<string, unknown>>) ?? [];

  const teams = competitors.map((c) => {
    const team = c.team as Record<string, string> | undefined;
    return {
      team: team?.displayName ?? "Unknown",
      homeAway: c.homeAway,
      score: c.score ?? "0",
      record: ((c.record as Array<Record<string, string>> | undefined) ?? [])[0]?.displayValue,
    };
  });

  const gameInfo = data.gameInfo as Record<string, unknown> | undefined;
  const venue = (gameInfo?.venue as Record<string, string> | undefined)?.fullName;

  const leadersRaw = (data.leaders as Array<Record<string, unknown>>) ?? [];
  const leaders = leadersRaw.slice(0, 2).map((teamL) => {
    const teamName = (teamL.team as Record<string, string> | undefined)?.displayName ?? "Team";
    const cats = (teamL.leaders as Array<Record<string, unknown>>) ?? [];
    return {
      team: teamName,
      stats: cats.slice(0, 3).map((cat) => {
        const top = ((cat.leaders as Array<Record<string, unknown>>) ?? [])[0];
        const athlete = top?.athlete as Record<string, string> | undefined;
        return {
          category: String(cat.displayName ?? cat.name ?? ""),
          player: athlete?.displayName ?? "N/A",
          value: String(top?.displayValue ?? ""),
        };
      }),
    };
  });

  const statusObj = (comp.status as Record<string, unknown>)?.type as
    | Record<string, string>
    | undefined;

  return {
    gameId,
    status: statusObj?.shortDetail ?? statusObj?.description ?? "Unknown",
    venue,
    teams,
    leaders,
  };
}

export async function getRankings(league: "ncaaf" | "ncaab") {
  const path = LEAGUE_PATHS[league];
  const url = `https://site.api.espn.com/apis/site/v2/sports/${path}/rankings`;
  const res = await fetch(url, { next: { revalidate: 1800 } });
  if (!res.ok) {
    throw new Error(`ESPN rankings failed for ${league}: ${res.status}`);
  }

  const data = await res.json();
  const rankings = (data.rankings as Array<Record<string, unknown>>) ?? [];
  const topPoll = rankings[0];
  if (!topPoll) return { poll: "Unavailable", teams: [] };

  const ranks = (topPoll.ranks as Array<Record<string, unknown>>) ?? [];
  return {
    poll: String(topPoll.name ?? "Top 25"),
    teams: ranks.slice(0, 25).map((r) => {
      const team = r.team as Record<string, string> | undefined;
      return {
        rank: Number(r.current ?? 0),
        team: `${team?.location ?? ""} ${team?.name ?? ""}`.trim(),
        record: String(r.recordSummary ?? ""),
      };
    }),
  };
}

export async function searchAthletes(query: string) {
  const url = `https://site.web.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(
    query
  )}&limit=8&type=player`;
  const res = await fetch(url, { next: { revalidate: 300 } });
  if (!res.ok) {
    throw new Error(`ESPN athlete search failed: ${res.status}`);
  }

  const data = await res.json();
  const items = (data.items as Array<Record<string, unknown>>) ?? [];
  return items.map((item) => ({
    name: String(item.displayName ?? item.name ?? "Unknown"),
    sport: String(item.sport ?? ""),
    league: String(item.league ?? ""),
    team: String(item.team ?? ""),
    description: typeof item.description === "string" ? item.description : undefined,
  }));
}
