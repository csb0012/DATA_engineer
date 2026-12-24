import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SetupNotice from "@/components/SetupNotice";
import ExamRunner from "@/components/ExamRunner";
import { CONCEPTS } from "@/data/concepts";
import type { Exam, ExplanationLite, Question } from "@/lib/types";

export const dynamic = "force-dynamic";
export const preferredRegion = "icn1";

export default async function ExamPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    mode?: string;
    q?: string;
    from?: string;
    concept?: string;
  }>;
}) {
  const supabase = await createClient();
  if (!supabase) return <SetupNotice />;

  const [{ id }, { mode, q, from, concept }] = await Promise.all([
    params,
    searchParams,
  ]);

  // ?from=frequent|concepts 로 진입하면 원래 보던 페이지로 돌아갈 수 있게 링크 복원
  const backFrom = from === "frequent" || from === "concepts" ? from : null;
  const requestedConcept =
    typeof concept === "string" && /^[a-z0-9-]{1,64}$/i.test(concept)
      ? concept
      : null;
  const conceptId =
    requestedConcept && CONCEPTS.some((c) => c.id === requestedConcept)
      ? requestedConcept
      : null;
  let backHref = "/";
  let backLabel = "← 대시보드";
  if (backFrom === "frequent") {
    backHref = "/frequent";
    backLabel = "← 자주 나오는 문제";
  } else if (backFrom === "concepts") {
    backHref = conceptId
      ? `/concepts?open=${encodeURIComponent(conceptId)}`
      : "/concepts";
    backLabel = "← 개념 정리";
  }

  // 인증 확인 + 회차/문항/해설/기존 학습 풀이 기록/다시 볼 문제 체크를 단 1번의 병렬 라운드트립(Promise.all)으로 실행
  // (RLS가 쿠키 기반 인증을 직접 검증하므로 비로그인 시 빈 결과 + redirect 처리됨)
  const [userRes, examRes, questionsRes, explanationsRes, attemptsRes, bookmarksRes] =
    await Promise.all([
      supabase.auth.getUser(),
      supabase.from("exams").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("questions")
        .select(
          "id, exam_id, question_no, subject, standard_2027_subject, question_text, code_block, choices, answer_index, explanation_hint, created_at"
        )
        .eq("exam_id", id)
        .order("question_no", { ascending: true }),
      supabase
        .from("explanations")
        .select("question_id, content, source, model, updated_at, questions!inner(exam_id)")
        .eq("questions.exam_id", id),
      supabase
        .from("attempts")
        .select("question_id, selected_index, answered_at")
        .eq("exam_id", id)
        .eq("mode", "study")
        .order("answered_at", { ascending: false }),
      // RLS(bookmarks_select_own)로 본인 행만 반환 — 이 회차 문항으로 아래에서 걸러낸다
      supabase
        .from("bookmarks")
        .select("question_id")
        .eq("kind", "bookmark"),
    ]);

  const user = userRes.data.user;
  if (!user) {
    const nextQuery = new URLSearchParams();
    if (mode) nextQuery.set("mode", mode);
    if (q) nextQuery.set("q", q);
    if (backFrom) nextQuery.set("from", backFrom);
    if (conceptId) nextQuery.set("concept", conceptId);
    const qs = nextQuery.toString();
    redirect(
      `/login?next=${encodeURIComponent(`/exam/${id}${qs ? `?${qs}` : ""}`)}`
    );
  }

  if (examRes.error || !examRes.data) notFound();
  const exam = examRes.data as Exam;
  const questions = (questionsRes.data ?? []) as Question[];

  const explanations: Record<string, ExplanationLite> = {};
  for (const row of explanationsRes.data ?? []) {
    const r = row as unknown as ExplanationLite & { question_id: string };
    explanations[r.question_id] = {
      content: r.content,
      source: r.source,
      model: r.model ?? null,
      updated_at: r.updated_at,
    };
  }

  // 문항별 가장 최근 학습 모드 선택 답안 복원
  const initialStudyAnswers: Record<string, number> = {};
  for (const row of attemptsRes.data ?? []) {
    const r = row as { question_id: string; selected_index: number };
    if (initialStudyAnswers[r.question_id] === undefined) {
      initialStudyAnswers[r.question_id] = r.selected_index;
    }
  }

  // ?q=문항번호 로 특정 문항(예: 유사 문제 묶음의 회차·문항 뱃지)으로 바로 이동
  const qNo = q !== undefined ? Number(q) : NaN;
  const initialQuestionNo =
    Number.isInteger(qNo) && questions.some((item) => item.question_no === qNo)
      ? qNo
      : undefined;

  // 이 회차 문항 중 '다시 볼 문제'로 체크된 문항 ID
  const questionIdSet = new Set(questions.map((item) => item.id));
  const initialBookmarkIds = Array.from(
    new Set(
      (bookmarksRes.data ?? [])
        .map((row) => (row as { question_id: string }).question_id)
        .filter((questionId) => questionIdSet.has(questionId))
    )
  );

  return (
    <ExamRunner
      exam={exam}
      questions={questions}
      explanations={explanations}
      userId={user.id}
      initialMode={mode === "mock" ? "mock" : "study"}
      initialStudyAnswers={initialStudyAnswers}
      initialQuestionNo={initialQuestionNo}
      initialBookmarkIds={initialBookmarkIds}
      backHref={backHref}
      backLabel={backLabel}
    />
  );
}
