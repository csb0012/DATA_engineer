import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SetupNotice from "@/components/SetupNotice";
import WrongNoteClient, {
  type WrongItemInitial,
} from "@/components/WrongNoteClient";
import type {
  Exam,
  ExplanationLite,
  Question,
  Standard,
} from "@/lib/types";

export const dynamic = "force-dynamic";
export const preferredRegion = "icn1";

export default async function WrongPage() {
  const supabase = await createClient();
  if (!supabase) return <SetupNotice />;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/wrong");

  const [attemptsRes, examsRes, resolvedRes] = await Promise.all([
    supabase
      .from("attempts")
      .select("question_id, exam_id, selected_index, is_correct, answered_at")
      .eq("user_id", user.id)
      .order("answered_at", { ascending: true }),
    supabase.from("exams").select("id, title, standard"),
    supabase
      .from("bookmarks")
      .select("question_id")
      .eq("user_id", user.id)
      .eq("kind", "resolved"),
  ]);

  const attempts = (attemptsRes.data ?? []) as Array<{
    question_id: string;
    exam_id: string;
    selected_index: number;
    is_correct: boolean;
    answered_at: string;
  }>;

  const examMap = new Map<string, { title: string; standard: Standard }>();
  for (const e of (examsRes.data ?? []) as Array<
    Pick<Exam, "id" | "title" | "standard">
  >) {
    examMap.set(e.id, { title: e.title, standard: e.standard });
  }

  const resolvedBookmarks = new Set<string>(
    (resolvedRes.data ?? []).map(
      (r) => (r as { question_id: string }).question_id
    )
  );

  // 문항별 집계
  interface Agg {
    wrongCount: number;
    lastAnsweredAt: string;
    lastWrongAt: string | null;
    latestSelected: number | null;
    latestCorrect: boolean | null;
    latestAt: string;
  }
  const aggMap = new Map<string, Agg>();
  for (const a of attempts) {
    const cur = aggMap.get(a.question_id);
    if (!cur) {
      aggMap.set(a.question_id, {
        wrongCount: a.is_correct ? 0 : 1,
        lastAnsweredAt: a.answered_at,
        lastWrongAt: a.is_correct ? null : a.answered_at,
        latestSelected: a.selected_index,
        latestCorrect: a.is_correct,
        latestAt: a.answered_at,
      });
      continue;
    }
    cur.wrongCount += a.is_correct ? 0 : 1;
    if (a.answered_at >= cur.lastAnsweredAt) cur.lastAnsweredAt = a.answered_at;
    if (!a.is_correct && (!cur.lastWrongAt || a.answered_at > cur.lastWrongAt)) {
      cur.lastWrongAt = a.answered_at;
    }
    if (a.answered_at >= cur.latestAt) {
      cur.latestAt = a.answered_at;
      cur.latestSelected = a.selected_index;
      cur.latestCorrect = a.is_correct;
    }
  }

  const wrongIds = Array.from(aggMap.entries())
    .filter(([, agg]) => agg.wrongCount > 0)
    .map(([qid]) => qid);

  if (wrongIds.length === 0) {
    return <WrongNoteClient userId={user.id} items={[]} />;
  }

  // PostgREST URL 길이 제한(414)을 피하기 위해 100개씩 나눠 병렬 조회
  const CHUNK_SIZE = 100;
  const idChunks: string[][] = [];
  for (let i = 0; i < wrongIds.length; i += CHUNK_SIZE) {
    idChunks.push(wrongIds.slice(i, i + CHUNK_SIZE));
  }
  const [questionChunkResults, explanationChunkResults] = await Promise.all([
    Promise.all(
      idChunks.map((chunk) =>
        supabase.from("questions").select("*").in("id", chunk)
      )
    ),
    Promise.all(
      idChunks.map((chunk) =>
        supabase
          .from("explanations")
          .select("question_id, content, source, model, updated_at")
          .in("question_id", chunk)
      )
    ),
  ]);

  const questionMap = new Map<string, Question>();
  for (const res of questionChunkResults) {
    for (const q of (res.data ?? []) as Question[]) {
      questionMap.set(q.id, q);
    }
  }

  const explanationMap = new Map<string, ExplanationLite>();
  for (const res of explanationChunkResults) {
    for (const row of (res.data ?? []) as Array<
      ExplanationLite & { question_id: string }
    >) {
      explanationMap.set(row.question_id, {
        content: row.content,
        source: row.source,
        model: row.model ?? null,
        updated_at: row.updated_at,
      });
    }
  }

  const items: WrongItemInitial[] = [];
  for (const qid of wrongIds) {
    const q = questionMap.get(qid);
    const agg = aggMap.get(qid);
    if (!q || !agg) continue;
    const examMeta = examMap.get(q.exam_id);
    items.push({
      question: q,
      examTitle: examMeta?.title ?? "알 수 없는 회차",
      examStandard: examMeta?.standard ?? "legacy",
      wrongCount: agg.wrongCount,
      latestSelected: agg.latestSelected,
      latestCorrect: agg.latestCorrect,
      lastAnsweredAt: agg.lastAnsweredAt,
      lastWrongAt: agg.lastWrongAt,
      manualResolved: resolvedBookmarks.has(qid),
      explanation: explanationMap.get(qid) ?? null,
    });
  }

  // 최근에 틀린 순으로 정렬
  items.sort((a, b) => (b.lastWrongAt ?? "").localeCompare(a.lastWrongAt ?? ""));

  return <WrongNoteClient userId={user.id} items={items} />;
}
