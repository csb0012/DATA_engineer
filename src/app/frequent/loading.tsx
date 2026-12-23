export default function FrequentLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-5 animate-pulse sm:py-8">
      <div className="h-8 w-56 rounded-lg bg-slate-200" />
      <div className="flex gap-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-10 w-24 rounded-xl bg-slate-200" />
        ))}
      </div>
      <div className="h-12 w-full rounded-xl bg-slate-200" />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="card h-32 bg-slate-100" />
      ))}
    </div>
  );
}
