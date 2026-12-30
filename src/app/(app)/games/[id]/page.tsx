"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  GameDetails,
  type GameSessionHistoryItem,
} from "@/components/GameDetails";
import { GameDetailsSkeleton } from "@/components/skeletons";
import type { CollectionGame } from "@/types/database";
import { subscribeSnapshots, upsertCollectionGame } from "@/lib/offline/snapshot";
import { peekCollection } from "@/lib/offline/memory";

function cachedGame(id: string): CollectionGame | null {
  return peekCollection()?.find((game) => game.id === id) ?? null;
}

export default function GameDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const initial = cachedGame(id);
  const [game, setGame] = useState<CollectionGame | null>(initial);
  const [sessions, setSessions] = useState<GameSessionHistoryItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!initial);

  const hydrate = useCallback(async () => {
    setError(null);
    try {
      const { loadGameOfflineAware } = await import("@/lib/offline/mutations");
      const data = await loadGameOfflineAware(id);
      setGame(data.game);
      setSessions(data.sessions);
      if (!data.game.description) {
        const res = await fetch(`/api/games?gameId=${encodeURIComponent(id)}`);
        const payload = (await res.json()) as { game?: CollectionGame };
        if (res.ok && payload.game) {
          const merged = {
            ...data.game,
            ...payload.game,
            collection_item_id: data.game.collection_item_id,
            notes: data.game.notes,
            is_wishlist: data.game.is_wishlist,
          };
          setGame(merged);
          await upsertCollectionGame(merged);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load game");
      setGame(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!cachedGame(id)) setLoading(true);
    void hydrate();
    return subscribeSnapshots(() => {
      void hydrate();
    });
  }, [hydrate, id]);

  if (loading) {
    return <GameDetailsSkeleton />;
  }

  if (error || !game) {
    return (
      <p className="text-sm text-error">
        {error ?? "Game not found in your collection."}
      </p>
    );
  }

  return <GameDetails game={game} sessions={sessions} />;
}
