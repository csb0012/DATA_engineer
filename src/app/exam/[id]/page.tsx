import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SetupNotice from "@/components/SetupNotice";
import ExamRunner from "@/components/ExamRunner";
import type { Exam, ExplanationLite, Question } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ExamPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const supabase = await createClient();
  if (!supabase) return <SetupNotice />;

  const [{ id }, { mode }, userRes] = await Promise.all([
    params,
    searchParams,
    supabase.auth.getUser(),
  ]);

  const user = userRes.data.user;
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/exam/${id}`)}`);
  }

  // 회차 정보 · 문항 · 해설을 단일 병렬 요청(Promise.all)으로 한꺼번에 조회해
  // 기존 4단계 순차 대기(워터폴)를 제거합니다.
  const [examRes, questionsRes, explanationsRes] = await Promise.all([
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
