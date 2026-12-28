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
  matchup: string;
  status: string;
  score: string;
  startTime?: string;
}

export async function getLiveScores(league: LeagueKey): Promise<LiveGame[]> {
  const path = LEAGUE_PATHS[league];
  const url = `https://site.api.espn.com/apis/site/v2/sports/${path}/scoreboard`;

  const res = await fetch(url, { next: { revalidate: 30 } });
  if (!res.ok) {
    throw new Error(`ESPN scoreboard request failed for ${league}: ${res.status}`);
  }

  const data = await res.json();
  const events: Array<Record<string, unknown>> = data.events ?? [];

  return events.slice(0, 15).map((event) => {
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

    return {
      matchup: `${awayTeam} @ ${homeTeam}`,
      status: statusObj?.shortDetail ?? statusObj?.description ?? "Scheduled",
      score: `${awayScore} - ${homeScore}`,
      startTime: typeof event.date === "string" ? event.date : undefined,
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
