import { CONCEPTS, type ConceptSubject } from "@/data/concepts";
import cqJson from "@/data/concept-questions.json";

interface CQItem {
  exam_id: string;
  question_no: number;
}

interface CQEntry {
  total: number;
  gichulCount: number;
  byYear: Array<{ year: number; items: CQItem[] }>;
  themes?: CQItem[];
}

interface CQFile {
  generatedAt: string;
  totalQuestions: number;
  examMeta: Record<
    string,
    { title: string; year: number | null; round: number | null }
  >;
  concepts: Record<string, CQEntry>;
}

const CQ = cqJson as CQFile;

export interface WrongConceptBrief {
  id: string;
  title: string;
  /** 자주 틀린 개념 pill에 쓰는 짧은 이름 */
  label: string;
  subject: ConceptSubject;
  summary: string;
  mnemonic: string | null;
  /** 전체 기출·테마 매핑 문항 수 (개념 카드 정렬용) */
  total: number;
}

function makeLabel(title: string): string {
  const first = title.split(/\s*[—·]\s*/)[0].trim();
  const cleaned = first.replace(/\s*\([^)]*\)/g, "").trim();
  if (cleaned.length > 0 && cleaned.length <= 22) return cleaned;
  if (cleaned.length > 22) return cleaned.slice(0, 21).trim() + "…";
  return title;
}

export const WRONG_CONCEPT_BRIEFS: Record<string, WrongConceptBrief> =
  Object.fromEntries(
    CONCEPTS.map((c) => [
      c.id,
      {
        id: c.id,
        title: c.title,
        label: makeLabel(c.title),
        subject: c.subject,
        summary: c.summary,
        mnemonic: c.mnemonic ?? null,
        total: CQ.concepts[c.id]?.total ?? 0,
      },
    ])
  );

/** `${exam_id}#${question_no}` → 개념 id 목록 (자주 출제되는 개념 우선) */
const REVERSE: Record<string, string[]> = {};

for (const [cid, entry] of Object.entries(CQ.concepts)) {
  if (!WRONG_CONCEPT_BRIEFS[cid]) continue;
  const items: CQItem[] = [];
  for (const group of entry.byYear) items.push(...group.items);
  if (entry.themes) items.push(...entry.themes);
  for (const it of items) {
    const key = `${it.exam_id}#${it.question_no}`;
    if (!REVERSE[key]) REVERSE[key] = [];
    if (!REVERSE[key].includes(cid)) REVERSE[key].push(cid);
  }
}

for (const key of Object.keys(REVERSE)) {
  REVERSE[key].sort((a, b) => {
    const ta = WRONG_CONCEPT_BRIEFS[a]?.total ?? 0;
    const tb = WRONG_CONCEPT_BRIEFS[b]?.total ?? 0;
    if (ta !== tb) return tb - ta;
    return WRONG_CONCEPT_BRIEFS[a].title.localeCompare(
      WRONG_CONCEPT_BRIEFS[b].title,
      "ko"
    );
  });
}

export function conceptsForQuestion(
  examId: string,
  questionNo: number
): string[] {
  return REVERSE[`${examId}#${questionNo}`] ?? [];
}
