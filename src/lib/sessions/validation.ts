export type SessionIssueField =
  | "title"
  | "date"
  | "game"
  | "teams"
  | "players"
  | "scores";

export type SessionIssue = { field: SessionIssueField; message: string };

type RosterDraft = {
  players: { displayName: string; teamName: string }[];
  teamMode: boolean;
  teams: string[];
};

export function validateRosterDraft({
  players,
  teamMode,
  teams,
}: RosterDraft): SessionIssue[] {
  const issues: SessionIssue[] = [];

  if (teamMode) {
    const names = teams.map((t) => t.trim());
    const named = names.filter(Boolean);
    if (named.length < names.length) {
      issues.push({ field: "teams", message: "Give every team a name." });
    }
    if (named.length < 2) {
      issues.push({
        field: "teams",
        message: "Team scoring needs at least 2 named teams.",
      });
    }
    if (new Set(named).size < named.length) {
      issues.push({
        field: "teams",
        message: "Give each team a different name.",
      });
    }
  }

  if (players.length === 0) {
    issues.push({ field: "players", message: "Add at least one player." });
  } else if (players.some((p) => !p.displayName.trim())) {
    issues.push({
      field: "players",
      message: "Enter a name for every guest, or remove the empty one.",
    });
  }

  if (teamMode) {
    const named = new Set(teams.map((t) => t.trim()).filter(Boolean));
    if (players.some((p) => !named.has(p.teamName.trim()))) {
      issues.push({
        field: "players",
        message: "Assign every player to a team.",
      });
    }
  }

  return issues;
}

export function validateSessionDraft(
  draft: RosterDraft & {
    title: string;
    sessionDate: string;
    gameId: string | null;
    hasGames: boolean;
    playersLoading?: boolean;
    invalidScore?: boolean;
  }
): SessionIssue[] {
  const issues: SessionIssue[] = [];

  if (!draft.title.trim()) {
    issues.push({ field: "title", message: "Add a title." });
  }
  if (!draft.sessionDate || Number.isNaN(new Date(draft.sessionDate).getTime())) {
    issues.push({ field: "date", message: "Choose a date and time." });
  }
  if (!draft.gameId) {
    issues.push({
      field: "game",
      message: draft.hasGames
        ? "Select a game."
        : "Add a game to your collection first.",
    });
  }

  if (draft.playersLoading) {
    issues.push({
      field: "players",
      message: "Your profile is still loading. Try again in a moment.",
    });
  } else {
    issues.push(...validateRosterDraft(draft));
  }

  if (draft.invalidScore) {
    issues.push({ field: "scores", message: "Enter a valid number for each score." });
  }

  return issues;
}

/** True when a number input holds text the browser can't parse. */
export function hasInvalidNumberInput(form: HTMLFormElement): boolean {
  return Array.from(
    form.querySelectorAll<HTMLInputElement>('input[type="number"]')
  ).some((input) => input.validity.badInput);
}

/** Format a date for an `<input type="datetime-local">` in local time. */
export function toDateTimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
