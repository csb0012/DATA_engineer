import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildFollowUpPrompt, type FollowUpTurn } from "@/lib/prompt";
import { generateWithGeminiFallback } from "@/lib/gemini";
import type { Question } from "@/lib/types";

export const dynamic = "force-dynamic";
export const preferredRegion = "icn1";
export const maxDuration = 30;

interface AskBody {
  questionId?: string;
  userQuestion?: string;
  explanation?: string | null;
  history?: FollowUpTurn[];
  promptOnly?: boolean;
}

/**
 * POST /api/explanations/ask
 * 현재 문제 + 기존 해설 + 이전 Q&A 맥락을 포함해 AI에게 추가 질문합니다.
 * - GEMINI_API_KEY 가 있으면 무료 Gemini 모델을 순서대로 폴백 호출
 *   (직전 성공 모델 우선 · thinkingBudget 0 · 모델당 12초 제한)
 * - 키가 없거나 모두 실패 시 프롬프트 복사 안내(needsManual: true) 반환
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase 환경변수가 설정되지 않았습니다." },
      { status: 500 }
    );
  }

  let body: AskBody;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object") {
      return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
    }
    body = parsed as AskBody;
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const questionId =
    typeof body.questionId === "string" ? body.questionId : "";
  const userQuestion = (body.userQuestion ?? "").trim();

  const safeHistory: FollowUpTurn[] = Array.isArray(body.history)
    ? body.history
        .filter(
          (m): m is FollowUpTurn =>
            (m?.role === "user" || m?.role === "assistant") &&
            typeof m?.content === "string" &&
            m.content.trim().length > 0
        )
        .slice(-10)
    : [];

  // 인증 확인 + 문항 + (본문에 해설이 없을 때만) 저장된 해설을 한 번의 병렬 라운드트립으로 조회
  const questionPromise = questionId
    ? supabase
        .from("questions")
        .select(
          "id, question_no, subject, question_text, code_block, choices, answer_index, explanation_hint"
        )
        .eq("id", questionId)
        .maybeSingle()
    : Promise.resolve({ data: null, error: null });

  const explanationPromise = !questionId
    ? Promise.resolve({ data: null, error: null })
    : typeof body.explanation === "string" && body.explanation.length > 0
      ? Promise.resolve({ data: { content: body.explanation }, error: null })
      : supabase
          .from("explanations")
          .select("content")
          .eq("question_id", questionId)
          .maybeSingle();

  const [authRes, questionRes, explanationRes] = await Promise.all([
    supabase.auth.getUser(),
    questionPromise,
    explanationPromise,
  ]);

  if (!authRes.data.user) {
    return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  if (!questionId) {
    return NextResponse.json(
      { error: "questionId 가 필요합니다." },
      { status: 400 }
    );
  }

  if (!body.promptOnly && userQuestion.length < 2) {
    return NextResponse.json(
      { error: "질문을 2자 이상 입력해 주세요." },
      { status: 400 }
    );
  }

  if (userQuestion.length > 1000) {
    return NextResponse.json(
      { error: "질문은 1,000자 이하로 입력해 주세요." },
      { status: 400 }
    );
  }

  if (questionRes.error || !questionRes.data) {
    return NextResponse.json(
      { error: "문항을 찾을 수 없습니다." },
      { status: 404 }
    );
  }

  const question = questionRes.data as unknown as Question;
  const cached = explanationRes.data as { content?: string } | null;
  const explanationText =
    typeof cached?.content === "string" && cached.content.length > 0
      ? cached.content
      : null;

  const prompt = buildFollowUpPrompt(
    question,
    explanationText,
    userQuestion || "(이해가 안 되는 부분을 여기에 입력해 주세요)",
    safeHistory
  );

  if (body.promptOnly) {
    return NextResponse.json({ needsManual: true, prompt });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      needsManual: true,
      prompt,
      reason:
        "GEMINI_API_KEY 가 설정되지 않아 자동 답변을 건너뛰었습니다. 아래 프롬프트를 복사해 Gemini·ChatGPT에 붙여넣어 질문하세요.",
    });
  }

  const result = await generateWithGeminiFallback(apiKey, prompt, {
    temperature: 0.3,
    maxOutputTokens: 1024,
    thinkingBudget: 0,
    timeoutMs: 12000,
  });

  if (!result.ok || !result.text) {
    const triedInfo = result.triedModels?.length
      ? ` (시도한 모델: ${result.triedModels.join(", ")})`
      : "";
    const detailInfo = result.errorDetail ? ` — ${result.errorDetail}` : "";
    return NextResponse.json({
      needsManual: true,
      prompt,
      reason: `AI 호출에 실패했습니다(HTTP ${result.status ?? "오류"})${triedInfo}${detailInfo}. 잠시 후 다시 시도하거나 아래 프롬프트를 복사해 질문하세요.`,
    });
  }

  return NextResponse.json({
    answer: result.text,
    model: result.model ?? "gemini",
    needsManual: false,
  });
}
