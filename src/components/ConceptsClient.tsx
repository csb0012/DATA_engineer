"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CONCEPTS,
  CONCEPT_SUBJECTS,
  type Concept,
  type ConceptSubject,
} from "@/data/concepts";
import conceptQuestionsJson from "@/data/concept-questions.json";
import MarkdownLite from "./MarkdownLite";

type SubjectFilter = "all" | ConceptSubject;
type SortMode = "freq" | "book";

interface CQItem {
  exam_id: string;
  question_no: number;
}

interface CQExamMeta {
  title: string;
  year: number | null;
  round: number | null;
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
  examMeta: Record<string, CQExamMeta>;
  concepts: Record<string, CQEntry>;
}

const CQ = conceptQuestionsJson as CQFile;

const SUBJECT_TONE: Record<ConceptSubject, string> = {
  "소프트웨어 설계": "bg-violet-50 text-violet-700",
  "소프트웨어 개발": "bg-sky-50 text-sky-700",
  "데이터베이스 구축": "bg-emerald-50 text-emerald-700",
  "프로그래밍 언어 활용": "bg-amber-50 text-amber-700",
  "정보시스템 구축 관리": "bg-rose-50 text-rose-700",
};

const SUBJECT_SHORT: Record<ConceptSubject, string> = {
  "소프트웨어 설계": "설계",
  "소프트웨어 개발": "개발",
  "데이터베이스 구축": "DB",
  "프로그래밍 언어 활용": "프로그래밍",
  "정보시스템 구축 관리": "구축관리",
};

const CONCEPT_BY_ID = new Map<string, Concept>(
  CONCEPTS.map((c) => [c.id, c])
);
const CONCEPT_ORDER = new Map<string, number>(
  CONCEPTS.map((c, i) => [c.id, i])
);

function freqOf(id: string): number {
  return CQ.concepts[id]?.total ?? 0;
}

function gichulOf(id: string): number {
  return CQ.concepts[id]?.gichulCount ?? 0;
}

function shortTitle(c: Concept): string {
  return c.title.split(/\s*[·—]\s*/)[0].trim();
}

function themeShort(title: string): string {
  return title.replace(/\s*\d+\s*문제\s*$/, "").trim() || title;
}

function itemLabel(item: CQItem): string {
  const meta = CQ.examMeta[item.exam_id];
  if (!meta) return `${item.question_no}번`;
  if (meta.round !== null) return `${meta.round}회 ${item.question_no}번`;
  return `${themeShort(meta.title)} ${item.question_no}번`;
}

function examLink(item: CQItem, conceptId: string): string {
  return `/exam/${encodeURIComponent(item.exam_id)}?mode=study&q=${
    item.question_no
  }&from=concepts&concept=${encodeURIComponent(conceptId)}`;
}

function relatedConcepts(c: Concept): Concept[] {
  const list = (c.relatedIds ?? [])
    .map((id) => CONCEPT_BY_ID.get(id))
    .filter((x): x is Concept => Boolean(x));
  return list.sort(
    (a, b) =>
      freqOf(b.id) - freqOf(a.id) ||
      (CONCEPT_ORDER.get(a.id) ?? 0) - (CONCEPT_ORDER.get(b.id) ?? 0)
  );
}

function buildHaystack(c: Concept): string {
  const parts: string[] = [c.title, c.summary, c.keywords.join(" "), c.body];
  if (c.mnemonic) parts.push(c.mnemonic);
  if (c.tables) {
    for (const t of c.tables) {
      if (t.caption) parts.push(t.caption);
      parts.push(t.headers.join(" "));
      for (const row of t.rows) parts.push(row.join(" "));
    }
  }
  if (c.examples) {
    for (const ex of c.examples) {
      parts.push(ex.label, ex.content);
      if (ex.note) parts.push(ex.note);
    }
  }
  return parts.join("\n").toLowerCase();
}

const HAYSTACKS = new Map<string, string>(
  CONCEPTS.map((c) => [c.id, buildHaystack(c)])
);

function freqBadgeTone(total: number): string {
  if (total >= 30) return "bg-amber-100 text-amber-800";
  if (total >= 12) return "bg-indigo-100 text-indigo-700";
  return "bg-slate-100 text-slate-500";
}

