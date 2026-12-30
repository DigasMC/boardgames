"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Crown } from "lucide-react";
import type { SessionHistoryRow } from "@/components/SessionHistoryCard";
import { CoverImage } from "@/components/CoverImage";
import { StatisticsFilters } from "@/components/StatisticsFilters";
import { StatisticsPageSkeleton } from "@/components/skeletons";
import {
  HorizontalRankChart,
  MonthlyPlaysChart,
  WinLossDonut,
} from "@/components/stats/Charts";
import { StatKpiGrid } from "@/components/stats/StatKpiGrid";
import { subscribeSnapshots } from "@/lib/offline/snapshot";
import { peekMe, peekSessions } from "@/lib/offline/memory";
import {
  computeStats,
  formatWinRate,
  type StatsFilters,
} from "@/lib/stats/compute";

const DEFAULT_FILTERS: StatsFilters = {
  dateFrom: null,
  dateTo: null,
  gameId: null,
  opponentKey: null,
  completedOnly: true,
};

export function StatisticsView() {
  const cachedSessions = peekSessions();
  const cachedMe = peekMe();
  const [rows, setRows] = useState<SessionHistoryRow[]>(cachedSessions ?? []);
  const [currentUserId, setCurrentUserId] = useState<string | null>(
    cachedMe?.userId ?? null
  );
  const [hydrated, setHydrated] = useState(cachedSessions !== null);
  const [filters, setFilters] = useState<StatsFilters>(DEFAULT_FILTERS);

  const hydrateFromLocal = useCallback(async () => {
    const { loadSessionsOfflineAware, loadMeOfflineAware } = await import(
      "@/lib/offline/mutations"
    );
    const [sessions, me] = await Promise.all([
      loadSessionsOfflineAware(),
      loadMeOfflineAware(),
    ]);
    setRows(sessions);
    setCurrentUserId(me?.userId ?? null);
    setHydrated(true);
  }, []);

  useEffect(() => {
    void hydrateFromLocal();
    return subscribeSnapshots(() => {
      void hydrateFromLocal();
    });
  }, [hydrateFromLocal]);

  const stats = useMemo(
    () => computeStats(rows, currentUserId, filters),
    [rows, currentUserId, filters]
  );

  if (!hydrated) {
    return <StatisticsPageSkeleton />;
  }

  const empty = rows.length === 0;

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-3 md:mb-8">
        <h2 className="font-[family-name:var(--font-headline)] text-2xl font-bold text-primary md:mb-2 md:text-5xl">
          Statistics
        </h2>
        <p className="hidden text-lg text-on-surface-variant md:block">
          Wins, tablemates, and the games that keep coming back.
        </p>
      </div>

      {empty ? (
        <div className="rounded-xl border border-dashed border-outline-variant p-10 text-center text-on-surface-variant">
          No sessions yet.{" "}
          <Link
            href="/sessions/new"
            className="font-semibold text-primary underline"
          >
            Log a session
          </Link>{" "}
          to start building your stats.
        </div>
      ) : (
        <div className="flex flex-col gap-3 md:gap-6">
          <StatisticsFilters
            filters={filters}
            options={stats.filterOptions}
            onChange={setFilters}
          />

          {stats.sessionsInScope === 0 ? (
            <div className="rounded-xl border border-dashed border-outline-variant p-8 text-center text-on-surface-variant">
              No sessions match these filters. Try widening the date range or
              clearing a filter.
            </div>
          ) : (
            <>
              <section className="rounded-lg border border-outline-variant/20 bg-surface px-3 py-2.5 md:rounded-xl md:px-5 md:py-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant md:text-xs">
                  Win rate
                </p>
                <div className="mt-0.5 flex items-end justify-between gap-3">
                  <p className="font-[family-name:var(--font-headline)] text-4xl font-bold leading-none text-primary md:text-6xl">
                    {formatWinRate(stats.winRate)}
                  </p>
                  <p className="pb-0.5 text-xs font-semibold text-on-surface-variant md:text-sm">
                    {stats.wins} wins · {stats.losses} losses
                  </p>
                </div>
              </section>

              <div className="grid grid-cols-1 gap-3 md:gap-4 lg:grid-cols-2">
                <WinLossDonut wins={stats.wins} losses={stats.losses} />
                <MonthlyPlaysChart months={stats.playsByMonth} />
                <HorizontalRankChart
                  title="Most played games"
                  items={stats.topGames}
                  emptyLabel="Play a few games to rank your shelf."
                />
                <HorizontalRankChart
                  title="Played with most often"
                  items={stats.topOpponents}
                  emptyLabel="Invite friends to sessions to track tablemates."
                />
              </div>

              <StatKpiGrid stats={stats} />

              <section className="card-shadow rounded-lg border border-outline-variant/20 bg-surface p-3 md:rounded-xl md:p-5">
                <h3 className="mb-2 font-[family-name:var(--font-headline)] text-sm font-semibold text-primary md:mb-4 md:text-lg">
                  Most played by month
                </h3>
                {stats.gamesByMonth.length === 0 ? (
                  <p className="py-6 text-center text-sm text-on-surface-variant">
                    Monthly breakdowns appear after you log plays.
                  </p>
                ) : (
                  <div className="space-y-3 md:space-y-6">
                    {stats.gamesByMonth.map((month) => (
                      <div key={month.monthKey}>
                        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                          <h4 className="text-sm font-bold uppercase tracking-wide text-on-surface-variant">
                            {month.monthLabel}
                          </h4>
                          <p className="text-xs text-on-surface-variant">
                            {
                              stats.playsByMonth.find(
                                (m) => m.key === month.monthKey
                              )?.plays ?? month.games.reduce((n, g) => n + g.count, 0)
                            }{" "}
                            plays
                          </p>
                        </div>
                        <ul className="divide-y divide-outline-variant/20 rounded-lg border border-outline-variant/15">
                          {month.games.map((game, i) => (
                            <li
                              key={game.key}
                              className="flex items-center justify-between gap-3 px-2.5 py-1.5 text-xs md:px-3 md:py-2.5 md:text-sm"
                            >
                              <span className="truncate font-medium text-on-surface">
                                <span className="mr-2 text-on-surface-variant">
                                  {i + 1}.
                                </span>
                                {game.label}
                              </span>
                              <span className="shrink-0 font-bold text-primary">
                                {game.count}×
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section>
                <h3 className="mb-2 font-[family-name:var(--font-headline)] text-sm font-semibold text-primary md:mb-4 md:text-xl">
                  Recent activity
                </h3>
                <ul className="space-y-1.5 md:space-y-2">
                  {stats.recent.map((play) => (
                    <li key={play.sessionId}>
                      <Link
                        href={`/sessions/${play.sessionId}`}
                        className="card-shadow flex items-center gap-2 rounded-lg border border-outline-variant/10 bg-surface p-2 transition-colors hover:bg-surface-container-low md:gap-3 md:rounded-xl md:p-3"
                      >
                        <CoverImage
                          src={play.thumbnailUrl}
                          alt={play.gameName ?? play.title}
                          className="h-10 w-9 shrink-0 rounded-md md:h-14 md:w-12"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-on-surface md:text-base">
                            {play.gameName || play.title}
                          </p>
                          <p className="text-[11px] text-on-surface-variant md:text-xs">
                            {new Date(play.sessionDate).toLocaleDateString(
                              undefined,
                              { dateStyle: "medium" }
                            )}
                          </p>
                        </div>
                        <OutcomeBadge outcome={play.outcome} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function OutcomeBadge({
  outcome,
}: {
  outcome: "win" | "loss" | "unscored" | "n/a";
}) {
  if (outcome === "win") {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg bg-primary-fixed/70 px-2 py-1 text-xs font-bold text-on-primary-fixed-variant">
        <Crown className="size-3.5 fill-amber-400 text-amber-500" aria-hidden />
        Win
      </span>
    );
  }
  if (outcome === "loss") {
    return (
      <span className="rounded-lg bg-secondary-container/60 px-2 py-1 text-xs font-bold text-on-secondary-container">
        Loss
      </span>
    );
  }
  if (outcome === "unscored") {
    return (
      <span className="rounded-lg bg-surface-container-high px-2 py-1 text-xs font-semibold text-on-surface-variant">
        Unscored
      </span>
    );
  }
  return (
    <span className="rounded-lg bg-surface-container-high px-2 py-1 text-xs font-semibold text-on-surface-variant">
      Hosted
    </span>
  );
}
