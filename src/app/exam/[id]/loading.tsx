export default function ExamLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-5 animate-pulse sm:py-8">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-4 w-32 rounded bg-slate-200" />
          <div className="h-7 w-48 rounded-lg bg-slate-200" />
        </div>
        <div className="h-10 w-36 rounded-xl bg-slate-200" />
      </div>
      <div className="card space-y-4 p-5">
        <div className="h-5 w-24 rounded-full bg-slate-200" />
        <div className="h-6 w-full rounded bg-slate-200" />
        <div className="h-6 w-3/4 rounded bg-slate-200" />
        <div className="space-y-2.5 pt-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-12 w-full rounded-xl bg-slate-100" />
          ))}
        </div>
      </div>
      <div className="flex justify-between gap-2">
        <div className="h-11 w-28 rounded-xl bg-slate-200" />
        <div className="h-11 w-28 rounded-xl bg-slate-200" />
      </div>
    </div>
  );
}
