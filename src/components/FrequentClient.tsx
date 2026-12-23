"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import clustersJson from "@/data/frequent-clusters.json";

interface FrequentItem {
  id: string;
  exam_id: string;
  exam_title: string;
  question_no: number;
  question_text: string;
  similarity: number;
}

interface FrequentCluster {
  id: string;
  subject: string;
  keywords: string[];
  count: number;
  snippet: string;
  answer_index: number;
  has_image: boolean;
  items: FrequentItem[];
}

interface FrequentData {
  generated_at: string;
  total_questions: number;
  clustered_questions: number;
  cluster_count: number;
  clusters: FrequentCluster[];
}

const DATA = clustersJson as FrequentData;

const SUBJECTS = [
  "소프트웨어 설계",
  "소프트웨어 개발",
  "데이터베이스 구축",
  "프로그래밍 언어 활용",
  "정보시스템 구축 관리",
];

const SUBJECT_TONE: Record<string, string> = {
  "소프트웨어 설계": "bg-violet-50 text-violet-700",
  "소프트웨어 개발": "bg-sky-50 text-sky-700",
  "데이터베이스 구축": "bg-emerald-50 text-emerald-700",
  "프로그래밍 언어 활용": "bg-amber-50 text-amber-700",
  "정보시스템 구축 관리": "bg-rose-50 text-rose-700",
};

function countBadgeTone(count: number): string {
  if (count >= 6) return "bg-rose-600 text-white";
  if (count >= 5) return "bg-orange-500 text-white";
  if (count >= 4) return "bg-indigo-600 text-white";
  if (count === 3) return "bg-indigo-100 text-indigo-700";
  return "bg-slate-100 text-slate-600";
}

function examShort(examId: string, examTitle: string): string {
  if (examId.startsWith("gichul-")) return examId.replace("gichul-", "");
  if (examId.startsWith("theme-")) {
    const short = examTitle.replace(/\s*\d+\s*문제\s*$/, "").trim();
    return short || examId;
  }
  return examTitle;
}

const SEARCH_INDEX = new Map<string, string>(
  DATA.clusters.map((c) => [
    c.id,
    [
      c.subject,
      c.keywords.join(" "),
      c.snippet,
      ...c.items.map((it) => `${it.question_text} ${it.exam_title}`),
    ]
      .join("\n")
      .toLowerCase(),
  ])
);

type SortKey = "count" | "subject";
type MinCount = 2 | 3 | 4;

