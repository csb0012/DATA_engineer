export default function WrongLoading() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-5 animate-pulse sm:py-8">
      <div className="h-8 w-40 rounded-lg bg-slate-200" />
      <div className="card h-20 bg-slate-100" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="card h-36 bg-slate-100" />
      ))}
    </div>
  );
}
