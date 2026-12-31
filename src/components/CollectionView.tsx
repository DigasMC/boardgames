"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowUpDown,
  ChevronDown,
  Dices,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { CollectionGame } from "@/types/database";
import { GameCard } from "@/components/GameCard";
import {
  CollectionFilters,
  type CollectionFiltersState,
} from "@/components/CollectionFilters";
import { CollectionSharePanel } from "@/components/CollectionSharePanel";
import { RandomGamePickerModal } from "@/components/RandomGamePickerModal";
import { CollectionPageSkeleton } from "@/components/skeletons";
import { matchesCollectionFilters } from "@/lib/collection/filters";
import {
  COLLECTION_SORT_OPTIONS,
  DEFAULT_COLLECTION_SORT,
  countPlaysByGame,
  isCollectionSort,
  sortCollectionGames,
  type CollectionSort,
} from "@/lib/collection/sort";
import { subscribeSnapshots } from "@/lib/offline/snapshot";
import { peekCollection, peekSessions } from "@/lib/offline/memory";

const SORT_STORAGE_KEY = "tablist:collection-sort";

function readStoredSort(): CollectionSort {
  if (typeof window === "undefined") return DEFAULT_COLLECTION_SORT;
  try {
    const stored = window.localStorage.getItem(SORT_STORAGE_KEY);
    return isCollectionSort(stored) ? stored : DEFAULT_COLLECTION_SORT;
  } catch {
    return DEFAULT_COLLECTION_SORT;
  }
}

function matchesFilters(game: CollectionGame, filters: CollectionFiltersState) {
  return matchesCollectionFilters(game, {
    search: filters.search,
    players: filters.players,
    maxPlaytime: filters.maxPlaytime,
    weightMin: filters.weightMin,
    weightMax: filters.weightMax,
    categories: filters.categories,
    wishlist: "include",
  });
}

function isWeightRangeActive(min: number, max: number) {
  return min > 1 || max < 5;
}

