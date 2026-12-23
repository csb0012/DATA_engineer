import { createClient } from "@/lib/supabase/client";

interface AttemptInput {
  userId: string | null; questionId: string; examId: string;
  mode: "study" | "mock" | "review"; selectedIndex: number; isCorrect: boolean; sessionId?: string;
}
export const makeSessionId = () =>
  globalThis.crypto?.randomUUID?.() ??
  "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ ((Math.random() * 16) >> (Number(c) / 4))).toString(16));

export async function recordAttempts(list: AttemptInput[]): Promise<{ error: string | null }> {
  const supabase = createClient();
  const rows = list.filter((a) => a.userId).map((a) => ({
    user_id: a.userId, question_id: a.questionId, exam_id: a.examId, mode: a.mode,
    selected_index: a.selectedIndex, is_correct: a.isCorrect, session_id: a.sessionId ?? null,
  }));
  if (!supabase) return { error: "Supabase 환경변수가 설정되지 않았습니다." };
  if (rows.length === 0) return { error: null };
  const { error } = await supabase.from("attempts").insert(rows);
  return { error: error?.message ?? null };
}
export const recordAttempt = (a: AttemptInput) => recordAttempts([a]);