export default function FrequentClient() {
  const [subject, setSubject] = useState<string>("all");
  const [sort, setSort] = useState<SortKey>("count");
  const [minCount, setMinCount] = useState<MinCount>(2);
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(30);

  useEffect(() => {
    setVisible(30);
  }, [subject, sort, minCount, query]);

  const subjectCounts = useMemo(() => {
    const map = new Map<string, number>();
    map.set("all", DATA.clusters.length);
    for (const s of SUBJECTS) {
      map.set(
        s,
        DATA.clusters.filter((c) => c.subject === s).length
      );
    }
    return map;
  }, []);

  const filtered = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const list = DATA.clusters.filter((c) => {
      if (subject !== "all" && c.subject !== subject) return false;
      if (c.count < minCount) return false;
      if (tokens.length === 0) return true;
      const hay = SEARCH_INDEX.get(c.id) ?? "";
      return tokens.every((t) => hay.includes(t));
    });
    const subjectOrder = (s: string) => {
      const i = SUBJECTS.indexOf(s);
      return i === -1 ? 999 : i;
    };
    list.sort((a, b) => {
      if (sort === "count") {
        if (b.count !== a.count) return b.count - a.count;
        if (subjectOrder(a.subject) !== subjectOrder(b.subject))
          return subjectOrder(a.subject) - subjectOrder(b.subject);
        return a.id.localeCompare(b.id);
      }
      if (subjectOrder(a.subject) !== subjectOrder(b.subject))
        return subjectOrder(a.subject) - subjectOrder(b.subject);
      if (b.count !== a.count) return b.count - a.count;
      return a.id.localeCompare(b.id);
    });
    return list;
  }, [subject, sort, minCount, query]);

  const shown = filtered.slice(0, visible);

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl px-4 py-5 sm:py-8">
      <div className="mb-4">
        <p className="text-xs font-semibold text-indigo-600">정보처리기사 필기</p>
        <h1 className="mt-0.5 text-xl font-extrabold text-slate-900 sm:text-2xl">
          🔥 자주 나오는 유사 문제
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-slate-500">
          기출·테마 전체 {DATA.total_questions.toLocaleString()}문항을 과목별로
          텍스트 유사도 분석해, 비슷하게 반복 출제된 문제끼리 묶었습니다.
          {DATA.clustered_questions.toLocaleString()}문항이{" "}
          {DATA.cluster_count.toLocaleString()}개 묶음에 속합니다.
        </p>
        <p className="mt-1 text-[11px] text-slate-400">
          회차·문항 뱃지를 누르면 해당 문제로 바로 이동합니다.
        </p>
      </div>

      {/* 과목 필터 */}
      <div className="mb-3 flex flex-wrap gap-2">
        {["all", ...SUBJECTS].map((key) => {
          const active = subject === key;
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
              {key === "all" ? "전체" : key}
              <span
                className={`ml-1.5 text-[11px] font-medium ${
                  active ? "text-indigo-100" : "text-slate-400"
                }`}
              >
                {subjectCounts.get(key) ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* 검색 + 정렬 + 최소 횟수 */}
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="키워드·문제 내용 검색 (예: 정렬, 정규화, 스케줄링)"
          aria-label="유사 문제 검색"
          className="input flex-1"
        />
        <div className="flex flex-wrap gap-2">
          <select
            value={minCount}
            onChange={(e) => setMinCount(Number(e.target.value) as MinCount)}
            aria-label="최소 출제 횟수"
            className="input !w-auto !py-2 text-sm"
          >
            <option value={2}>최소 2회+</option>
            <option value={3}>최소 3회+</option>
            <option value={4}>최소 4회+</option>
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            aria-label="정렬"
            className="input !w-auto !py-2 text-sm"
          >
            <option value="count">출제 횟수순</option>
            <option value="subject">과목별 순</option>
          </select>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          <b className="text-slate-700">{filtered.length}</b>개 묶음 ·{" "}
          <b className="text-slate-700">
            {filtered.reduce((acc, c) => acc + c.count, 0)}
          </b>
          문항
          {query.trim() ? ` · "${query.trim()}" 검색 결과` : ""}
        </span>
        {(subject !== "all" || minCount !== 2 || query.trim()) && (
          <button
            type="button"
            onClick={() => {
              setSubject("all");
              setMinCount(2);
              setQuery("");
            }}
            className="font-semibold text-indigo-600 underline"
          >
            필터 초기화
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="card p-8 text-center">
          <div className="text-3xl">🔍</div>
          <p className="mt-2 text-sm font-medium text-slate-600">
            조건에 맞는 유사 문제 묶음이 없습니다.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            최소 출제 횟수를 낮추거나 다른 키워드로 검색해 보세요.
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {shown.map((c) => (
              <article key={c.id} className="card min-w-0 max-w-full p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`chip ${countBadgeTone(c.count)}`}
                  >
                    🔥 {c.count}회 출제
                  </span>
                  <span
                    className={`chip ${
                      SUBJECT_TONE[c.subject] ?? "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {c.subject}
                  </span>
                  {c.has_image ? (
                    <span className="chip bg-slate-100 text-slate-500">
                      🖼 그림 포함
                    </span>
                  ) : null}
                </div>

                <p className="mt-2.5 whitespace-pre-wrap break-words text-sm font-semibold leading-relaxed text-slate-800 sm:text-[15px]">
                  {c.snippet}
                </p>

                {c.keywords.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {c.keywords.map((kw) => (
                      <span
                        key={kw}
                        className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500"
                      >
                        #{kw}
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {c.items.map((it) => (
                    <Link
                      key={it.id}
                      href={`/exam/${encodeURIComponent(it.exam_id)}?mode=study&q=${it.question_no}&from=frequent`}
                      title={`${it.exam_title} ${it.question_no}번 · 유사도 ${Math.round(it.similarity * 100)}%`}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      <span>{examShort(it.exam_id, it.exam_title)}</span>
                      <span className="text-slate-400">{it.question_no}번</span>
                    </Link>
                  ))}
                </div>
              </article>
            ))}
          </div>

          {visible < filtered.length ? (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => setVisible((v) => v + 30)}
                className="btn-secondary"
              >
                더 보기 ({filtered.length - visible}개 남음)
              </button>
            </div>
          ) : null}
        </>
      )}

      <p className="pb-6 pt-5 text-center text-[11px] leading-relaxed text-slate-400">
        유사도는 문제 본문(코드 문제는 코드 포함)·보기 텍스트의 TF-IDF 코사인
        유사도를 기준으로 계산했습니다. · <Link href="/" className="underline">대시보드로</Link>
      </p>
    </div>
  );
}
