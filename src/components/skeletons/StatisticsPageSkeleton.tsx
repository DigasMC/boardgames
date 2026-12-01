import { Skeleton } from "./Skeleton";

function KpiSkeleton() {
  return (
    <div className="card-shadow relative overflow-hidden rounded-xl border border-outline-variant/20 bg-gradient-to-br from-surface-container-low to-white p-4 md:p-5">
      <Skeleton className="mb-2 h-3 w-20" />
      <Skeleton className="mb-2 h-9 w-16" />
      <Skeleton className="h-3 w-28" />
    </div>
  );
}

function ChartSkeleton() {
  return (
    <div className="card-shadow rounded-xl border border-outline-variant/20 bg-surface p-5 md:p-6">
      <Skeleton className="mb-4 h-6 w-40" />
      <Skeleton className="h-44 w-full rounded-lg" />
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
      <div className="mb-8 flex flex-col gap-2 md:mb-10">
        <Skeleton className="h-10 w-48 md:h-12 md:w-64" />
        <Skeleton className="h-5 w-full max-w-md" />
      </div>

      <div className="mb-8 rounded-xl border border-outline-variant/20 bg-surface-container-low p-4 md:p-5">
        <Skeleton className="mb-4 h-5 w-20" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      </div>

      <section className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <KpiSkeleton key={i} />
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
    </div>
  );
}
