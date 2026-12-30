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
  shortLabel,
  value,
  hint,
  Icon,
}: {
  label: string;
  shortLabel?: string;
  value: string | number;
  hint?: string;
  Icon: LucideIcon;
}) {
  return (
    <div className="card-shadow group relative overflow-hidden rounded-lg border border-outline-variant/20 bg-gradient-to-br from-surface-container-low to-white p-2 md:rounded-xl md:p-4">
      <div className="pointer-events-none absolute -right-3 -top-3 hidden opacity-5 transition-opacity group-hover:opacity-10 md:block">
        <Icon className="size-16" strokeWidth={1.25} aria-hidden />
      </div>
      <p className="relative truncate text-[9px] font-semibold uppercase tracking-wide text-on-surface-variant md:text-xs md:tracking-wider">
        <span className="md:hidden">{shortLabel ?? label}</span>
        <span className="hidden md:inline">{label}</span>
      </p>
      <p className="relative mt-0.5 truncate font-[family-name:var(--font-headline)] text-xl font-bold text-primary md:mt-1 md:text-3xl">
        {value}
      </p>
      {hint ? (
        <p className="relative mt-0.5 hidden text-xs font-medium text-surface-tint md:mt-1 md:block">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function StatKpiGrid({ stats }: { stats: ComputedStats }) {
  return (
    <section className="grid grid-cols-4 gap-1.5 md:grid-cols-4 md:gap-3">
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
        shortLabel="Streak"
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
        shortLabel="Games"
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
