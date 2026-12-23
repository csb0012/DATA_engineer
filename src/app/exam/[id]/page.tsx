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

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { id } = await params;
  const { mode } = await searchParams;
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/exam/${id}`)}`);
  }

  const { data: examData, error: examError } = await supabase
    .from("exams")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (examError || !examData) notFound();
  const exam = examData as Exam;

  const { data: questionsData } = await supabase
    .from("questions")
    .select("*")
    .eq("exam_id", id)
    .order("question_no", { ascending: true });

  const questions = (questionsData ?? []) as Question[];

  const questionIds = questions.map((q) => q.id);
  let explanations: Record<string, ExplanationLite> = {};
  if (questionIds.length > 0) {
    const { data: explanationsData } = await supabase
      .from("explanations")
      .select("question_id, content, source, model, updated_at")
      .in("question_id", questionIds);

    explanations = {};
    for (const row of explanationsData ?? []) {
      const r = row as ExplanationLite & { question_id: string };
      explanations[r.question_id] = {
        content: r.content,
        source: r.source,
        model: r.model ?? null,
        updated_at: r.updated_at,
      };
    }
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
