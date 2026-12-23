import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildFollowUpPrompt, type FollowUpTurn } from "@/lib/prompt";
import type { Question } from "@/lib/types";

export const dynamic = "force-dynamic";

const GEMINI_MODEL = "gemini-3.8-flash";
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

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
 * - GEMINI_API_KEY 가 있으면 gemini-3.8-flash 로 즉시 답변 반환
 * - 키가 없거나 호출 실패 시 프롬프트 복사 안내(needsManual: true) 반환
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

  let body: AskBody;
  try {
    body = (await request.json()) as AskBody;
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const questionId = body.questionId;
  const userQuestion = (body.userQuestion ?? "").trim();

  if (!questionId || typeof questionId !== "string") {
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

  // 문항 & 현재 해설 병렬 조회
  const [{ data: questionData, error: questionError }, { data: cached }] =
    await Promise.all([
      supabase
        .from("questions")
        .select(
          "id, question_no, subject, question_text, code_block, choices, answer_index, explanation_hint"
        )
        .eq("id", questionId)
        .maybeSingle(),
      body.explanation
        ? Promise.resolve({ data: { content: body.explanation } })
        : supabase
            .from("explanations")
            .select("content")
            .eq("question_id", questionId)
            .maybeSingle(),
    ]);

  if (questionError || !questionData) {
    return NextResponse.json(
      { error: "문항을 찾을 수 없습니다." },
      { status: 404 }
    );
  }

  const question = questionData as unknown as Question;
  const explanationText =
    typeof cached?.content === "string" ? cached.content : null;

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

  try {
    const res = await fetch(
      `${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 1536,
          },
        }),
        cache: "no-store",
      }
    );

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("Gemini follow-up error:", res.status, detail.slice(0, 500));
      return NextResponse.json({
        needsManual: true,
        prompt,
        reason: `AI 호출에 실패했습니다(HTTP ${res.status}). 잠시 후 다시 시도하거나 아래 프롬프트를 복사해 질문하세요.`,
      });
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const answer = (data.candidates?.[0]?.content?.parts ?? [])
      .map((p) => p.text ?? "")
      .join("")
      .trim();

    if (!answer) {
      return NextResponse.json({
        needsManual: true,
        prompt,
        reason:
          "AI가 빈 응답을 반환했습니다. 아래 프롬프트를 복사해 직접 질문하세요.",
      });
    }

    return NextResponse.json({
      answer,
      model: GEMINI_MODEL,
      needsManual: false,
    });
  } catch (error) {
    console.error("Gemini follow-up exception:", error);
    return NextResponse.json({
      needsManual: true,
      prompt,
      reason:
        "AI 호출 중 오류가 발생했습니다. 아래 프롬프트를 복사해 직접 질문하세요.",
    });
  }
}
