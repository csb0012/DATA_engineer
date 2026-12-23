export type Standard = "2027" | "legacy";
export type ExplanationSource = "seed" | "manual" | "ai" | "import";
export const CIRCLED = ["①", "②", "③", "④"];
export const SUBJECTS_LEGACY = ["소프트웨어 설계", "소프트웨어 개발", "데이터베이스 구축", "프로그래밍 언어 활용", "정보시스템 구축 관리"] as const;
export const SUBJECTS_2027 = ["소프트웨어 개발", "데이터베이스 구축", "프로그래밍 언어 활용", "정보시스템 구축 관리"] as const;

export interface Exam {
  id: string; title: string; description: string | null; standard: Standard;
  year: number | null; round: number | null; time_limit_minutes: number;
  total_questions: number; is_sample: boolean; created_at: string; updated_at: string;
}
export interface Question {
  id: string; exam_id: string; question_no: number; subject: string;
  standard_2027_subject: string | null; question_text: string; code_block: string | null;
  choices: string[]; answer_index: number; explanation_hint: string | null;
}
export interface ExplanationLite {
  content: string; source: string; model: string | null; updated_at?: string | null;
}

export function to2027Subject(subject: string) {
  return subject === "소프트웨어 설계" ? "소프트웨어 개발" : subject;
}
export function subjectForQuestion(q: { subject: string; standard_2027_subject?: string | null }, standard: Standard): string {
  return standard === "2027" ? q.standard_2027_subject || to2027Subject(q.subject) : q.subject;
}
export const standardLabel = (s: Standard) => (s === "2027" ? "2027년 개편 4과목 80문항" : "기존 5과목 100문항");
export const standardShortLabel = (s: Standard) => (s === "2027" ? "2027 개편" : "기존");
export const sourceLabel = (s: string) => ({ seed: "기본 해설", manual: "직접 저장", ai: "AI 해설", import: "가져온 해설" } as Record<string, string>)[s] ?? "해설";
