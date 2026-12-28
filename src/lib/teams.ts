export interface TeamEntry {
  name: string;
  league: "NFL" | "NBA" | "MLB" | "NHL" | "WNBA";
  abbr: string;
}

export const ALL_TEAMS: TeamEntry[] = [
  // NFL (32)
  { name: "Arizona Cardinals", league: "NFL", abbr: "ARI" },
  { name: "Atlanta Falcons", league: "NFL", abbr: "ATL" },
  { name: "Baltimore Ravens", league: "NFL", abbr: "BAL" },
  { name: "Buffalo Bills", league: "NFL", abbr: "BUF" },
  { name: "Carolina Panthers", league: "NFL", abbr: "CAR" },
  { name: "Chicago Bears", league: "NFL", abbr: "CHI" },
  { name: "Cincinnati Bengals", league: "NFL", abbr: "CIN" },
  { name: "Cleveland Browns", league: "NFL", abbr: "CLE" },
  { name: "Dallas Cowboys", league: "NFL", abbr: "DAL" },
  { name: "Denver Broncos", league: "NFL", abbr: "DEN" },
  { name: "Detroit Lions", league: "NFL", abbr: "DET" },
  { name: "Green Bay Packers", league: "NFL", abbr: "GB" },
  { name: "Houston Texans", league: "NFL", abbr: "HOU" },
  { name: "Indianapolis Colts", league: "NFL", abbr: "IND" },
  { name: "Jacksonville Jaguars", league: "NFL", abbr: "JAX" },
  { name: "Kansas City Chiefs", league: "NFL", abbr: "KC" },
  { name: "Las Vegas Raiders", league: "NFL", abbr: "LV" },
  { name: "Los Angeles Chargers", league: "NFL", abbr: "LAC" },
  { name: "Los Angeles Rams", league: "NFL", abbr: "LAR" },
  { name: "Miami Dolphins", league: "NFL", abbr: "MIA" },
  { name: "Minnesota Vikings", league: "NFL", abbr: "MIN" },
  { name: "New England Patriots", league: "NFL", abbr: "NE" },
  { name: "New Orleans Saints", league: "NFL", abbr: "NO" },
  { name: "New York Giants", league: "NFL", abbr: "NYG" },
  { name: "New York Jets", league: "NFL", abbr: "NYJ" },
  { name: "Philadelphia Eagles", league: "NFL", abbr: "PHI" },
  { name: "Pittsburgh Steelers", league: "NFL", abbr: "PIT" },
  { name: "San Francisco 49ers", league: "NFL", abbr: "SF" },
  { name: "Seattle Seahawks", league: "NFL", abbr: "SEA" },
  { name: "Tampa Bay Buccaneers", league: "NFL", abbr: "TB" },
  { name: "Tennessee Titans", league: "NFL", abbr: "TEN" },
  { name: "Washington Commanders", league: "NFL", abbr: "WSH" },

  // NBA (30)
  { name: "Atlanta Hawks", league: "NBA", abbr: "ATL" },
  { name: "Boston Celtics", league: "NBA", abbr: "BOS" },
  { name: "Brooklyn Nets", league: "NBA", abbr: "BKN" },
  { name: "Charlotte Hornets", league: "NBA", abbr: "CHA" },
  { name: "Chicago Bulls", league: "NBA", abbr: "CHI" },
  { name: "Cleveland Cavaliers", league: "NBA", abbr: "CLE" },
  { name: "Dallas Mavericks", league: "NBA", abbr: "DAL" },
  { name: "Denver Nuggets", league: "NBA", abbr: "DEN" },
  { name: "Detroit Pistons", league: "NBA", abbr: "DET" },
  { name: "Golden State Warriors", league: "NBA", abbr: "GSW" },
  { name: "Houston Rockets", league: "NBA", abbr: "HOU" },
  { name: "Indiana Pacers", league: "NBA", abbr: "IND" },
  { name: "LA Clippers", league: "NBA", abbr: "LAC" },
  { name: "Los Angeles Lakers", league: "NBA", abbr: "LAL" },
  { name: "Memphis Grizzlies", league: "NBA", abbr: "MEM" },
  { name: "Miami Heat", league: "NBA", abbr: "MIA" },
  { name: "Milwaukee Bucks", league: "NBA", abbr: "MIL" },
  { name: "Minnesota Timberwolves", league: "NBA", abbr: "MIN" },
  { name: "New Orleans Pelicans", league: "NBA", abbr: "NOP" },
  { name: "New York Knicks", league: "NBA", abbr: "NYK" },
  { name: "Oklahoma City Thunder", league: "NBA", abbr: "OKC" },
  { name: "Orlando Magic", league: "NBA", abbr: "ORL" },
  { name: "Philadelphia 76ers", league: "NBA", abbr: "PHI" },
  { name: "Phoenix Suns", league: "NBA", abbr: "PHX" },
  { name: "Portland Trail Blazers", league: "NBA", abbr: "POR" },
  { name: "Sacramento Kings", league: "NBA", abbr: "SAC" },
  { name: "San Antonio Spurs", league: "NBA", abbr: "SAS" },
  { name: "Toronto Raptors", league: "NBA", abbr: "TOR" },
  { name: "Utah Jazz", league: "NBA", abbr: "UTA" },
  { name: "Washington Wizards", league: "NBA", abbr: "WAS" },

  // MLB (30)
  { name: "Arizona Diamondbacks", league: "MLB", abbr: "ARI" },
  { name: "Athletics", league: "MLB", abbr: "ATH" },
  { name: "Atlanta Braves", league: "MLB", abbr: "ATL" },
  { name: "Baltimore Orioles", league: "MLB", abbr: "BAL" },
  { name: "Boston Red Sox", league: "MLB", abbr: "BOS" },
  { name: "Chicago Cubs", league: "MLB", abbr: "CHC" },
  { name: "Chicago White Sox", league: "MLB", abbr: "CHW" },
  { name: "Cincinnati Reds", league: "MLB", abbr: "CIN" },
  { name: "Cleveland Guardians", league: "MLB", abbr: "CLE" },
  { name: "Colorado Rockies", league: "MLB", abbr: "COL" },
  { name: "Detroit Tigers", league: "MLB", abbr: "DET" },
  { name: "Houston Astros", league: "MLB", abbr: "HOU" },
  { name: "Kansas City Royals", league: "MLB", abbr: "KC" },
  { name: "Los Angeles Angels", league: "MLB", abbr: "LAA" },
  { name: "Los Angeles Dodgers", league: "MLB", abbr: "LAD" },
  { name: "Miami Marlins", league: "MLB", abbr: "MIA" },
  { name: "Milwaukee Brewers", league: "MLB", abbr: "MIL" },
  { name: "Minnesota Twins", league: "MLB", abbr: "MIN" },
  { name: "New York Mets", league: "MLB", abbr: "NYM" },
  { name: "New York Yankees", league: "MLB", abbr: "NYY" },
  { name: "Philadelphia Phillies", league: "MLB", abbr: "PHI" },
  { name: "Pittsburgh Pirates", league: "MLB", abbr: "PIT" },
  { name: "San Diego Padres", league: "MLB", abbr: "SD" },
  { name: "San Francisco Giants", league: "MLB", abbr: "SF" },
  { name: "Seattle Mariners", league: "MLB", abbr: "SEA" },
  { name: "St. Louis Cardinals", league: "MLB", abbr: "STL" },
  { name: "Tampa Bay Rays", league: "MLB", abbr: "TB" },
  { name: "Texas Rangers", league: "MLB", abbr: "TEX" },
  { name: "Toronto Blue Jays", league: "MLB", abbr: "TOR" },
  { name: "Washington Nationals", league: "MLB", abbr: "WSH" },

  // NHL (32)
  { name: "Anaheim Ducks", league: "NHL", abbr: "ANA" },
  { name: "Boston Bruins", league: "NHL", abbr: "BOS" },
  { name: "Buffalo Sabres", league: "NHL", abbr: "BUF" },
  { name: "Calgary Flames", league: "NHL", abbr: "CGY" },
  { name: "Carolina Hurricanes", league: "NHL", abbr: "CAR" },
  { name: "Chicago Blackhawks", league: "NHL", abbr: "CHI" },
  { name: "Colorado Avalanche", league: "NHL", abbr: "COL" },
  { name: "Columbus Blue Jackets", league: "NHL", abbr: "CBJ" },
  { name: "Dallas Stars", league: "NHL", abbr: "DAL" },
  { name: "Detroit Red Wings", league: "NHL", abbr: "DET" },
  { name: "Edmonton Oilers", league: "NHL", abbr: "EDM" },
  { name: "Florida Panthers", league: "NHL", abbr: "FLA" },
  { name: "Los Angeles Kings", league: "NHL", abbr: "LAK" },
  { name: "Minnesota Wild", league: "NHL", abbr: "MIN" },
  { name: "Montreal Canadiens", league: "NHL", abbr: "MTL" },
  { name: "Nashville Predators", league: "NHL", abbr: "NSH" },
  { name: "New Jersey Devils", league: "NHL", abbr: "NJD" },
  { name: "New York Islanders", league: "NHL", abbr: "NYI" },
  { name: "New York Rangers", league: "NHL", abbr: "NYR" },
  { name: "Ottawa Senators", league: "NHL", abbr: "OTT" },
  { name: "Philadelphia Flyers", league: "NHL", abbr: "PHI" },
  { name: "Pittsburgh Penguins", league: "NHL", abbr: "PIT" },
  { name: "San Jose Sharks", league: "NHL", abbr: "SJS" },
  { name: "Seattle Kraken", league: "NHL", abbr: "SEA" },
  { name: "St. Louis Blues", league: "NHL", abbr: "STL" },
  { name: "Tampa Bay Lightning", league: "NHL", abbr: "TBL" },
  { name: "Toronto Maple Leafs", league: "NHL", abbr: "TOR" },
  { name: "Utah Hockey Club", league: "NHL", abbr: "UTA" },
  { name: "Vancouver Canucks", league: "NHL", abbr: "VAN" },
  { name: "Vegas Golden Knights", league: "NHL", abbr: "VGK" },
  { name: "Washington Capitals", league: "NHL", abbr: "WSH" },
  { name: "Winnipeg Jets", league: "NHL", abbr: "WPG" },

  // WNBA (13)
  { name: "Atlanta Dream", league: "WNBA", abbr: "ATL" },
  { name: "Chicago Sky", league: "WNBA", abbr: "CHI" },
  { name: "Connecticut Sun", league: "WNBA", abbr: "CON" },
  { name: "Dallas Wings", league: "WNBA", abbr: "DAL" },
  { name: "Golden State Valkyries", league: "WNBA", abbr: "GSV" },
  { name: "Indiana Fever", league: "WNBA", abbr: "IND" },
  { name: "Las Vegas Aces", league: "WNBA", abbr: "LVA" },
  { name: "Los Angeles Sparks", league: "WNBA", abbr: "LAS" },
  { name: "Minnesota Lynx", league: "WNBA", abbr: "MIN" },
  { name: "New York Liberty", league: "WNBA", abbr: "NYL" },
  { name: "Phoenix Mercury", league: "WNBA", abbr: "PHX" },
  { name: "Seattle Storm", league: "WNBA", abbr: "SEA" },
  { name: "Washington Mystics", league: "WNBA", abbr: "WAS" },
];

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);

  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      dp[j] =
        a[i - 1] === b[j - 1]
          ? prev
          : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = temp;
    }
  }
  return dp[n];
}

