import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SetupNotice from "@/components/SetupNotice";
import DashboardExamsClient from "@/components/DashboardExamsClient";
import { percent } from "@/lib/format";
import {
  SUBJECTS_LEGACY,
  standardLabel,
  subjectForQuestion,
  type Exam,
  type Question,
  type Standard,
} from "@/lib/types";

export const dynamic = "force-dynamic";
export const preferredRegion = "icn1";

type StdFilter = "all" | Standard;

function parseStd(value: string | undefined): StdFilter {
  return value === "2027" || value === "legacy" ? value : "all";
}

function compareExamsAsc(a: Exam, b: Exam): number {
  const ay = a.year;
  const by = b.year;
  if (ay !== null && by !== null) {
    return ay - by || (a.round ?? 0) - (b.round ?? 0) || a.id.localeCompare(b.id);
  }
  if (ay !== null) return -1;
  if (by !== null) return 1;
  return a.id.localeCompare(b.id);
}

const FILTER_TABS: Array<{ key: StdFilter; label: string; desc: string }> = [
  { key: "all", label: "전체", desc: "" },
  { key: "2027", label: "2027년 개편", desc: "4과목 80문항" },
  { key: "legacy", label: "기존", desc: "5과목 100문항" },
];

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ std?: string }>;
}) {
  const supabase = await createClient();
  if (!supabase) return <SetupNotice />;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const stdFilter = parseStd(params.std);

  const [examsRes, questionsRes, attemptsRes, bookmarksRes] = await Promise.all([
    supabase.from("exams").select("*").order("created_at", { ascending: true }),
    supabase
      .from("questions")
      .select("id, exam_id, question_no, subject, standard_2027_subject"),
    supabase
      .from("attempts")
      .select("question_id, exam_id, is_correct, answered_at")
      .eq("user_id", user.id),
    // kind='resolved' = 오답 해결 표시 / kind='bookmark' = 다시 볼 문제 체크
    supabase
      .from("bookmarks")
      .select("question_id, kind")
      .eq("user_id", user.id)
      .in("kind", ["resolved", "bookmark"]),
  ]);

  const exams = (examsRes.data ?? []) as Exam[];
  const questions = (questionsRes.data ?? []) as Array<
    Pick<
      Question,
      "id" | "exam_id" | "question_no" | "subject" | "standard_2027_subject"
    >
  >;
  const attempts = (attemptsRes.data ?? []) as Array<{
    question_id: string;
    exam_id: string;
    is_correct: boolean;
    answered_at: string;
  }>;
  const resolvedIds = new Set<string>();
  const bookmarkIds = new Set<string>();
  for (const r of (bookmarksRes.data ?? []) as Array<{
    question_id: string;
    kind: string;
  }>) {
    if (r.kind === "resolved") resolvedIds.add(r.question_id);
    else if (r.kind === "bookmark") bookmarkIds.add(r.question_id);
  }

  const examMap = new Map<string, Exam>();
  for (const e of exams) examMap.set(e.id, e);

  // 연도 오름차순(2022 → 2026), 같은 해는 1회→2회→3회, 테마는 맨 아래(theme-01~05)
  const filteredExams = (
    stdFilter === "all" ? exams : exams.filter((e) => e.standard === stdFilter)
  )
    .slice()
    .sort(compareExamsAsc);
  const filteredExamIds = new Set(filteredExams.map((e) => e.id));
  const filteredQuestions = questions.filter((q) =>
    filteredExamIds.has(q.exam_id)
  );
  const filteredAttempts = attempts.filter((a) =>
    filteredExamIds.has(a.exam_id)
  );

  // ── 전체 통계 ────────────────────────────────────────────
  const totalQuestions = filteredQuestions.length;
  const attemptedSet = new Set(filteredAttempts.map((a) => a.question_id));
  const attemptedCount = attemptedSet.size;
  const correctAttempts = filteredAttempts.filter((a) => a.is_correct).length;
  const accuracy = percent(correctAttempts, filteredAttempts.length);
  const progress = percent(attemptedCount, totalQuestions);

  // 문항별 최신 상태(오답노트 미해결 개수 계산용)
  const aggMap = new Map<
    string,
    { latestAt: string; latestCorrect: boolean; hasWrong: boolean }
  >();
  for (const a of filteredAttempts) {
    const cur = aggMap.get(a.question_id);
    if (!cur) {
      aggMap.set(a.question_id, {
        latestAt: a.answered_at,
        latestCorrect: a.is_correct,
        hasWrong: !a.is_correct,
      });
      continue;
    }
    if (a.answered_at >= cur.latestAt) {
      cur.latestAt = a.answered_at;
      cur.latestCorrect = a.is_correct;
    }
    if (!a.is_correct) cur.hasWrong = true;
  }
  let openWrongCount = 0;
  for (const [qid, agg] of aggMap) {
    if (agg.hasWrong && !(agg.latestCorrect || resolvedIds.has(qid))) {
      openWrongCount += 1;
    }
  }
  // 현재 기준 필터에 속한 문항 중 '다시 볼 문제' 체크 개수
  const bookmarkedCount = filteredQuestions.filter((q) =>
    bookmarkIds.has(q.id)
  ).length;

  // ── 과목별 통계 ──────────────────────────────────────────
  const questionSubject = new Map<string, string>();
  const subjectMap = new Map<
    string,
    {
      subject: string;
      total: number;
      attempted: Set<string>;
      attempts: number;
      correct: number;
    }
  >();
  for (const q of filteredQuestions) {
    const exam = examMap.get(q.exam_id);
    const subject = subjectForQuestion(q, exam?.standard ?? "legacy");
    questionSubject.set(q.id, subject);
    const entry =
      subjectMap.get(subject) ??
      {
        subject,
        total: 0,
        attempted: new Set<string>(),
        attempts: 0,
        correct: 0,
      };
    entry.total += 1;
    subjectMap.set(subject, entry);
  }
  for (const a of filteredAttempts) {
    const subject = questionSubject.get(a.question_id);
    if (!subject) continue;
    const entry = subjectMap.get(subject);
    if (!entry) continue;
    entry.attempted.add(a.question_id);
    entry.attempts += 1;
    if (a.is_correct) entry.correct += 1;
  }
  const subjectList = Array.from(subjectMap.values()).sort((a, b) => {
    const ia = SUBJECTS_LEGACY.indexOf(
      a.subject as (typeof SUBJECTS_LEGACY)[number]
    );
    const ib = SUBJECTS_LEGACY.indexOf(
      b.subject as (typeof SUBJECTS_LEGACY)[number]
    );
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });

  // ── 회차별 카드 통계 (회차별로 미리 묶어 두어 O(회차 × 전체문항) 반복을 피함) ──
  const questionsByExam = new Map<
    string,
    Array<
      Pick<
        Question,
        "id" | "exam_id" | "question_no" | "subject" | "standard_2027_subject"
      >
    >
  >();
  for (const q of questions) {
    const list = questionsByExam.get(q.exam_id);
    if (list) list.push(q);
    else questionsByExam.set(q.exam_id, [q]);
  }
  const attemptsByExam = new Map<string, typeof attempts>();
  for (const a of attempts) {
    const list = attemptsByExam.get(a.exam_id);
    if (list) list.push(a);
    else attemptsByExam.set(a.exam_id, [a]);
  }

  const examCards = filteredExams.map((exam) => {
    const qs = questionsByExam.get(exam.id) ?? [];
    const ats = attemptsByExam.get(exam.id) ?? [];
    const qids = new Set(qs.map((q) => q.id));
    const validAts = ats.filter((a) => qids.has(a.question_id));
    const attempted = new Set(validAts.map((a) => a.question_id));
    const correct = validAts.filter((a) => a.is_correct).length;
    const lastAt = validAts.reduce<string | null>(
      (max, a) => (!max || a.answered_at > max ? a.answered_at : max),
      null
    );
    return {
      exam,
      total: qs.length,
      attemptedCount: attempted.size,
      accuracy: percent(correct, validAts.length),
      lastAt,
    };
  });

  const counts = {
    all: { exams: exams.length },
    "2027": { exams: exams.filter((e) => e.standard === "2027").length },
    legacy: { exams: exams.filter((e) => e.standard === "legacy").length },
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-5 sm:py-8">
      {/* 헤더 */}
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-indigo-600">
            정보처리기사 필기
          </p>
          <h1 className="mt-0.5 text-xl font-extrabold text-slate-900 sm:text-2xl">
            📚 학습 대시보드
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {user.email} · 풀이 기록은 PC와 폰에서 자동 동기화됩니다.
          </p>
        </div>
        <Link href="/import" className="btn-secondary">
          📥 데이터 임포트
        </Link>
      </div>

      {/* 기준 필터 */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {FILTER_TABS.map((tab) => {
          const active = stdFilter === tab.key;
          return (
            <Link
              key={tab.key}
              href={tab.key === "all" ? "/" : `/?std=${tab.key}`}
              className={`flex min-h-[44px] flex-col justify-center rounded-xl border px-3.5 py-2 text-left transition ${
                active
                  ? "border-indigo-500 bg-indigo-600 text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span className="text-sm font-bold leading-tight">
                {tab.label}
                <span
                  className={`ml-1.5 text-xs font-medium ${
                    active ? "text-indigo-100" : "text-slate-400"
                  }`}
                >
                  {counts[tab.key].exams}회차
                </span>
              </span>
              {tab.desc ? (
                <span
                  className={`text-[11px] leading-tight ${
                    active ? "text-indigo-100" : "text-slate-400"
                  }`}
                >
                  {tab.desc}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>

      {exams.length === 0 ? (
        <div className="card p-6 sm:p-8">
          <div className="text-3xl">🌱</div>
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            아직 등록된 회차가 없습니다
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            아직 Supabase에 샘플 데이터가 없거나, 직접 데이터를 올려야 합니다.
            아래 순서대로 진행해 보세요.
          </p>
          <ol className="mt-4 space-y-2 text-sm text-slate-700">
            <li className="rounded-xl bg-slate-50 p-3">
              <b>1.</b> Supabase SQL Editor에서{" "}
              <code className="rounded bg-slate-200 px-1 font-mono text-xs">
                supabase/schema.sql
              </code>{" "}
              실행
            </li>
            <li className="rounded-xl bg-slate-50 p-3">
              <b>2.</b>{" "}
              <code className="rounded bg-slate-200 px-1 font-mono text-xs">
                supabase/seed.sql
              </code>{" "}
              실행 (오리지널 샘플 10문항 즉시 추가)
            </li>
            <li className="rounded-xl bg-slate-50 p-3">
              <b>3.</b> 이 페이지를 새로고침하거나{" "}
              <Link
                href="/import"
                className="font-semibold text-indigo-600 underline"
              >
                데이터 임포트
              </Link>
              에서 JSON을 업로드하세요.
            </li>
          </ol>
        </div>
      ) : (
        <div className="space-y-5">
          {/* 요약 통계 */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="card p-4">
              <p className="text-xs font-semibold text-slate-500">진행률</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {progress}%
              </p>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-indigo-500"
                  style={{ width: `${Math.min(100, progress)}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                {attemptedCount} / {totalQuestions} 문항
              </p>
            </div>

            <div className="card p-4">
              <p className="text-xs font-semibold text-slate-500">정답률</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {accuracy}%
              </p>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${
                    accuracy >= 60 ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                  style={{ width: `${Math.min(100, accuracy)}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                총 풀이 {filteredAttempts.length}회
              </p>
            </div>

            <div className="card p-4">
              <p className="text-xs font-semibold text-slate-500">
                오늘의 기준 문항
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {totalQuestions}
              </p>
              <p className="mt-2 text-[11px] text-slate-400">
                {stdFilter === "all"
                  ? "전체 회차 합계"
                  : standardLabel(stdFilter)}
              </p>
            </div>

            <Link
              href="/wrong"
              className="card p-4 transition hover:border-rose-300 hover:bg-rose-50/40"
            >
              <p className="text-xs font-semibold text-slate-500">
                복습 필요 오답
              </p>
              <p className="mt-1 text-2xl font-extrabold text-rose-600">
                {openWrongCount}
              </p>
              <p className="mt-2 text-[11px] text-slate-400">
                다시 볼 문제 {bookmarkedCount} · 오답노트에서 다시 풀기 →
              </p>
            </Link>
          </div>

          {/* 과목별 통계 */}
          {subjectList.length > 0 ? (
            <section className="card p-4 sm:p-5">
              <h2 className="text-base font-bold text-slate-900">과목별 통계</h2>
              <div className="mt-3 space-y-3">
                {subjectList.map((s) => {
                  const sAcc = percent(s.correct, s.attempts);
                  const sProgress = percent(s.attempted.size, s.total);
                  return (
                    <div key={s.subject}>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-semibold text-slate-700">
                          {s.subject}
                        </span>
                        <span className="text-xs text-slate-500">
                          {s.attempted.size}/{s.total} 문항 · 정답률{" "}
                          <b
                            className={
                              s.attempts === 0
                                ? "text-slate-400"
                                : sAcc >= 60
                                  ? "text-emerald-600"
                                  : "text-amber-600"
                            }
                          >
                            {s.attempts === 0 ? "-" : `${sAcc}%`}
                          </b>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${
                            s.attempts === 0
                              ? "bg-slate-300"
                              : sAcc >= 60
                                ? "bg-emerald-500"
                                : "bg-amber-500"
                          }`}
                          style={{ width: `${Math.min(100, sProgress)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-[11px] text-slate-400">
                막대는 푼 문항 비율(진행률), 색은 정답률 기준(60% 이상 초록 /
                미만 주황)입니다.
              </p>
            </section>
          ) : null}

          {/* 회차 목록 (카드 / 리스트 보기 전환) */}
          {examCards.length === 0 ? (
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">회차 목록</h2>
                {stdFilter !== "all" ? (
                  <Link
                    href="/"
                    className="text-xs font-semibold text-indigo-600 underline"
                  >
                    전체 기준 보기
                  </Link>
                ) : null}
              </div>
              <div className="card p-6 text-center text-sm text-slate-500">
                이 기준에 해당하는 회차가 없습니다.{" "}
                <Link href="/" className="font-semibold text-indigo-600 underline">
                  전체 보기
                </Link>
              </div>
            </section>
          ) : (
            <DashboardExamsClient
              showResetLink={stdFilter !== "all"}
              cards={examCards.map(
                ({ exam, total, attemptedCount: att, accuracy: acc, lastAt }) => ({
                  id: exam.id,
                  title: exam.title,
                  description: exam.description,
                  standard: exam.standard,
                  year: exam.year,
                  round: exam.round,
                  timeLimitMinutes: exam.time_limit_minutes,
                  isSample: exam.is_sample,
                  total,
                  attemptedCount: att,
                  accuracy: acc,
                  lastAt,
                })
              )}
            />
          )}

          <p className="pb-4 text-center text-[11px] leading-relaxed text-slate-400">
            해설은 한 번 생성/저장되면 DB에 영구 보관되어 다음부터는 누구나 0원으로
            즉시 확인할 수 있습니다. · <Link href="/import" className="underline">데이터 임포트</Link> ·{" "}
            <Link href="/wrong" className="underline">오답노트</Link>
          </p>
        </div>
      )}
    </div>
  );
}
