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