export function CollectionView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const autoRandomHandled = useRef(false);
  const cachedItems = peekCollection();
  const [items, setItems] = useState<CollectionGame[]>(cachedItems ?? []);
  const [hydrated, setHydrated] = useState(cachedItems !== null);
  const [filters, setFilters] = useState<CollectionFiltersState>({
    players: null,
    maxPlaytime: 180,
    weightMin: 1,
    weightMax: 5,
    categories: [],
    search: "",
  });
  const [randomGame, setRandomGame] = useState<CollectionGame | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sharedLibrary, setSharedLibrary] = useState(false);
  const [sort, setSort] = useState<CollectionSort>(readStoredSort);
  const [playCounts, setPlayCounts] = useState<Map<string, number>>(() =>
    countPlaysByGame(peekSessions() ?? [])
  );

  const hydrateFromLocal = useCallback(async () => {
    const { loadCollectionOfflineAware, loadSessionsOfflineAware } =
      await import("@/lib/offline/mutations");
    const [next, sessions] = await Promise.all([
      loadCollectionOfflineAware(),
      loadSessionsOfflineAware(),
    ]);
    setItems(next);
    setPlayCounts(countPlaysByGame(sessions));
    setHydrated(true);
  }, []);

  const handleMembersChange = useCallback((count: number) => {
    setSharedLibrary(count > 1);
  }, []);

  useEffect(() => {
    void hydrateFromLocal();
    return subscribeSnapshots(() => {
      void hydrateFromLocal();
    });
  }, [hydrateFromLocal]);

  useEffect(() => {
    if (autoRandomHandled.current) return;
    if (searchParams.get("random") !== "1") return;
    if (!hydrated) return;

    autoRandomHandled.current = true;
    router.replace("/collection");

    const pool = items.filter((g) => matchesFilters(g, filters));
    if (pool.length === 0) return;

    setRandomGame(pool[Math.floor(Math.random() * pool.length)]);
    setPickerOpen(true);
  }, [searchParams, hydrated, items, filters, router]);

  useEffect(() => {
    if (!filtersOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setFiltersOpen(false);
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [filtersOpen]);

  const filtered = useMemo(
    () =>
      sortCollectionGames(
        items.filter((g) => matchesFilters(g, filters)),
        sort,
        playCounts
      ),
    [items, filters, sort, playCounts]
  );

  function changeSort(value: string) {
    if (!isCollectionSort(value)) return;
    setSort(value);
    try {
      window.localStorage.setItem(SORT_STORAGE_KEY, value);
    } catch {
      // Storage unavailable; the choice lasts for this visit.
    }
  }

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const game of items) {
      for (const cat of game.categories ?? []) {
        if (cat) set.add(cat);
      }
    }
    return Array.from(set);
  }, [items]);

  const activeFilterCount =
    (filters.players != null ? 1 : 0) +
    (filters.maxPlaytime < 180 ? 1 : 0) +
    (isWeightRangeActive(filters.weightMin, filters.weightMax) ? 1 : 0) +
    filters.categories.length;

  function pickRandom() {
    if (filtered.length === 0) return;
    setRandomGame(filtered[Math.floor(Math.random() * filtered.length)]);
    setPickerOpen(true);
  }

  function rerollRandom() {
    if (filtered.length === 0) return;
    const pool =
      filtered.length > 1 && randomGame
        ? filtered.filter((g) => g.id !== randomGame.id)
        : filtered;
    setRandomGame(pool[Math.floor(Math.random() * pool.length)]);
  }

  function closePicker() {
    setPickerOpen(false);
    setRandomGame(null);
  }

  function clearFilters() {
    setFilters((prev) => ({
      ...prev,
      players: null,
      maxPlaytime: 180,
      weightMin: 1,
      weightMax: 5,
      categories: [],
    }));
  }

  function clearAllFilters() {
    setFilters({
      players: null,
      maxPlaytime: 180,
      weightMin: 1,
      weightMax: 5,
      categories: [],
      search: "",
    });
  }

  if (!hydrated) {
    return <CollectionPageSkeleton />;
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="mb-1 font-[family-name:var(--font-headline)] text-2xl font-semibold text-primary md:text-[32px] md:leading-10">
            {sharedLibrary ? "Our Collection" : "My Collection"}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-on-surface-variant">
              {filtered.length} of {items.length} games ready for the table.
            </p>
            <CollectionSharePanel
              onMembersChange={handleMembersChange}
              onAccepted={async () => {
                await hydrateFromLocal();
              }}
            />
          </div>
        </div>
        <Link
          href="/games/add"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-bold tracking-wide text-on-primary shadow-sm transition-colors hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Plus className="size-5 shrink-0" aria-hidden />
          Add game
        </Link>
      </div>

      <div className="sticky top-16 z-40 -mx-4 mb-6 border-b border-outline-variant/10 bg-surface/70 px-4 py-3 backdrop-blur-sm md:top-0 md:-mx-12 md:px-12">
        <div className="flex w-full flex-wrap items-center gap-3">
          <div className="relative min-w-[10rem] flex-1 md:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-outline" />
            <input
              className="w-full rounded-md bg-surface-container py-2 pl-9 pr-3 text-on-surface outline-none ring-primary placeholder:text-outline focus:ring-1"
              placeholder="Search collection..."
              type="text"
              value={filters.search}
              onChange={(e) =>
                setFilters({ ...filters, search: e.target.value })
              }
            />
          </div>
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className="flex items-center gap-2 rounded-md border border-secondary/20 bg-surface px-3 py-2 text-sm font-bold tracking-wide text-primary shadow-sm transition-colors hover:bg-surface-container-high md:px-4"
            aria-label="Filters"
            aria-haspopup="dialog"
            aria-expanded={filtersOpen}
          >
            <SlidersHorizontal className="size-5" />
            <span className="hidden md:inline">Filters</span>
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-primary-container px-2 py-0.5 text-xs text-on-primary-container">
                {activeFilterCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={pickRandom}
            className="flex items-center gap-2 rounded-md bg-accent px-3 py-2 text-sm font-bold tracking-wide text-white shadow-sm transition-opacity hover:opacity-90 md:px-4"
            aria-label="Random Game"
          >
            <Dices className="size-6" />
            <span className="hidden md:inline">Random Game</span>
          </button>
          <div className="relative order-last w-full sm:w-auto md:order-none md:ml-auto">
            <ArrowUpDown
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary"
              aria-hidden
            />
            <select
              aria-label="Sort collection"
              value={sort}
              onChange={(e) => changeSort(e.target.value)}
              className="w-full cursor-pointer appearance-none rounded-md border border-secondary/20 bg-surface py-2 pl-9 pr-9 md:py-2.5 text-sm font-bold tracking-wide text-primary shadow-sm outline-none ring-primary transition-colors hover:bg-surface-container-high focus:ring-1"
            >
              {COLLECTION_SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-primary"
              aria-hidden
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {items.length === 0 ? (
          <div className="col-span-full rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-10 text-center text-on-surface-variant">
            Your collection is empty.{" "}
            <button
              type="button"
              className="font-semibold text-primary underline"
              onClick={() => router.push("/games/add")}
            >
              Add a game
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="col-span-full rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-10 text-center text-on-surface-variant">
            No games match these filters.{" "}
            <button
              type="button"
              className="font-semibold text-primary underline"
              onClick={clearAllFilters}
            >
              Clear filters
            </button>
          </div>
        ) : (
          filtered.map((game) => (
            <GameCard
              key={game.collection_item_id || game.id}
              game={game}
              playCount={
                sort === "most-played" ? (playCounts.get(game.id) ?? 0) : undefined
              }
              playHref={`/sessions/new?gameId=${encodeURIComponent(game.id)}&title=${encodeURIComponent(game.name)}`}
            />
          ))
        )}
      </div>

      {filtersOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-primary/40"
            onClick={() => setFiltersOpen(false)}
            aria-hidden
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="collection-filters-title"
            className="card-shadow relative z-[70] flex max-h-[min(90vh,40rem)] w-full max-w-md flex-col rounded-xl border border-secondary/10 bg-surface"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-outline-variant/20 px-6 py-4">
              <h3
                id="collection-filters-title"
                className="text-sm font-semibold tracking-wide text-primary"
              >
                Filters
              </h3>
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                aria-label="Close filters"
                className="rounded-lg p-1 text-on-surface-variant transition-colors hover:bg-surface-container-high"
              >
                <X className="size-6" />
              </button>
            </div>
            <div className="overflow-y-auto px-6 py-5">
              <CollectionFilters
                value={filters}
                onChange={setFilters}
                availableCategories={availableCategories}
                embedded
              />
            </div>
            <div className="flex shrink-0 items-center justify-end gap-3 border-t border-outline-variant/20 px-6 py-4">
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-md px-4 py-2 text-sm font-bold text-on-surface-variant transition-colors hover:bg-surface-container-high"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                className="rounded-md bg-primary px-4 py-2 text-sm font-bold text-on-primary"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {randomGame && (
        <RandomGamePickerModal
          open={pickerOpen}
          games={filtered}
          chosen={randomGame}
          onClose={closePicker}
          onReroll={rerollRandom}
        />
      )}
    </div>
  );
}
