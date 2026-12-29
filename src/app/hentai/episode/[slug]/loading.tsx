export default function Loading() {
  return (
    <div className="rk-page pb-28 text-white">
      <div className="w-full border-b border-white/[0.06] bg-black">
        <div className="mx-auto w-full max-w-[1040px] md:px-6 md:py-4">
          <div className="relative w-full overflow-hidden bg-[#0a0a0a] md:rounded-2xl md:border md:border-white/[0.08]" style={{ paddingTop: "56.25%" }}>
            <div className="absolute inset-0 flex animate-pulse flex-col items-center justify-center gap-4 bg-white/5">
              <div className="relative h-14 w-14">
                <div className="absolute inset-0 rounded-full border-4 border-white/10" />
                <div className="absolute inset-0 animate-spin rounded-full border-4 border-[#ff5078] border-t-transparent" />
                <div className="absolute inset-3 rounded-full bg-[#ff5078]/20" />
              </div>
              <p className="text-[10px] font-black uppercase tracking-[.18em] text-[#ff5078]/70">
                Memuat episode
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-6 w-full max-w-[1180px] px-4 md:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="h-5 w-3/4 animate-pulse rounded bg-white/10" />
              <div className="h-3 w-40 animate-pulse rounded bg-white/5" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="h-11 animate-pulse rounded-xl bg-white/5" />
              <div className="h-11 animate-pulse rounded-xl bg-[#ff5078]/10" />
              <div className="h-11 animate-pulse rounded-xl bg-white/5" />
            </div>
            <div className="h-36 animate-pulse rounded-xl bg-white/[0.04]" />
          </div>
          <div className="space-y-4">
            <div className="aspect-video animate-pulse rounded-xl bg-white/5" />
            <div className="h-32 animate-pulse rounded-xl bg-white/[0.04]" />
          </div>
        </div>
      </div>
    </div>
  );
}
