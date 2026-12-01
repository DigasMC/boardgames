import type { SessionHistoryRow } from "@/components/SessionHistoryCard";
import type { Game, SessionPlayer, SessionScore } from "@/types/database";

export type StatsFilters = {
  dateFrom: string | null;
  dateTo: string | null;
  gameId: string | null;
  opponentKey: string | null;
  completedOnly: boolean;
};

export type NamedCount = {
  key: string;
  label: string;
  count: number;
  thumbnailUrl?: string | null;
};

export type MonthBucket = {
  key: string;
  label: string;
  year: number;
  month: number;
  plays: number;
  wins: number;
  losses: number;
};

export type RecentActivityItem = {
  sessionId: string;
  title: string;
  sessionDate: string;
  status: string;
  gameName: string | null;
  thumbnailUrl: string | null;
  outcome: "win" | "loss" | "unscored" | "n/a";
};

export type ComputedStats = {
  sessionsInScope: number;
  scoredSessions: number;
  wins: number;
  losses: number;
  winRate: number | null;
  uniqueGames: number;
  uniqueOpponents: number;
  estimatedPlaytimeMinutes: number;
  currentWinStreak: number;
  bestWinStreak: number;
  topGames: NamedCount[];
  topOpponents: NamedCount[];
  playsByMonth: MonthBucket[];
  gamesByMonth: { monthKey: string; monthLabel: string; games: NamedCount[] }[];
  recent: RecentActivityItem[];
  filterOptions: {
    games: { id: string; name: string }[];
    opponents: { key: string; label: string }[];
  };
};

const EMPTY: ComputedStats = {
  sessionsInScope: 0,
  scoredSessions: 0,
  wins: 0,
  losses: 0,
  winRate: null,
  uniqueGames: 0,
  uniqueOpponents: 0,
  estimatedPlaytimeMinutes: 0,
  currentWinStreak: 0,
  bestWinStreak: 0,
  topGames: [],
  topOpponents: [],
  playsByMonth: [],
  gamesByMonth: [],
  recent: [],
  filterOptions: { games: [], opponents: [] },
};

function sessionGames(session: SessionHistoryRow): Game[] {
  return (session.session_games ?? [])
    .map((sg) => sg.game)
    .filter((g): g is Game => Boolean(g));
}

function findMyPlayer(
  session: SessionHistoryRow,
  userId: string | null
): SessionPlayer | null {
  if (!userId) return null;
  return (
    (session.session_players ?? []).find((p) => p.user_id === userId) ?? null
  );
}

function winnerScore(scores: SessionScore[]): SessionScore | undefined {
  if (scores.length === 0) return undefined;
  return (
    scores.find((s) => s.is_winner) ??
    [...scores].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0]
  );
}

function didUserWin(
  session: SessionHistoryRow,
  userId: string | null
): boolean | null {
  const me = findMyPlayer(session, userId);
  if (!me) return null;
  const scores = session.session_scores ?? [];
  if (scores.length === 0) return null;

  const explicit = scores.some(
    (s) =>
      s.is_winner &&
      (s.player_id === me.id ||
        (me.team_id != null && s.team_id === me.team_id))
  );
  if (explicit) return true;

  if (scores.some((s) => s.is_winner)) return false;

  const top = winnerScore(scores);
  if (!top) return null;
  if (top.player_id === me.id) return true;
  if (me.team_id != null && top.team_id === me.team_id) return true;
  return false;
}

function opponentKey(player: SessionPlayer): string {
  if (player.user_id) return `user:${player.user_id}`;
  return `guest:${player.display_name.trim().toLowerCase()}`;
}

function opponentLabel(player: SessionPlayer): string {
  return (
    player.profile?.display_name?.trim() ||
    player.profile?.username ||
    player.display_name
  );
}

function estimatePlaytimeMinutes(game: Game): number {
  if (game.playing_time != null && game.playing_time > 0) {
    return game.playing_time;
  }
  if (game.max_playtime != null && game.max_playtime > 0) {
    return game.max_playtime;
  }
  if (game.min_playtime != null && game.min_playtime > 0) {
    return game.min_playtime;
  }
  return 0;
}

function monthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function monthLabel(date: Date): string {
  return date.toLocaleString(undefined, { month: "short", year: "numeric" });
}

function sessionDay(session: SessionHistoryRow): string {
  return session.session_date.slice(0, 10);
}

function passesFilters(
  session: SessionHistoryRow,
  filters: StatsFilters,
  userId: string | null
): boolean {
  if (filters.completedOnly && session.status !== "completed") return false;

  const day = sessionDay(session);
  if (filters.dateFrom && day < filters.dateFrom) return false;
  if (filters.dateTo && day > filters.dateTo) return false;

  if (filters.gameId) {
    const hasGame = (session.session_games ?? []).some(
      (sg) => sg.game?.id === filters.gameId
    );
    if (!hasGame) return false;
  }

  if (filters.opponentKey) {
    const me = findMyPlayer(session, userId);
    const others = (session.session_players ?? []).filter(
      (p) => !me || p.id !== me.id
    );
    if (!others.some((p) => opponentKey(p) === filters.opponentKey)) {
      return false;
    }
  }

  return true;
}

function buildFilterOptions(sessions: SessionHistoryRow[], userId: string | null) {
  const games = new Map<string, string>();
  const opponents = new Map<string, string>();

  for (const session of sessions) {
    for (const game of sessionGames(session)) {
      games.set(game.id, game.name);
    }
    const me = findMyPlayer(session, userId);
    for (const player of session.session_players ?? []) {
      if (me && player.id === me.id) continue;
      if (userId && player.user_id === userId) continue;
      opponents.set(opponentKey(player), opponentLabel(player));
    }
  }

  return {
    games: [...games.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    opponents: [...opponents.entries()]
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  };
}

/** Aggregate personal stats from local session history. */
export function computeStats(
  sessions: SessionHistoryRow[],
  userId: string | null,
  filters: StatsFilters
): ComputedStats {
  const filterOptions = buildFilterOptions(sessions, userId);
  const scoped = sessions
    .filter((s) => passesFilters(s, filters, userId))
    .slice()
    .sort(
      (a, b) =>
        new Date(b.session_date).getTime() - new Date(a.session_date).getTime()
    );

  if (scoped.length === 0) {
    return { ...EMPTY, filterOptions };
  }

  const gameCounts = new Map<
    string,
    { label: string; count: number; thumbnailUrl: string | null }
  >();
  const opponentCounts = new Map<string, { label: string; count: number }>();
  const monthMap = new Map<string, MonthBucket>();
  const monthGameMap = new Map<
    string,
    Map<string, { label: string; count: number; thumbnailUrl: string | null }>
  >();

  let wins = 0;
  let losses = 0;
  let scoredSessions = 0;
  let playtime = 0;
  const uniqueGameIds = new Set<string>();
  const uniqueOpponentKeys = new Set<string>();

  const chronological = [...scoped].sort(
    (a, b) =>
      new Date(a.session_date).getTime() - new Date(b.session_date).getTime()
  );

  let currentWinStreak = 0;
  let bestWinStreak = 0;
  let run = 0;
  for (const session of chronological) {
    const outcome = didUserWin(session, userId);
    if (outcome === true) {
      scoredSessions += 1;
      wins += 1;
      run += 1;
      bestWinStreak = Math.max(bestWinStreak, run);
    } else if (outcome === false) {
      scoredSessions += 1;
      losses += 1;
      run = 0;
    }
  }
  for (const session of scoped) {
    const outcome = didUserWin(session, userId);
    if (outcome === true) currentWinStreak += 1;
    else if (outcome === false) break;
  }

  for (const session of scoped) {
    const date = new Date(session.session_date);
    const mKey = monthKey(date);
    const mLabel = monthLabel(date);
    const month =
      monthMap.get(mKey) ??
      ({
        key: mKey,
        label: mLabel,
        year: date.getFullYear(),
        month: date.getMonth() + 1,
        plays: 0,
        wins: 0,
        losses: 0,
      } satisfies MonthBucket);
    month.plays += 1;
    const outcome = didUserWin(session, userId);
    if (outcome === true) month.wins += 1;
    if (outcome === false) month.losses += 1;
    monthMap.set(mKey, month);

    if (!monthGameMap.has(mKey)) monthGameMap.set(mKey, new Map());
    const gamesThisMonth = monthGameMap.get(mKey)!;

    const me = findMyPlayer(session, userId);
    for (const player of session.session_players ?? []) {
      if (me && player.id === me.id) continue;
      if (userId && player.user_id === userId) continue;
      const key = opponentKey(player);
      uniqueOpponentKeys.add(key);
      const prev = opponentCounts.get(key);
      opponentCounts.set(key, {
        label: opponentLabel(player),
        count: (prev?.count ?? 0) + 1,
      });
    }

    const games = sessionGames(session);
    if (games.length === 0) continue;

    for (const game of games) {
      uniqueGameIds.add(game.id);
      playtime += estimatePlaytimeMinutes(game);
      const gPrev = gameCounts.get(game.id);
      gameCounts.set(game.id, {
        label: game.name,
        count: (gPrev?.count ?? 0) + 1,
        thumbnailUrl: game.thumbnail_url ?? game.image_url ?? null,
      });
      const mg = gamesThisMonth.get(game.id);
      gamesThisMonth.set(game.id, {
        label: game.name,
        count: (mg?.count ?? 0) + 1,
        thumbnailUrl: game.thumbnail_url ?? game.image_url ?? null,
      });
    }
  }

  const topGames: NamedCount[] = [...gameCounts.entries()]
    .map(([key, v]) => ({
      key,
      label: v.label,
      count: v.count,
      thumbnailUrl: v.thumbnailUrl,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 8);

  const topOpponents: NamedCount[] = [...opponentCounts.entries()]
    .map(([key, v]) => ({ key, label: v.label, count: v.count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 8);

  const playsByMonth = [...monthMap.values()].sort((a, b) =>
    a.key.localeCompare(b.key)
  );

  const gamesByMonth = [...monthGameMap.entries()]
    .map(([key, map]) => {
      const bucket = monthMap.get(key);
      return {
        monthKey: key,
        monthLabel: bucket?.label ?? key,
        games: [...map.entries()]
          .map(([gKey, v]) => ({
            key: gKey,
            label: v.label,
            count: v.count,
            thumbnailUrl: v.thumbnailUrl,
          }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 5),
      };
    })
    .sort((a, b) => b.monthKey.localeCompare(a.monthKey));

  const recent: RecentActivityItem[] = scoped.slice(0, 12).map((session) => {
    const primary = sessionGames(session)[0] ?? null;
    const outcome = didUserWin(session, userId);
    let mapped: RecentActivityItem["outcome"] = "n/a";
    if (findMyPlayer(session, userId) == null) mapped = "n/a";
    else if (outcome === true) mapped = "win";
    else if (outcome === false) mapped = "loss";
    else mapped = "unscored";

    return {
      sessionId: session.id,
      title: session.title,
      sessionDate: session.session_date,
      status: session.status,
      gameName: primary?.name ?? null,
      thumbnailUrl: primary?.thumbnail_url ?? primary?.image_url ?? null,
      outcome: mapped,
    };
  });

  return {
    sessionsInScope: scoped.length,
    scoredSessions,
    wins,
    losses,
    winRate: scoredSessions > 0 ? wins / scoredSessions : null,
    uniqueGames: uniqueGameIds.size,
    uniqueOpponents: uniqueOpponentKeys.size,
    estimatedPlaytimeMinutes: playtime,
    currentWinStreak,
    bestWinStreak,
    topGames,
    topOpponents,
    playsByMonth,
    gamesByMonth,
    recent,
    filterOptions,
  };
}

export function formatPlaytime(minutes: number): string {
  if (minutes <= 0) return "—";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (rem === 0) return `${hours}h`;
  return `${hours}h ${rem}m`;
}

export function formatWinRate(rate: number | null): string {
  if (rate == null) return "—";
  return `${Math.round(rate * 100)}%`;
}
