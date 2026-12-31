import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SessionPlayer, SessionScore } from "@/types/database";
import { buildDuplicateSessionInput, type DuplicableSession } from "./duplicate";
import {
  toDateTimeLocalValue,
  validateRosterDraft,
  validateSessionDraft,
} from "./validation";

const old = "2025-03-01T20:00:00.000Z";
const now = new Date("2026-12-31T01:30:00.000Z");

const player = (id: string, extra: Partial<SessionPlayer> = {}): SessionPlayer => ({
  id,
  session_id: "s1",
  display_name: id,
  user_id: null,
  team_id: null,
  color: null,
  created_at: old,
  ...extra,
});

const score = (extra: Partial<SessionScore>): SessionScore => ({
  id: "sc",
  session_id: "s1",
  player_id: null,
  team_id: null,
  game_id: "g1",
  score: null,
  is_winner: false,
  notes: null,
  created_at: old,
  ...extra,
});

const source: DuplicableSession = {
  id: "s1",
  host_id: "u1",
  title: "Friday Catan",
  session_date: old,
  location: "Home",
  notes: "Longest road",
  status: "completed",
  scoring_mode: "individual",
  created_at: old,
  updated_at: old,
  session_games: [{ game: { id: "g1" } }],
  session_players: [
    player("Ana", { user_id: "u1", color: "red" }),
    player("Rui"),
  ],
  session_scores: [
    score({ player_id: "Rui", score: 10, is_winner: true, notes: "close" }),
    score({ player_id: "Ana", score: 0 }),
  ],
};

describe("buildDuplicateSessionInput", () => {
  it("copies everything and sets the date to now", () => {
    assert.deepEqual(buildDuplicateSessionInput(source, now), {
      duplicate: true,
      title: "Friday Catan",
      sessionDate: now.toISOString(),
      location: "Home",
      notes: "Longest road",
      gameId: "g1",
      scoringMode: "individual",
      teams: [],
      players: [
        { displayName: "Ana", userId: "u1", teamName: null, color: "red" },
        { displayName: "Rui", userId: null, teamName: null },
      ],
      status: "completed",
      scores: [
        { playerIndex: 1, score: 10, isWinner: true, notes: "close" },
        { playerIndex: 0, score: 0, isWinner: false, notes: null },
      ],
    });
  });

  it("keeps team order, membership, and team scores", () => {
    const team = (id: string, sort_order: number) => ({
      id,
      session_id: "s1",
      name: id,
      sort_order,
      created_at: old,
    });
    const copy = buildDuplicateSessionInput(
      {
        ...source,
        scoring_mode: "team",
        session_teams: [team("Blue", 1), team("Red", 0)],
        session_players: [
          player("Ana", { team_id: "Blue" }),
          player("Rui", { team_id: "Red" }),
        ],
        session_scores: [score({ team_id: "Blue", score: 5, is_winner: true })],
      },
      now
    );
    assert.deepEqual(copy.teams, ["Red", "Blue"]);
    assert.deepEqual(
      copy.players.map((p) => p.teamName),
      ["Blue", "Red"]
    );
    assert.deepEqual(copy.scores, [
      { teamName: "Blue", score: 5, isWinner: true, notes: null },
    ]);
  });

  it("refuses a session without a game", () => {
    assert.throws(() =>
      buildDuplicateSessionInput({ ...source, session_games: [] }, now)
    );
  });
});

describe("validateSessionDraft", () => {
  const valid = {
    title: "Game Night",
    sessionDate: "2026-12-31T20:00",
    gameId: "g1",
    hasGames: true,
    players: [{ displayName: "Ana", teamName: "A" }],
    teamMode: false,
    teams: ["A", "B"],
  };
  const fields = (issues: { field: string }[]) => issues.map((i) => i.field);

  it("accepts a complete draft", () => {
    assert.deepEqual(validateSessionDraft(valid), []);
    assert.deepEqual(validateSessionDraft({ ...valid, teamMode: true }), []);
  });

  it("lists every missing field at once", () => {
    const issues = validateSessionDraft({
      ...valid,
      title: "  ",
      sessionDate: "",
      gameId: null,
      players: [{ displayName: "", teamName: "A" }],
    });
    assert.deepEqual(fields(issues), ["title", "date", "game", "players"]);
  });

  it("explains an empty collection", () => {
    const [issue] = validateSessionDraft({ ...valid, gameId: null, hasGames: false });
    assert.match(issue!.message, /collection/);
  });

  it("checks roster and teams", () => {
    assert.deepEqual(fields(validateRosterDraft({ ...valid, players: [] })), [
      "players",
    ]);
    assert.deepEqual(
      fields(validateRosterDraft({ ...valid, teamMode: true, teams: ["A", "A "] })),
      ["teams"]
    );
    assert.deepEqual(
      fields(
        validateRosterDraft({
          ...valid,
          teamMode: true,
          players: [{ displayName: "Ana", teamName: "" }],
        })
      ),
      ["players"]
    );
  });

  it("formats local time for datetime inputs", () => {
    assert.equal(
      toDateTimeLocalValue(new Date(2026, 0, 5, 9, 7)),
      "2026-01-05T09:07"
    );
  });
});
