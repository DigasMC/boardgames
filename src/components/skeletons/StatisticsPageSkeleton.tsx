import { Skeleton } from "./Skeleton";

function KpiSkeleton() {
  return (
    <div className="card-shadow relative overflow-hidden rounded-lg border border-outline-variant/20 bg-gradient-to-br from-surface-container-low to-white p-2.5 md:rounded-xl md:p-4">
      <Skeleton className="mb-1 h-2.5 w-12 md:h-3 md:w-20" />
      <Skeleton className="h-6 w-10 md:h-8 md:w-16" />
    </div>
  );
}

function ChartSkeleton() {
  return (
    <div className="card-shadow rounded-lg border border-outline-variant/20 bg-surface p-3 md:rounded-xl md:p-5">
      <Skeleton className="mb-2 h-4 w-28 md:mb-4 md:h-6 md:w-40" />
      <Skeleton className="h-28 w-full rounded-lg md:h-44" />
    </div>
  );
}

export function StatisticsPageSkeleton() {
  return (
    <div
      className="mx-auto max-w-6xl"
      aria-busy="true"
      aria-label="Loading statistics"
    >
      <div className="mb-3 flex flex-col gap-2 md:mb-8">
        <Skeleton className="h-8 w-40 md:h-12 md:w-64" />
      </div>

      <Skeleton className="mb-3 h-9 w-full rounded-lg" />
      <Skeleton className="mb-3 h-16 w-full rounded-lg" />

      <div className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>

      <section className="grid grid-cols-4 gap-1.5 md:gap-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <KpiSkeleton key={i} />
        ))}
      </section>
    </div>
  );
}
