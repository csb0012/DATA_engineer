export default function ImportLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-5 sm:py-8">
      <div className="animate-pulse space-y-2">
        <div className="h-8 w-56 rounded-lg bg-slate-200" />
        <div className="h-4 w-80 max-w-full rounded bg-slate-100" />
      </div>
      <div className="grid animate-pulse gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="card space-y-3 p-5">
          <div className="h-5 w-32 rounded bg-slate-200" />
          <div className="h-10 w-44 rounded-xl bg-slate-100" />
          <div className="h-56 w-full rounded-xl bg-slate-100" />
          <div className="h-11 w-44 rounded-xl bg-slate-200" />
        </div>
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div key={i} className="card h-36 animate-pulse bg-slate-100 p-5" />
          ))}
        </div>
      </div>
    </div>
  );
}
