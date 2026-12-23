"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CONCEPTS,
  CONCEPT_SUBJECTS,
  type Concept,
  type ConceptSubject,
} from "@/data/concepts";
import MarkdownLite from "./MarkdownLite";

type SubjectFilter = "all" | ConceptSubject;

const SUBJECT_TONE: Record<ConceptSubject, string> = {
  "소프트웨어 설계": "bg-violet-50 text-violet-700",
  "소프트웨어 개발": "bg-sky-50 text-sky-700",
  "데이터베이스 구축": "bg-emerald-50 text-emerald-700",
  "프로그래밍 언어 활용": "bg-amber-50 text-amber-700",
  "정보시스템 구축 관리": "bg-rose-50 text-rose-700",
};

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

const HAYSTACKS = new Map<string, string>(CONCEPTS.map((c) => [c.id, buildHaystack(c)]));

export default function ConceptsClient() {
  const [subject, setSubject] = useState<SubjectFilter>("all");
  const [query, setQuery] = useState("");
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());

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
    return CONCEPTS.filter((c) => {
      if (subject !== "all" && c.subject !== subject) return false;
      if (tokens.length === 0) return true;
      const hay = HAYSTACKS.get(c.id) ?? "";
      return tokens.every((t) => hay.includes(t));
    });
  }, [subject, query]);

  const allOpen =
    filtered.length > 0 && filtered.every((c) => openIds.has(c.id));

  function toggle(id: string) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (allOpen) {
        for (const c of filtered) next.delete(c.id);
      } else {
        for (const c of filtered) next.add(c.id);
      }
      return next;
    });
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-5 sm:py-8">
      <div className="mb-4">
        <p className="text-xs font-semibold text-indigo-600">정보처리기사 필기</p>
        <h1 className="mt-0.5 text-xl font-extrabold text-slate-900 sm:text-2xl">
          📘 핵심 개념 · 용어 정리
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-slate-500">
          정처기 필기 5과목의 핵심 용어를 계산 예시·비교표·암기 포인트와 함께
          정리했습니다. 카드를 눌러 펼쳐 보세요.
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

      {/* 검색 + 전체 펼치기 */}
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="개념·용어·키워드 검색 (예: 정렬, 정규화, 서브네팅, 디자인 패턴)"
          aria-label="개념 검색"
          className="input flex-1"
        />
        <button
          type="button"
          onClick={toggleAll}
          disabled={filtered.length === 0}
          className="btn-secondary whitespace-nowrap sm:px-4"
        >
          {allOpen ? "모두 접기" : "모두 펼치기"}
        </button>
      </div>

      <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
        <span>
          총 <b className="text-slate-700">{filtered.length}</b>개 개념
          {query.trim() ? ` · "${query.trim()}" 검색 결과` : ""}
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
            return (
              <article
                key={c.id}
                className="card min-w-0 max-w-full overflow-hidden"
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

                {open ? (
                  <div className="space-y-4 border-t border-slate-100 bg-slate-50/60 p-4 sm:p-5">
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
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      <p className="pb-6 pt-5 text-center text-[11px] leading-relaxed text-slate-400">
        개념 정리는 정보처리기사 필기 출제 범위를 기준으로 정리한 학습 자료입니다.
        · <Link href="/" className="underline">대시보드로</Link>
      </p>
    </div>
  );
}
