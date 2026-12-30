"use client";

import { useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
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
  "w-full rounded-md border border-outline-variant/40 bg-surface px-2 py-1.5 text-xs text-on-surface outline-none transition-colors focus:border-surface-tint focus:ring-1 focus:ring-surface-tint/20 md:rounded-lg md:px-3 md:py-2 md:text-sm";

const labelClass =
  "mb-0.5 block text-[10px] font-semibold uppercase tracking-wide text-on-surface-variant md:mb-1 md:text-xs";

function activeCount(filters: StatsFilters) {
  return (
    Number(Boolean(filters.dateFrom)) +
    Number(Boolean(filters.dateTo)) +
    Number(Boolean(filters.gameId)) +
    Number(Boolean(filters.opponentKey)) +
    Number(!filters.completedOnly)
  );
}

export function StatisticsFilters({ filters, options, onChange }: Props) {
  const [open, setOpen] = useState(false);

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

  const count = activeCount(filters);
  const gameName =
    options.games.find((game) => game.id === filters.gameId)?.name ?? null;
  const opponentName =
    options.opponents.find((opponent) => opponent.key === filters.opponentKey)
      ?.label ?? null;

  const chips = [
    filters.dateFrom ? `From ${filters.dateFrom}` : null,
    filters.dateTo ? `To ${filters.dateTo}` : null,
    gameName,
    opponentName,
    !filters.completedOnly ? "All statuses" : null,
  ].filter(Boolean) as string[];

  return (
    <section className="rounded-lg border border-outline-variant/20 bg-surface-container-low md:rounded-xl">
      <div className="flex items-center gap-2 px-2.5 py-1.5 md:px-3 md:py-2">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="statistics-filters"
          className="inline-flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs font-bold text-primary md:text-sm"
        >
          <SlidersHorizontal className="size-3.5 shrink-0 md:size-4" aria-hidden />
          Filters
          {count > 0 ? (
            <span className="rounded-full bg-primary-container px-1.5 py-0.5 text-[10px] font-bold text-on-primary-container">
              {count}
            </span>
          ) : null}
          <ChevronDown
            className={`ml-auto size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
            aria-hidden
          />
        </button>
        {count > 0 ? (
          <button
            type="button"
            onClick={clear}
            className="shrink-0 text-xs font-semibold text-surface-tint hover:underline"
          >
            Reset
          </button>
        ) : null}
      </div>

      {!open && chips.length > 0 ? (
        <div className="flex gap-1.5 overflow-x-auto px-2.5 pb-2 md:px-3">
          {chips.map((chip) => (
            <span
              key={chip}
              className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-on-surface-variant"
            >
              {chip}
            </span>
          ))}
        </div>
      ) : null}

      {open ? (
        <div
          id="statistics-filters"
          className="grid grid-cols-2 gap-2 border-t border-outline-variant/15 px-2.5 py-2 md:grid-cols-5 md:gap-3 md:px-3 md:py-3"
        >
          <label className="block">
            <span className={labelClass}>From</span>
            <input
              type="date"
              value={filters.dateFrom ?? ""}
              onChange={(e) => patch({ dateFrom: e.target.value || null })}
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
              onChange={(e) => patch({ opponentKey: e.target.value || null })}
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
          <label className="col-span-2 flex items-center gap-2 md:col-span-1 md:items-end md:pb-2">
            <input
              type="checkbox"
              checked={filters.completedOnly}
              onChange={(e) => patch({ completedOnly: e.target.checked })}
              className="size-3.5 rounded border-outline-variant accent-primary md:size-4"
            />
            <span className="text-xs font-semibold text-on-surface md:text-sm">
              Completed only
            </span>
          </label>
        </div>
      ) : null}
    </section>
  );
}