export function searchTeams(
  query: string,
  exclude: string[] = [],
  limit = 6
): TeamEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const excluded = new Set(exclude.map((t) => t.toLowerCase()));

  const scored: Array<{ team: TeamEntry; score: number }> = [];

  for (const team of ALL_TEAMS) {
    const nameLower = team.name.toLowerCase();
    const abbrLower = team.abbr.toLowerCase();
    if (excluded.has(nameLower)) continue;

    const words = nameLower.split(" ");
    const nickname = words[words.length - 1];

    let score = 999;

    if (abbrLower === q || nickname === q || nameLower === q) {
      score = 0;
    } else if (nickname.startsWith(q) || nameLower.startsWith(q)) {
      score = 1;
    } else if (nameLower.includes(q)) {
      score = 2;
    } else {
      const maxDist = q.length <= 4 ? 1 : 2;
      const bestWordDist = Math.min(
        ...words.map((w) => editDistance(q, w)),
        editDistance(q, nickname)
      );
      if (bestWordDist <= maxDist) {
        score = 3 + bestWordDist;
      }
    }

    if (score < 999) {
      scored.push({ team, score });
    }
  }

  return scored
    .sort((a, b) => a.score - b.score || a.team.name.localeCompare(b.team.name))
    .slice(0, limit)
    .map((s) => s.team);
}
