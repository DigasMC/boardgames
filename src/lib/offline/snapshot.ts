import type { CollectionGame } from "@/types/database";
import type { SessionHistoryRow } from "@/components/SessionHistoryCard";
import {
  getOfflineDb,
  type CachedMe,
  type CachedProfile,
  type OfflineMeta,
} from "./db";
import {
  rememberCollection,
  rememberMe,
  rememberSessions,
} from "./memory";

const snapshotListeners = new Set<() => void>();

export function subscribeSnapshots(listener: () => void) {
  snapshotListeners.add(listener);
  return () => {
    snapshotListeners.delete(listener);
  };
}

export function notifySnapshots() {
  for (const listener of snapshotListeners) listener();
}

export async function getMeta(): Promise<OfflineMeta> {
  const db = await getOfflineDb();
  return (
    (await db.get("meta", "meta")) ?? {
      key: "meta",
      userId: null,
      lastSync: null,
      lastWarm: null,
      warmRevision: null,
      collectionId: null,
    }
  );
}

export async function setMeta(partial: Partial<Omit<OfflineMeta, "key">>) {
  const db = await getOfflineDb();
  const current = await getMeta();
  await db.put("meta", { ...current, ...partial, key: "meta" });
}

export async function saveMeSnapshot(me: Omit<CachedMe, "key">) {
  const db = await getOfflineDb();
  const row: CachedMe = { ...me, key: "me" };
  await db.put("profile", row);
  rememberMe(row);
  await setMeta({
    userId: me.userId,
    collectionId: me.collectionId,
  });
  notifySnapshots();
}

export async function readMeSnapshot(): Promise<CachedMe | null> {
  const db = await getOfflineDb();
  const row = (await db.get("profile", "me")) ?? null;
  rememberMe(row);
  return row;
}

export async function patchMeProfile(partial: Partial<CachedProfile>) {
  const current = await readMeSnapshot();
  if (!current?.profile) return null;
  const next: CachedMe = {
    ...current,
    profile: { ...current.profile, ...partial },
    updatedAt: new Date().toISOString(),
  };
  const db = await getOfflineDb();
  await db.put("profile", next);
  rememberMe(next);
  notifySnapshots();
  return next;
}

function keepLocalGameDetails(
  incoming: CollectionGame,
  previous: CollectionGame | undefined
): CollectionGame {
  if (!previous) return incoming;
  return {
    ...incoming,
    description: incoming.description ?? previous.description,
    bgg_files: incoming.bgg_files ?? previous.bgg_files,
    bgg_files_fetched_at:
      incoming.bgg_files_fetched_at ?? previous.bgg_files_fetched_at,
  };
}

export async function saveCollectionSnapshot(
  games: CollectionGame[],
  collectionId?: string | null
) {
  const db = await getOfflineDb();
  const previous = await db.getAll("collection");
  const previousById = new Map(
    previous.map((game) => [game.collection_item_id, game])
  );
  const merged = games.map((game) =>
    keepLocalGameDetails(game, previousById.get(game.collection_item_id))
  );
  const tx = db.transaction("collection", "readwrite");
  await tx.store.clear();
  await Promise.all(merged.map((g) => tx.store.put(g)));
  await tx.done;
  rememberCollection(merged);
  if (collectionId !== undefined) {
    await setMeta({ collectionId: collectionId ?? null });
  }
  notifySnapshots();
}

export async function readCollectionSnapshot(): Promise<CollectionGame[]> {
  const db = await getOfflineDb();
  const games = await db.getAll("collection");
  rememberCollection(games);
  return games;
}

export async function upsertCollectionGame(game: CollectionGame) {
  const db = await getOfflineDb();
  await db.put("collection", game);
  rememberCollection(await db.getAll("collection"));
  notifySnapshots();
}

export async function removeCollectionGame(itemId: string) {
  const db = await getOfflineDb();
  await db.delete("collection", itemId);
  rememberCollection(await db.getAll("collection"));
  notifySnapshots();
}

function sortSessions(rows: SessionHistoryRow[]): SessionHistoryRow[] {
  return [...rows].sort(
    (a, b) =>
      new Date(b.session_date).getTime() - new Date(a.session_date).getTime()
  );
}

/** Merge server sessions with local-only rows (pending sync). Server wins on id conflicts unless local is newer. */
export function mergeSessionSnapshots(
  serverSessions: SessionHistoryRow[],
  localSessions: SessionHistoryRow[]
): SessionHistoryRow[] {
  const byId = new Map<string, SessionHistoryRow>();

  for (const session of serverSessions) {
    byId.set(session.id, session);
  }

  for (const local of localSessions) {
    const server = byId.get(local.id);
    if (!server) {
      byId.set(local.id, local);
      continue;
    }
    const localUpdated = new Date(local.updated_at).getTime();
    const serverUpdated = new Date(server.updated_at).getTime();
    if (localUpdated > serverUpdated) {
      byId.set(local.id, local);
    }
  }

  return sortSessions([...byId.values()]);
}

export async function saveSessionsSnapshot(sessions: SessionHistoryRow[]) {
  const db = await getOfflineDb();
  const existing = await db.getAll("sessions");
  const merged = mergeSessionSnapshots(sessions, existing);
  const tx = db.transaction("sessions", "readwrite");
  await tx.store.clear();
  await Promise.all(merged.map((s) => tx.store.put(s)));
  await tx.done;
  rememberSessions(merged);
  notifySnapshots();
}

export async function readSessionsSnapshot(): Promise<SessionHistoryRow[]> {
  const db = await getOfflineDb();
  const all = await db.getAll("sessions");
  const sorted = sortSessions(all);
  rememberSessions(sorted);
  return sorted;
}

export async function upsertSession(session: SessionHistoryRow) {
  const db = await getOfflineDb();
  await db.put("sessions", session);
  rememberSessions(sortSessions(await db.getAll("sessions")));
  notifySnapshots();
}

export async function removeSession(sessionId: string) {
  const db = await getOfflineDb();
  await db.delete("sessions", sessionId);
  rememberSessions(sortSessions(await db.getAll("sessions")));
  notifySnapshots();
}

export async function readSession(sessionId: string) {
  const db = await getOfflineDb();
  return db.get("sessions", sessionId);
}
