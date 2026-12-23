import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SetupNotice from "@/components/SetupNotice";
import ExamRunner from "@/components/ExamRunner";
import type { Exam, ExplanationLite, Question } from "@/lib/types";

export const dynamic = "force-dynamic";
export const preferredRegion = "icn1";

export default async function ExamPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const supabase = await createClient();
  if (!supabase) return <SetupNotice />;

  const [{ id }, { mode }] = await Promise.all([params, searchParams]);

  // 인증 확인 + 회차/문항/해설 조회를 단 1번의 병렬 라운드트립(Promise.all)으로 실행
  // (RLS가 쿠키 기반 인증을 직접 검증하므로 비로그인 시 빈 결과 + redirect 처리됨)
  const [userRes, examRes, questionsRes, explanationsRes] = await Promise.all([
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
  ]);

  const user = userRes.data.user;
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/exam/${id}`)}`);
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

  return (
    <ExamRunner
      exam={exam}
      questions={questions}
      explanations={explanations}
      userId={user.id}
      initialMode={mode === "mock" ? "mock" : "study"}
    />
  );
}
