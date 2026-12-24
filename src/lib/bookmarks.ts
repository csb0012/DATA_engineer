import { createClient } from "@/lib/supabase/client";

/**
 * 오답노트 '다시 볼 문제' 체크(bookmarks.kind = 'bookmark') 추가/해제.
 * 같은 문항을 빠르게 여러 번 눌러도 호출부에서 중복 요청을 막고,
 * 여기서는 upsert / delete 만 수행한다.
 */
export async function setReviewBookmark(
  userId: string,
  questionId: string,
  bookmarked: boolean
): Promise<{ error: string | null }> {
  const supabase = createClient();
  if (!supabase) return { error: "Supabase 환경변수가 설정되지 않았습니다." };

  if (bookmarked) {
    const { error } = await supabase.from("bookmarks").upsert(
      {
        user_id: userId,
        question_id: questionId,
        kind: "bookmark",
      },
      { onConflict: "user_id,question_id,kind" }
    );
    return { error: error?.message ?? null };
  }

  const { error } = await supabase
    .from("bookmarks")
    .delete()
    .eq("user_id", userId)
    .eq("question_id", questionId)
    .eq("kind", "bookmark");
  return { error: error?.message ?? null };
}
