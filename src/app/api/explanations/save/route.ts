import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const preferredRegion = "icn1";

interface SaveBody {
  questionId?: string;
  content?: string;
}

/**
 * POST /api/explanations/save
 * 직접 작성/붙여넣기한 해설을 explanations 테이블에 저장한다. (로그인 필수)
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase 환경변수가 설정되지 않았습니다." },
      { status: 500 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  let body: SaveBody;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object") {
      return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
    }
    body = parsed as SaveBody;
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const questionId =
    typeof body.questionId === "string" ? body.questionId.trim() : "";
  const content = typeof body.content === "string" ? body.content.trim() : "";

  if (!questionId) {
    return NextResponse.json(
      { error: "questionId 가 필요합니다." },
      { status: 400 }
    );
  }
  if (content.length < 5) {
    return NextResponse.json(
      { error: "해설 내용을 5자 이상 입력해 주세요." },
      { status: 400 }
    );
  }
  if (content.length > 20000) {
    return NextResponse.json(
      { error: "해설이 너무 깁니다(20,000자 이하)." },
      { status: 400 }
    );
  }

  const { error } = await supabase.from("explanations").upsert(
    {
      question_id: questionId,
      content,
      source: "manual",
      model: null,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "question_id" }
  );

  if (error) {
    console.error("Explanation save error:", error.message);
    return NextResponse.json(
      { error: "해설 저장에 실패했습니다. 잠시 후 다시 시도해 주세요." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    questionId,
    content,
    source: "manual",
  });
}
