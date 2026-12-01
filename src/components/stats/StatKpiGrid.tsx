import type { LucideIcon } from "lucide-react";
import {
  Flame,
  Gamepad2,
  Library,
  Percent,
  Timer,
  Trophy,
  Users,
  XCircle,
} from "lucide-react";
import {
  formatPlaytime,
  formatWinRate,
  type ComputedStats,
} from "@/lib/stats/compute";

function Kpi({
  label,
  value,
  hint,
  Icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  Icon: LucideIcon;
}) {
  return (
    <div className="card-shadow group relative overflow-hidden rounded-xl border border-outline-variant/20 bg-gradient-to-br from-surface-container-low to-white p-4 md:p-5">
      <div className="pointer-events-none absolute -right-3 -top-3 opacity-5 transition-opacity group-hover:opacity-10">
        <Icon className="size-20" strokeWidth={1.25} aria-hidden />
      </div>
      <p className="relative text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
        {label}
      </p>
      <p className="relative mt-1 truncate font-[family-name:var(--font-headline)] text-3xl font-bold text-primary md:text-4xl">
        {value}
      </p>
      {hint ? (
        <p className="relative mt-2 text-xs font-medium text-surface-tint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function StatKpiGrid({ stats }: { stats: ComputedStats }) {
  return (
    <section className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
      <Kpi
        label="Wins"
        value={stats.wins}
        hint={
          stats.scoredSessions > 0
            ? `${stats.scoredSessions} scored sessions`
            : "No scored sessions yet"
        }
        Icon={Trophy}
      />
      <Kpi label="Losses" value={stats.losses} Icon={XCircle} />
      <Kpi
        label="Win rate"
        value={formatWinRate(stats.winRate)}
        hint={
          stats.bestWinStreak > 0
            ? `Best streak ${stats.bestWinStreak}`
            : undefined
        }
        Icon={Percent}
      />
      <Kpi
        label="Current streak"
        value={stats.currentWinStreak}
        hint="Consecutive wins"
        Icon={Flame}
      />
      <Kpi
        label="Sessions"
        value={stats.sessionsInScope}
        Icon={Gamepad2}
      />
      <Kpi
        label="Unique games"
        value={stats.uniqueGames}
        Icon={Library}
      />
      <Kpi
        label="Opponents"
        value={stats.uniqueOpponents}
        Icon={Users}
      />
      <Kpi
        label="Playtime"
        value={formatPlaytime(stats.estimatedPlaytimeMinutes)}
        hint="Estimated from game times"
        Icon={Timer}
      />
    </section>
  );
}
