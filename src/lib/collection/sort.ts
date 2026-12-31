import type { Game, SessionStatus } from "@/types/database";

export const COLLECTION_SORT_OPTIONS = [
  { value: "name-asc", label: "Name (A–Z)" },
  { value: "name-desc", label: "Name (Z–A)" },
  { value: "most-played", label: "Most played" },
  { value: "weight", label: "Weight (heaviest first)" },
  { value: "score", label: "Score (BGG rating)" },
] as const;

export type CollectionSort = (typeof COLLECTION_SORT_OPTIONS)[number]["value"];

export const DEFAULT_COLLECTION_SORT: CollectionSort = "name-asc";

export function isCollectionSort(value: unknown): value is CollectionSort {
  return COLLECTION_SORT_OPTIONS.some((option) => option.value === value);
}

type SortableGame = Pick<Game, "id" | "name" | "weight" | "bgg_rating">;

type PlayedSession = {
  status: SessionStatus;
  session_games?: { game: { id: string } | null }[] | null;
};

/** Sessions logged per game, matching the Sessions page "Most Played" count (cancelled excluded). */
export function countPlaysByGame(
  sessions: PlayedSession[]
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const session of sessions) {
    if (session.status === "cancelled") continue;
    for (const sg of session.session_games ?? []) {
      if (!sg.game) continue;
      counts.set(sg.game.id, (counts.get(sg.game.id) ?? 0) + 1);
    }
  }
  return counts;
}

const collator = new Intl.Collator(undefined, {
  sensitivity: "base",
  numeric: true,
});

function byName(a: SortableGame, b: SortableGame) {
  return collator.compare(a.name, b.name);
}

/** BGG reports 0 for unrated games; treat that like a missing value. */
function known(value: number | null | undefined): number | null {
  const n = value == null ? NaN : Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function highestFirst(a: number | null, b: number | null) {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return b - a;
}

export function sortCollectionGames<T extends SortableGame>(
  games: T[],
  sort: CollectionSort,
  playCounts: Map<string, number> = new Map()
): T[] {
  const compare = (a: T, b: T): number => {
    switch (sort) {
      case "name-asc":
        return byName(a, b);
      case "name-desc":
        return byName(b, a);
      case "most-played":
        return (
          (playCounts.get(b.id) ?? 0) - (playCounts.get(a.id) ?? 0) ||
          byName(a, b)
        );
      case "weight":
        return highestFirst(known(a.weight), known(b.weight)) || byName(a, b);
      case "score":
        return (
          highestFirst(known(a.bgg_rating), known(b.bgg_rating)) ||
          byName(a, b)
        );
    }
  };
  return [...games].sort(compare);
}
