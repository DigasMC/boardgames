import type { CollectionGame } from "@/types/database";
import type { SessionHistoryRow } from "@/components/SessionHistoryCard";
import type { CachedMe } from "./db";

/** In-memory copies so client navigations can paint without waiting on IndexedDB. */
let collection: CollectionGame[] | null = null;
let sessions: SessionHistoryRow[] | null = null;
let me: CachedMe | null | undefined = undefined;

export function peekCollection(): CollectionGame[] | null {
  return collection;
}

export function rememberCollection(games: CollectionGame[]) {
  collection = games;
}

export function peekSessions(): SessionHistoryRow[] | null {
  return sessions;
}

export function rememberSessions(rows: SessionHistoryRow[]) {
  sessions = rows;
}

export function peekMe(): CachedMe | null | undefined {
  return me;
}

export function rememberMe(next: CachedMe | null) {
  me = next;
}

export function clearMemorySnapshots() {
  collection = null;
  sessions = null;
  me = undefined;
}
