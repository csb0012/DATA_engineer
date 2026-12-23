import { CIRCLED, type Question } from "@/lib/types";

export function buildExplanationPrompt(q: Question) {
  return [
    "정보처리기사 필기 문제의 해설을 한국어 마크다운으로 간결하게 작성해 주세요.",
    "정답인 이유, 나머지 보기가 틀린 이유, 암기 포인트를 포함해 주세요.",
    "",
    `[과목] ${q.subject}`,
    `[문제] ${q.question_text}`,
    q.code_block?.startsWith("data:image/") ? "(그림이 있는 문제입니다. 그림이 필요하면 첨부를 요청하세요.)" : q.code_block ? `[코드]\n${q.code_block}` : "",
    ...q.choices.map((c, i) => `${CIRCLED[i]} ${c}`),
    `[정답] ${CIRCLED[q.answer_index]}`,
    q.explanation_hint ? `[힌트] ${q.explanation_hint}` : "",
  ].filter(Boolean).join("\n");
}

export interface FollowUpTurn {
  role: "user" | "assistant";
  content: string;
}

export function buildFollowUpPrompt(
  q: Question,
  explanation: string | null,
  userQuestion: string,
  history: FollowUpTurn[] = []
) {
  const historyLines =
    history.length > 0
      ? [
          "",
          "[이전 추가 질문/답변]",
          ...history.map((m) =>
            `${m.role === "user" ? "질문" : "답변"}: ${m.content}`
          ),
        ]
      : [];

  return [
    "아래 정보처리기사 필기 문제와 기존 해설을 보고, 수험생의 추가 질문에 한국어 마크다운으로 쉽고 정확하게 답해 주세요.",
    "핵심만 간결하게 설명하고, 필요하면 간단한 예시나 비교를 덧붙여 주세요.",
    "",
    `[과목] ${q.subject}`,
    `[문제] ${q.question_text}`,
    q.code_block?.startsWith("data:image/")
      ? "(그림이 있는 문제입니다. 그림이 필요하면 첨부를 요청하세요.)"
      : q.code_block
        ? `[코드]\n${q.code_block}`
        : "",
    ...q.choices.map((c, i) => `${CIRCLED[i]} ${c}`),
    `[정답] ${CIRCLED[q.answer_index]}`,
    explanation ? `\n[현재 해설]\n${explanation}` : "",
    ...historyLines,
    "",
    `[추가 질문] ${userQuestion}`,
  ]
    .filter(Boolean)
    .join("\n");
}
