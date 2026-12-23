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
