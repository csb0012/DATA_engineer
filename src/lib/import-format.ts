import { to2027Subject } from "@/lib/types";

export const EXAMPLE_IMPORT_JSON = {
  exams: [{ id: "my-exam-01", title: "내 연습 세트 1", description: "직접 정리한 연습문제", standard: "legacy", year: 2024, round: 1, time_limit_minutes: 100, is_sample: false }],
  questions: [{ id: "my-exam-01-q01", exam_id: "my-exam-01", question_no: 1, subject: "소프트웨어 설계", standard_2027_subject: "소프트웨어 개발", question_text: "문제 내용", code_block: null, choices: ["보기1", "보기2", "보기3", "보기4"], answer_index: 2, explanation_hint: "힌트(선택)" }],
  explanations: [{ question_id: "my-exam-01-q01", content: "**정답은 ③입니다.** 해설 내용...", source: "import" }],
};

type Row = Record<string, any>;

export function validateAndNormalize(input: unknown) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const root = (input ?? {}) as Row;
  const list = (k: string): Row[] => (Array.isArray(root[k]) ? root[k].map((r: unknown) => (r ?? {}) as Row) : []);
  const need = (r: Row, keys: string[], where: string) =>
    keys.forEach((k) => { if (r[k] === undefined || r[k] === null || r[k] === "") errors.push(`${where}: ${k} 값이 없습니다.`); });

  const questionList = list("questions");
  const exams = list("exams").map((e, i) => {
    need(e, ["id", "title"], `exams[${i}]`);
    const questionCount = questionList.filter((q) => q.exam_id === e.id).length;
    const providedTotal = Number(e.total_questions);
    return {
      id: String(e.id), title: String(e.title), description: e.description ?? null,
      standard: e.standard === "2027" ? "2027" : "legacy", year: e.year ?? null, round: e.round ?? null,
      time_limit_minutes: e.time_limit_minutes ?? 120, is_sample: Boolean(e.is_sample),
      total_questions:
        questionCount > 0
          ? questionCount
          : Number.isFinite(providedTotal) && providedTotal >= 0
            ? providedTotal
            : 0,
    };
  });
  const explanations: { question_id: string; content: string; source: string }[] = [];
  const questions = questionList.map((q, i) => {
    const where = `questions[${i}]`;
    need(q, ["id", "exam_id", "question_no", "subject", "question_text"], where);
    if (!Array.isArray(q.choices) || q.choices.length !== 4) errors.push(`${where}: choices는 4개여야 합니다.`);
    if (![0, 1, 2, 3].includes(q.answer_index)) errors.push(`${where}: answer_index는 0~3이어야 합니다.`);
    if (typeof q.explanation === "string" && q.explanation.trim().length > 0) {
      explanations.push({ question_id: String(q.id), content: q.explanation, source: "import" });
    }
    return {
      id: String(q.id), exam_id: String(q.exam_id), question_no: Number(q.question_no), subject: String(q.subject),
      standard_2027_subject: q.standard_2027_subject || to2027Subject(String(q.subject)),
      question_text: String(q.question_text), code_block: q.code_block ?? null, choices: q.choices,
      answer_index: q.answer_index, explanation_hint: q.explanation_hint ?? null,
    };
  });
  list("explanations").forEach((x, i) => {
    need(x, ["question_id", "content"], `explanations[${i}]`);
    const source = ["seed", "manual", "ai", "import"].includes(x.source) ? x.source : "import";
    explanations.push({ question_id: String(x.question_id), content: String(x.content), source });
  });
  if (!exams.length && !questions.length && !explanations.length) errors.push("가져올 데이터가 없습니다.");
  if (questions.length && !exams.length) warnings.push("exams가 없어 DB에 이미 있는 회차에만 저장됩니다.");

  return {
    data: { exams, questions, explanations }, errors, warnings,
    summary: { exams: exams.length, questions: questions.length, explanations: explanations.length },
  };
}
