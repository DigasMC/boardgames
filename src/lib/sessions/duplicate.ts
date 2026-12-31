import type {
  GameSession,
  ScoringMode,
  SessionPlayer,
  SessionPlayerInput,
  SessionScore,
  SessionStatus,
  SessionTeam,
} from "@/types/database";
import type { CreateSessionScoreInput } from "./scores";

export type DuplicableSession = GameSession & {
  session_games?: { game: { id: string } | null }[] | null;
  session_players?: SessionPlayer[] | null;
  session_scores?: SessionScore[] | null;
  session_teams?: SessionTeam[] | null;
};

export type DuplicateSessionInput = {
  duplicate: true;
  title: string;
  sessionDate: string;
  location: string | null;
  notes: string | null;
  gameId: string;
  scoringMode: ScoringMode;
  teams: string[];
  players: SessionPlayerInput[];
  status: SessionStatus;
  scores: CreateSessionScoreInput[];
};

/** Build a create payload that copies every field of `source` except its date. */
export function buildDuplicateSessionInput(
  source: DuplicableSession,
  now: Date = new Date()
): DuplicateSessionInput {
  const gameId = source.session_games?.[0]?.game?.id;
  if (!gameId) {
    throw new Error("This session has no game to copy.");
  }

  const scoringMode: ScoringMode =
    source.scoring_mode === "team" ? "team" : "individual";
  const teams =
    scoringMode === "team"
      ? [...(source.session_teams ?? [])].sort(
          (a, b) => a.sort_order - b.sort_order
        )
      : [];
  const teamNameById = new Map(teams.map((t) => [t.id, t.name.trim()]));

  // Keep source order; playerIndex below refers to this same list.
  const players = (source.session_players ?? []).filter((p) =>
    p.display_name.trim()
  );
  const playerIndexById = new Map(players.map((p, i) => [p.id, i]));

  const scores: CreateSessionScoreInput[] = [];
  for (const row of source.session_scores ?? []) {
    if (row.game_id !== gameId) continue;
    const values = {
      score: row.score == null ? null : Number(row.score),
      isWinner: Boolean(row.is_winner),
      notes: row.notes ?? null,
    };
    if (scoringMode === "team") {
      const teamName = row.team_id ? teamNameById.get(row.team_id) : undefined;
      if (teamName) scores.push({ teamName, ...values });
    } else {
      const playerIndex = row.player_id
        ? playerIndexById.get(row.player_id)
        : undefined;
      if (playerIndex !== undefined) scores.push({ playerIndex, ...values });
    }
  }

  return {
    duplicate: true,
    title: source.title,
    sessionDate: now.toISOString(),
    location: source.location ?? null,
    notes: source.notes ?? null,
    gameId,
    scoringMode,
    teams: teams.map((t) => t.name.trim()),
    players: players.map((p) => ({
      displayName: p.display_name.trim(),
      userId: p.user_id ?? null,
      teamName: p.team_id ? (teamNameById.get(p.team_id) ?? null) : null,
      ...(p.color ? { color: p.color } : {}),
    })),
    status: source.status,
    scores,
  };
}
