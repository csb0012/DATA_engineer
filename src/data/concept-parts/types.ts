export const CONCEPT_SUBJECTS = [
  "소프트웨어 설계",
  "소프트웨어 개발",
  "데이터베이스 구축",
  "프로그래밍 언어 활용",
  "정보시스템 구축 관리",
] as const;

export type ConceptSubject = (typeof CONCEPT_SUBJECTS)[number];

export interface ConceptTable {
  caption?: string;
  headers: string[];
  rows: string[][];
}

export interface ConceptExample {
  label: string;
  content: string;
  note?: string;
}

export interface Concept {
  id: string;
  subject: ConceptSubject;
  title: string;
  summary: string;
  keywords: string[];
  /** 연계 개념 id 목록 (개념 카드에서 바로 이동) */
  relatedIds?: string[];
  /** MarkdownLite 형식: **굵게**, ### 제목, - 목록, 1. 번호목록, --- 구분선 */
  body: string;
  tables?: ConceptTable[];
  examples?: ConceptExample[];
  /** 암기 포인트 (노란 박스로 표시) */
  mnemonic?: string;
}
