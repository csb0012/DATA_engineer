export default function SetupNotice() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10">
      <div className="card p-6 sm:p-8">
        <div className="text-3xl">🔧</div>
        <h1 className="mt-3 text-xl font-bold text-slate-900 sm:text-2xl">
          Supabase 환경변수가 아직 설정되지 않았습니다
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          앱을 사용하려면 Supabase 프로젝트를 만들고 환경변수 2개를 설정해야
          합니다. 모든 과정은 무료이며 5분이면 끝납니다.
        </p>

        <ol className="mt-5 space-y-3 text-sm leading-relaxed text-slate-700">
          <li className="rounded-xl bg-slate-50 p-3">
            <span className="font-semibold">1.</span>{" "}
            <a
              href="https://supabase.com"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-indigo-600 underline"
            >
              supabase.com
            </a>{" "}
            에서 무료 프로젝트를 만들고, SQL Editor에서{" "}
            <code className="rounded bg-slate-200 px-1 font-mono text-xs">
              supabase/schema.sql
            </code>{" "}
            →{" "}
            <code className="rounded bg-slate-200 px-1 font-mono text-xs">
              supabase/seed.sql
            </code>{" "}
            순서로 실행하세요.
          </li>
          <li className="rounded-xl bg-slate-50 p-3">
            <span className="font-semibold">2.</span> Supabase 대시보드 ·
            Project Settings · API에서 <b>Project URL</b>과 <b>anon key</b>를
            복사하세요.
          </li>
          <li className="rounded-xl bg-slate-50 p-3">
            <span className="font-semibold">3.</span> 프로젝트 루트에{" "}
            <code className="rounded bg-slate-200 px-1 font-mono text-xs">
              .env.local
            </code>{" "}
            파일을 만들고 아래처럼 입력하세요. (Vercel 배포 시에는 Vercel
            Environment Variables에 입력)
            <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-3 font-mono text-xs text-slate-100">
{`NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
# 선택: 없어도 프롬프트 복사 모드로 정상 동작
GEMINI_API_KEY=`}
            </pre>
          </li>
          <li className="rounded-xl bg-slate-50 p-3">
            <span className="font-semibold">4.</span> 서버를 다시 시작하면 (
            <code className="rounded bg-slate-200 px-1 font-mono text-xs">
              npm run dev
            </code>{" "}
            또는 Vercel 재배포) 바로 사용할 수 있습니다. 자세한 내용은{" "}
            <code className="rounded bg-slate-200 px-1 font-mono text-xs">
              README.md
            </code>
            를 참고하세요.
          </li>
        </ol>
      </div>
    </div>
  );
}
