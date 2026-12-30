"use client";

import type { ReactNode } from "react";
import type { MonthBucket, NamedCount } from "@/lib/stats/compute";

const PRIMARY = "#012d1d";
const TINT = "#3f6653";
const ACCENT = "#ff8529";
const MUTED = "#c1c8c2";
const SURFACE = "#eae8e3";

function ChartCard({
  title,
  children,
  empty,
  emptyMessage = "Not enough data for this chart yet.",
}: {
  title: string;
  children: ReactNode;
  empty?: boolean;
  emptyMessage?: string;
}) {
  return (
    <section className="card-shadow rounded-lg border border-outline-variant/20 bg-surface p-3 md:rounded-xl md:p-5">
      <h3 className="mb-2 font-[family-name:var(--font-headline)] text-sm font-semibold text-primary md:mb-4 md:text-lg">
        {title}
      </h3>
      {empty ? (
        <p className="py-4 text-center text-xs text-on-surface-variant md:py-8 md:text-sm">
          {emptyMessage}
        </p>
      ) : (
        children
      )}
    </section>
  );
}

export function MonthlyPlaysChart({ months }: { months: MonthBucket[] }) {
  const max = Math.max(1, ...months.map((m) => m.plays));
  const width = 560;
  const height = 200;
  const padX = 28;
  const padY = 24;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;
  const barGap = 8;
  const barW =
    months.length > 0
      ? Math.max(12, (chartW - barGap * (months.length - 1)) / months.length)
      : 0;

  return (
    <ChartCard title="Plays by month" empty={months.length === 0}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label="Bar chart of plays by month"
      >
        {[0.25, 0.5, 0.75, 1].map((t) => {
          const y = padY + chartH * (1 - t);
          return (
            <line
              key={t}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke={SURFACE}
              strokeWidth={1}
            />
          );
        })}
        {months.map((m, i) => {
          const h = (m.plays / max) * chartH;
          const x = padX + i * (barW + barGap);
          const y = padY + chartH - h;
          return (
            <g key={m.key}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(h, 2)}
                rx={6}
                fill={TINT}
              >
                <title>{`${m.label}: ${m.plays} plays`}</title>
              </rect>
              <text
                x={x + barW / 2}
                y={height - 6}
                textAnchor="middle"
                className="fill-on-surface-variant"
                fontSize={10}
                fontWeight={600}
              >
                {m.label.split(" ")[0]}
              </text>
              {m.plays > 0 ? (
                <text
                  x={x + barW / 2}
                  y={y - 6}
                  textAnchor="middle"
                  fill={PRIMARY}
                  fontSize={11}
                  fontWeight={700}
                >
                  {m.plays}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </ChartCard>
  );
}

export function WinLossDonut({
  wins,
  losses,
}: {
  wins: number;
  losses: number;
}) {
  const total = wins + losses;
  const size = 132;
  const stroke = 16;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const winLen = total > 0 ? (wins / total) * c : 0;
  const lossLen = total > 0 ? (losses / total) * c : 0;

  return (
    <ChartCard title="Win / loss" empty={total === 0}>
      <div className="flex items-center justify-center gap-4 sm:gap-8">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`${wins} wins, ${losses} losses`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={MUTED}
            strokeWidth={stroke}
            opacity={0.35}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={TINT}
            strokeWidth={stroke}
            strokeDasharray={`${winLen} ${c - winLen}`}
            strokeDashoffset={c * 0.25}
            strokeLinecap="round"
            className="transition-all duration-500"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={ACCENT}
            strokeWidth={stroke}
            strokeDasharray={`${lossLen} ${c - lossLen}`}
            strokeDashoffset={c * 0.25 - winLen}
            strokeLinecap="round"
            className="transition-all duration-500"
          />
          <text
            x={size / 2}
            y={size / 2 - 4}
            textAnchor="middle"
            fill={PRIMARY}
            fontSize={24}
            fontWeight={700}
          >
            {total > 0 ? `${Math.round((wins / total) * 100)}%` : "—"}
          </text>
          <text
            x={size / 2}
            y={size / 2 + 18}
            textAnchor="middle"
            fill={TINT}
            fontSize={11}
            fontWeight={600}
          >
            win rate
          </text>
        </svg>
        <ul className="space-y-2 text-sm">
          <li className="flex items-center gap-2 font-semibold text-on-surface">
            <span
              className="inline-block size-3 rounded-full"
              style={{ background: TINT }}
            />
            Wins · {wins}
          </li>
          <li className="flex items-center gap-2 font-semibold text-on-surface">
            <span
              className="inline-block size-3 rounded-full"
              style={{ background: ACCENT }}
            />
            Losses · {losses}
          </li>
        </ul>
      </div>
    </ChartCard>
  );
}

export function HorizontalRankChart({
  title,
  items,
  emptyLabel,
}: {
  title: string;
  items: NamedCount[];
  emptyLabel: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.count));

  return (
    <ChartCard
      title={title}
      empty={items.length === 0}
      emptyMessage={emptyLabel}
    >
      <ul className="space-y-2 md:space-y-3">
        {items.map((item, index) => {
          const pct = (item.count / max) * 100;
          return (
            <li key={item.key}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate font-semibold text-on-surface">
                  <span className="mr-2 text-on-surface-variant">
                    {index + 1}.
                  </span>
                  {item.label}
                </span>
                <span className="shrink-0 font-bold text-primary">
                  {item.count}
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-surface-container-high">
                <div
                  className="h-full rounded-full bg-surface-tint transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </ChartCard>
  );
}
