import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildExplanationPrompt } from "@/lib/prompt";
import { generateWithGeminiFallback } from "@/lib/gemini";
import type { Question } from "@/lib/types";

export const dynamic = "force-dynamic";
export const preferredRegion = "icn1";
export const maxDuration = 30;

interface GenerateBody {
  questionId?: string;
  promptOnly?: boolean;
}

/**
 * POST /api/explanations/generate
 * 1) explanations 테이블을 먼저 조회 → 있으면 즉시 반환 (0ms, ₩0)
 * 2) 없고 GEMINI_API_KEY 가 있으면 gemini-3.8-flash 를 1회 호출 → DB에 영구 저장 → 반환
 * 3) 키가 없으면(또는 호출 실패) { needsManual: true, prompt } 를 반환해
 *    화면에서 프롬프트 복사 → 해설 붙여넣기 저장 흐름으로 안내한다.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase 환경변수가 설정되지 않았습니다." },
      { status: 500 }
    );
  }

  let body: GenerateBody;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object") {
      return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
    }
    body = parsed as GenerateBody;
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const questionId =
    typeof body.questionId === "string" ? body.questionId : "";

  // 인증 확인과 DB 캐시 확인을 한 번의 병렬 라운드트립으로 처리
  const [authRes, cachedRes] = await Promise.all([
    supabase.auth.getUser(),
    questionId
      ? supabase
          .from("explanations")
          .select("content, source, model")
          .eq("question_id", questionId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  const user = authRes.data.user;
  if (!user) {
    return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  if (!questionId) {
    return NextResponse.json(
      { error: "questionId 가 필요합니다." },
      { status: 400 }
    );
  }

  // ── 1) DB 캐시 확인 ──────────────────────────────────────
  const cached = cachedRes.data;

  if (cached?.content) {
    return NextResponse.json({
      cached: true,
      content: cached.content as string,
      source: cached.source as string,
      model: (cached.model as string | null) ?? null,
    });
  }

  // ── 2) 문항 조회 ─────────────────────────────────────────
  const { data: questionData, error: questionError } = await supabase
    .from("questions")
    .select(
      "id, question_no, subject, question_text, code_block, choices, answer_index"
    )
    .eq("id", questionId)
    .maybeSingle();

  if (questionError || !questionData) {
    return NextResponse.json(
      { error: "문항을 찾을 수 없습니다." },
      { status: 404 }
    );
  }

  const question = questionData as unknown as Question;
  const prompt = buildExplanationPrompt(question);

  // 프롬프트만 요청한 경우(직접 붙여넣기용)
  if (body.promptOnly) {
    return NextResponse.json({ needsManual: true, prompt });
  }

  // ── 3) API 키 확인 ───────────────────────────────────────
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      needsManual: true,
      prompt,
      reason:
        "GEMINI_API_KEY 가 설정되지 않아 자동 생성을 건너뛰었습니다. 아래 프롬프트를 복사해 Gemini·ChatGPT 등에 붙여넣고, 받은 해설을 여기에 붙여넣어 저장하세요.",
    });
  }

  // ── 4) Gemini 무료 티어 폴백 호출 (1회) ──────────────────
  const result = await generateWithGeminiFallback(apiKey, prompt, {
    temperature: 0.2,
    maxOutputTokens: 2048,
    timeoutMs: 20000,
  });

  if (!result.ok || !result.text) {
    const triedInfo = result.triedModels?.length
      ? ` (시도한 모델: ${result.triedModels.join(", ")})`
      : "";
    const detailInfo = result.errorDetail ? ` — ${result.errorDetail}` : "";
    return NextResponse.json({
      needsManual: true,
      prompt,
      reason: `Gemini 호출에 실패했습니다(HTTP ${result.status ?? "오류"})${triedInfo}${detailInfo}. 잠시 후 다시 시도하거나, 아래 프롬프트를 복사해 직접 저장하세요.`,
    });
  }

  const content = result.text;
  const usedModel = result.model ?? "gemini";

  // ── 5) explanations 테이블에 영구 저장 ─────────────────
  const { error: upsertError } = await supabase
    .from("explanations")
    .upsert(
      {
        question_id: questionId,
        content,
        source: "ai",
        model: usedModel,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "question_id" }
    );

  if (upsertError) {
    console.error("Explanation upsert error:", upsertError.message);
  }

  return NextResponse.json({
    cached: false,
    content,
    source: "ai",
    model: usedModel,
    saved: !upsertError,
  });
}