function scrollToConcept(id: string) {
  window.requestAnimationFrame(() => {
    const el = document.getElementById(`concept-${id}`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

export default function ConceptsClient() {
  const [subject, setSubject] = useState<SubjectFilter>("all");
  const [query, setQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("freq");
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const initializedRef = useRef(false);

  // ?open=<conceptId> 로 들어오면 전체 과목으로 전환해 해당 개념을 펼치고 스크롤
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    try {
      const openId = new URLSearchParams(window.location.search).get("open");
      if (openId && CONCEPT_BY_ID.has(openId)) {
        setSubject("all");
        setQuery("");
        setOpenIds(new Set([openId]));
        window.setTimeout(() => scrollToConcept(openId), 90);
      }
    } catch {
      // URL 파싱이 불가한 환경은 기본 상태 유지
    }
  }, []);

  const counts = useMemo(() => {
    const map = new Map<SubjectFilter, number>();
    map.set("all", CONCEPTS.length);
    for (const s of CONCEPT_SUBJECTS) {
      map.set(s, CONCEPTS.filter((c) => c.subject === s).length);
    }
    return map;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tokens = q.split(/\s+/).filter(Boolean);
    const list = CONCEPTS.filter((c) => {
      if (subject !== "all" && c.subject !== subject) return false;
      if (tokens.length === 0) return true;
      const hay = HAYSTACKS.get(c.id) ?? "";
      return tokens.every((t) => hay.includes(t));
    });
    if (sortMode === "freq") {
      list.sort(
        (a, b) =>
          freqOf(b.id) - freqOf(a.id) ||
          gichulOf(b.id) - gichulOf(a.id) ||
          (CONCEPT_ORDER.get(a.id) ?? 0) - (CONCEPT_ORDER.get(b.id) ?? 0)
      );
    }
    return list;
  }, [subject, query, sortMode]);

  const allOpen =
    filtered.length > 0 && filtered.every((c) => openIds.has(c.id));

  function syncUrlOpen(id: string | null) {
    try {
      const url = id
        ? `/concepts?open=${encodeURIComponent(id)}`
        : "/concepts";
      window.history.replaceState(null, "", url);
    } catch {
      // URL 갱신 실패해도 화면 상태는 유지
    }
  }

  function toggle(id: string) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        syncUrlOpen(null);
      } else {
        next.add(id);
        syncUrlOpen(id);
      }
      return next;
    });
  }

  function openConcept(id: string) {
    const target = CONCEPT_BY_ID.get(id);
    if (!target) return;
    setQuery("");
    setSubject((prev) =>
      prev !== "all" && target.subject !== prev ? "all" : prev
    );
    setOpenIds((prev) => new Set(prev).add(id));
    syncUrlOpen(id);
    window.setTimeout(() => scrollToConcept(id), 80);
  }

  function toggleAll() {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (allOpen) {
        for (const c of filtered) next.delete(c.id);
        syncUrlOpen(null);
      } else {
        for (const c of filtered) next.add(c.id);
      }
      return next;
    });
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-5 sm:py-8">
      <div className="mb-4">
        <p className="text-xs font-semibold text-indigo-600">정보처리기사 필기</p>
        <h1 className="mt-0.5 text-xl font-extrabold text-slate-900 sm:text-2xl">
          📘 핵심 개념 · 용어 정리
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-slate-500">
          정처기 필기 5과목의 핵심 용어를 계산 예시·비교표·암기 포인트와 함께
          정리했습니다. 자주 출제된 개념이 위쪽에 올라오며, 카드를 펼치면{" "}
          <b className="font-semibold text-slate-600">연계 개념</b>과{" "}
          <b className="font-semibold text-slate-600">년도별 출제 문제</b>를 바로
          확인할 수 있습니다.
        </p>
      </div>

      {/* 과목 필터 */}
      <div className="mb-3 flex flex-wrap gap-2">
        {(["all", ...CONCEPT_SUBJECTS] as SubjectFilter[]).map((key) => {
          const active = subject === key;
          const label = key === "all" ? "전체" : key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSubject(key)}
              className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                active
                  ? "border-indigo-500 bg-indigo-600 text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {label}
              <span
                className={`ml-1.5 text-[11px] font-medium ${
                  active ? "text-indigo-100" : "text-slate-400"
                }`}
              >
                {counts.get(key) ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* 검색 + 정렬 + 전체 펼치기 */}
      <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="개념·용어·키워드 검색 (예: DFD, 정렬, 정규화, 서브네팅, 디자인 패턴)"
          aria-label="개념 검색"
          className="input flex-1"
        />
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="개념 정렬 방식"
            className="flex rounded-xl border border-slate-200 bg-white p-0.5 shadow-sm"
          >
            <button
              type="button"
              onClick={() => setSortMode("freq")}
              aria-pressed={sortMode === "freq"}
              className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition sm:text-sm ${
                sortMode === "freq"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              🔥 자주 나온 순
            </button>
            <button
              type="button"
              onClick={() => setSortMode("book")}
              aria-pressed={sortMode === "book"}
              className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition sm:text-sm ${
                sortMode === "book"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              📖 교재 순
            </button>
          </div>
          <button
            type="button"
            onClick={toggleAll}
            disabled={filtered.length === 0}
            className="btn-secondary whitespace-nowrap sm:px-4"
          >
            {allOpen ? "모두 접기" : "모두 펼치기"}
          </button>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          총 <b className="text-slate-700">{filtered.length}</b>개 개념
          {query.trim() ? ` · "${query.trim()}" 검색 결과` : ""}
          <span className="text-slate-400">
            {" "}
            · 기출·테마 {CQ.totalQuestions.toLocaleString()}문항 연계
          </span>
        </span>
        {subject !== "all" ? (
          <button
            type="button"
            onClick={() => setSubject("all")}
            className="font-semibold text-indigo-600 underline"
          >
            전체 과목 보기
          </button>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <div className="card p-8 text-center">
          <div className="text-3xl">🔍</div>
          <p className="mt-2 text-sm font-medium text-slate-600">
            검색 결과가 없습니다.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            다른 키워드로 검색하거나 과목 필터를 전체로 바꿔 보세요.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setSubject("all");
            }}
            className="btn-secondary mt-4"
          >
            검색 초기화
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => {
            const open = openIds.has(c.id);
            const entry = CQ.concepts[c.id];
            const total = entry?.total ?? 0;
            const gichulCount = entry?.gichulCount ?? 0;
            const related = relatedConcepts(c);
            return (
              <article
                id={`concept-${c.id}`}
                key={c.id}
                className="card min-w-0 max-w-full scroll-mt-20 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggle(c.id)}
                  aria-expanded={open}
                  className="flex w-full items-start gap-3 p-4 text-left transition hover:bg-slate-50/60 sm:p-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`chip ${SUBJECT_TONE[c.subject]}`}>
                        {c.subject}
                      </span>
                      <span
                        className={`chip ${freqBadgeTone(total)}`}
                        title={`기출 ${gichulCount}문항 · 테마 ${
                          total - gichulCount
                        }문항`}
                      >
                        출제 {total}문항
                      </span>
                      {c.keywords.slice(0, 3).map((kw) => (
                        <span
                          key={kw}
                          className="hidden rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500 sm:inline"
                        >
                          #{kw}
                        </span>
                      ))}
                    </div>
                    <h3 className="mt-2 break-words text-base font-bold text-slate-900 sm:text-lg">
                      {c.title}
                    </h3>
                    <p className="mt-1 break-words text-sm leading-relaxed text-slate-600">
                      {c.summary}
                    </p>
                  </div>
                  <span
                    className={`mt-1 shrink-0 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                      open
                        ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-500"
                    }`}
                  >
                    {open ? "접기 ▲" : "펼치기 ▼"}
                  </span>
                </button>

                {!open && related.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 px-4 pb-3.5 sm:px-5">
                    <span className="text-[11px] font-semibold text-slate-400">
                      🔗 연계 개념
                    </span>
                    {related.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => openConcept(r.id)}
                        title={`${r.title} · 출제 ${freqOf(r.id)}문항`}
                        className="max-w-full truncate rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        {shortTitle(r)}
                      </button>
                    ))}
                  </div>
                ) : null}

                {open ? (
                  <div className="border-t border-slate-100 bg-slate-50/60 p-4 sm:p-5">
                    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_330px]">
                      <div className="min-w-0 space-y-4">
                        <MarkdownLite text={c.body} className="text-slate-700" />

                        {c.tables?.map((t, ti) => (
                          <div key={ti}>
                            {t.caption ? (
                              <p className="mb-1.5 text-xs font-bold text-slate-500">
                                {t.caption}
                              </p>
                            ) : null}
                            <div className="max-w-full overflow-x-auto rounded-xl border border-slate-200 bg-white">
                              <table className="w-full min-w-[460px] border-collapse text-left text-xs sm:text-sm">
                                <thead>
                                  <tr className="bg-slate-100/80">
                                    {t.headers.map((h, hi) => (
                                      <th
                                        key={hi}
                                        className="whitespace-nowrap border-b border-slate-200 px-3 py-2 font-bold text-slate-700"
                                      >
                                        {h}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {t.rows.map((row, ri) => (
                                    <tr
                                      key={ri}
                                      className="border-b border-slate-100 last:border-0"
                                    >
                                      {row.map((cell, ci) => (
                                        <td
                                          key={ci}
                                          className="px-3 py-2 align-top leading-relaxed text-slate-700"
                                        >
                                          {cell}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        ))}

                        {c.examples?.map((ex, ei) => (
                          <div
                            key={ei}
                            className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                          >
                            <div className="flex items-center gap-1.5 border-b border-slate-100 bg-indigo-50/70 px-3 py-2 text-xs font-bold text-indigo-700">
                              <span aria-hidden>💡</span>
                              <span>{ex.label}</span>
                            </div>
                            <pre className="max-w-full overflow-x-auto whitespace-pre p-3 font-mono text-[12px] leading-relaxed text-slate-800 sm:text-[13px]">
                              {ex.content}
                            </pre>
                            {ex.note ? (
                              <p className="border-t border-slate-100 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-500">
                                {ex.note}
                              </p>
                            ) : null}
                          </div>
                        ))}

                        {c.mnemonic ? (
                          <div className="min-w-0 max-w-full break-words rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3">
                            <p className="text-xs font-bold text-amber-800">
                              📌 암기 포인트
                            </p>
                            <MarkdownLite
                              text={c.mnemonic}
                              className="mt-1 !text-sm !text-amber-900 [&_strong]:!text-amber-950"
                            />
                          </div>
                        ) : null}
                      </div>

                      <aside className="min-w-0 space-y-3">
                        <YearQuestionsPanel concept={c} entry={entry} />
                        <RelatedPanel related={related} onOpen={openConcept} />
                      </aside>
                    </div>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      <p className="pb-6 pt-5 text-center text-[11px] leading-relaxed text-slate-400">
        개념 정리는 정보처리기사 필기 출제 범위를 기준으로 정리한 학습
        자료입니다. 출제 문항 수는 기출·테마 전체 문항을 개념별 키워드로
        연결한 참고 수치입니다. ·{" "}
        <Link href="/" className="underline">
          대시보드로
        </Link>
      </p>
    </div>
  );
}

function YearQuestionsPanel({
  concept,
  entry,
}: {
  concept: Concept;
  entry?: CQEntry;
}) {
  if (!entry || entry.total === 0) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-3.5">
        <h4 className="text-xs font-bold text-slate-700">📅 년도별 출제 문제</h4>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          이 개념을 직접 묻는 기출 문제가 아직 없습니다.
        </p>
      </section>
    );
  }
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-bold text-slate-700">
          📅 년도별 출제 문제
        </h4>
        <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
          총 {entry.total}문항
        </span>
      </div>
      <p className="mt-0.5 text-[11px] text-slate-400">
        기출 {entry.gichulCount}문항 · 테마 {entry.total - entry.gichulCount}
        문항 · 번호를 누르면 해당 문제로 이동
      </p>

      <div className="mt-3 space-y-3">
        {entry.byYear.map((group) => (
          <div key={group.year}>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-600">
                {group.year}년
              </span>
              <span className="text-[10px] text-slate-400">
                {group.items.length}문항
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {group.items.map((it) => (
                <Link
                  key={`${it.exam_id}-${it.question_no}`}
                  href={examLink(it, concept.id)}
                  title={`${
                    CQ.examMeta[it.exam_id]?.title ?? it.exam_id
                  } ${it.question_no}번 문제로 이동`}
                  className="inline-flex min-h-[30px] items-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {itemLabel(it)}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>

      {entry.themes && entry.themes.length > 0 ? (
        <details className="mt-3 rounded-lg border border-slate-100 bg-slate-50/80 px-2.5 py-2">
          <summary className="cursor-pointer text-[11px] font-bold text-slate-500">
            테마 문제 {entry.themes.length}문항
          </summary>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {entry.themes.map((it) => (
              <Link
                key={`${it.exam_id}-${it.question_no}`}
                href={examLink(it, concept.id)}
                title={`${
                  CQ.examMeta[it.exam_id]?.title ?? it.exam_id
                } ${it.question_no}번 문제로 이동`}
                className="inline-flex min-h-[30px] items-center rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              >
                {itemLabel(it)}
              </Link>
            ))}
          </div>
        </details>
      ) : null}
    </section>
  );
}

function RelatedPanel({
  related,
  onOpen,
}: {
  related: Concept[];
  onOpen: (id: string) => void;
}) {
  if (related.length === 0) return null;
  return (
    <section className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3.5">
      <h4 className="text-xs font-bold text-indigo-800">🔗 연계 개념</h4>
      <p className="mt-0.5 text-[11px] text-indigo-500/80">
        함께 출제되거나 이어서 보면 좋은 개념
      </p>
      <div className="mt-2 flex flex-col gap-1.5">
        {related.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => onOpen(r.id)}
            className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-indigo-100 bg-white px-2.5 py-2 text-left transition hover:border-indigo-300 hover:bg-indigo-50"
          >
            <span className="min-w-0 break-words text-xs font-semibold text-slate-700">
              {shortTitle(r)}
            </span>
            <span className="shrink-0 text-[10px] font-semibold text-indigo-500">
              {SUBJECT_SHORT[r.subject]} · 출제 {freqOf(r.id)}문항
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
