export default function Loading() {
  return (
    <div className="rk-page relative pb-28 text-white">
      <div className="relative z-10 mx-auto w-full max-w-[1180px] px-4 md:px-6">
        <div className="mb-5 pt-7">
          <div className="h-3 w-24 animate-pulse rounded bg-white/10" />
        </div>

        <div className="mb-6 md:rounded-2xl md:border md:border-white/[0.08] md:bg-[var(--surface-1)]/70 md:p-6">
          <div className="mb-3 flex items-center gap-2">
            <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#ff5078]" />
            <div className="h-2.5 w-20 animate-pulse rounded bg-[#ff5078]/20" />
          </div>

          <div className="flex gap-5">
            <div className="relative shrink-0">
              <div className="aspect-[2/3] w-[112px] animate-pulse rounded-xl bg-white/5 sm:w-[150px] md:w-[196px]" />
            </div>

            <div className="flex-1 space-y-3 pt-1">
              <div className="h-7 w-2/3 animate-pulse rounded bg-white/10" />
              <div className="h-4 w-1/3 animate-pulse rounded bg-white/5" />
              <div className="mt-2 flex flex-wrap gap-1.5">
                <div className="h-5 w-16 animate-pulse rounded-md bg-[#ff5078]/20" />
                <div className="h-5 w-16 animate-pulse rounded-md bg-[#ff5078]/20" />
                <div className="h-5 w-16 animate-pulse rounded-md bg-[#ff5078]/20" />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr]">
          <div className="space-y-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
            <div className="h-3 w-20 animate-pulse rounded bg-[#ff5078]/20" />
            <div className="h-3 w-full animate-pulse rounded bg-white/5" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-white/5" />
            <div className="h-3 w-4/6 animate-pulse rounded bg-white/5" />
          </div>
          <div className="grid grid-cols-1 gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 sm:grid-cols-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-lg bg-white/5" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
