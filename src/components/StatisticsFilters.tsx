"use client";

import type { StatsFilters } from "@/lib/stats/compute";

type FilterOptions = {
  games: { id: string; name: string }[];
  opponents: { key: string; label: string }[];
};

type Props = {
  filters: StatsFilters;
  options: FilterOptions;
  onChange: (next: StatsFilters) => void;
};

const fieldClass =
  "w-full rounded-lg border border-outline-variant/40 bg-surface px-3 py-2 text-sm text-on-surface shadow-sm outline-none transition-colors focus:border-surface-tint focus:ring-2 focus:ring-surface-tint/20";

const labelClass =
  "mb-1 block text-xs font-semibold uppercase tracking-wide text-on-surface-variant";

export function StatisticsFilters({ filters, options, onChange }: Props) {
  function patch(partial: Partial<StatsFilters>) {
    onChange({ ...filters, ...partial });
  }

  function clear() {
    onChange({
      dateFrom: null,
      dateTo: null,
      gameId: null,
      opponentKey: null,
      completedOnly: true,
    });
  }

  const hasCustom =
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo) ||
    Boolean(filters.gameId) ||
    Boolean(filters.opponentKey) ||
    !filters.completedOnly;

  return (
    <section className="rounded-xl border border-outline-variant/20 bg-surface-container-low p-4 md:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-[family-name:var(--font-headline)] text-base font-semibold text-primary">
          Filters
        </h3>
        {hasCustom ? (
          <button
            type="button"
            onClick={clear}
            className="text-sm font-semibold text-surface-tint hover:underline"
          >
            Reset
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="block">
          <span className={labelClass}>From</span>
          <input
            type="date"
            value={filters.dateFrom ?? ""}
            onChange={(e) =>
              patch({ dateFrom: e.target.value || null })
            }
            className={fieldClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>To</span>
          <input
            type="date"
            value={filters.dateTo ?? ""}
            onChange={(e) => patch({ dateTo: e.target.value || null })}
            className={fieldClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Game</span>
          <select
            value={filters.gameId ?? ""}
            onChange={(e) => patch({ gameId: e.target.value || null })}
            className={fieldClass}
          >
            <option value="">All games</option>
            {options.games.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelClass}>Opponent</span>
          <select
            value={filters.opponentKey ?? ""}
            onChange={(e) =>
              patch({ opponentKey: e.target.value || null })
            }
            className={fieldClass}
          >
            <option value="">Anyone</option>
            {options.opponents.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-end gap-2 pb-2 sm:col-span-2 lg:col-span-1">
          <input
            type="checkbox"
            checked={filters.completedOnly}
            onChange={(e) => patch({ completedOnly: e.target.checked })}
            className="size-4 rounded border-outline-variant accent-primary"
          />
          <span className="text-sm font-semibold text-on-surface">
            Completed only
          </span>
        </label>
      </div>
    </section>
  );
}
