"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  standardLabel,
  standardShortLabel,
  type Standard,
} from "@/lib/types";
import { formatDateTime, percent } from "@/lib/format";

export interface ExamCardItem {
  id: string;
  title: string;
  description: string | null;
  standard: Standard;
  year: number | null;
  round: number | null;
  timeLimitMinutes: number;
  isSample: boolean;
  total: number;
  attemptedCount: number;
  accuracy: number;
  lastAt: string | null;
}

type ViewMode = "card" | "list";
type YearFilter = "all" | "other" | number;
const STORAGE_KEY = "exam-view-mode";

export default function DashboardExamsClient({
  cards,
  showResetLink = false,
}: {
  cards: ExamCardItem[];
  showResetLink?: boolean;
}) {
  // 기본 보기는 리스트(저장된 수동 선택이 있으면 그 값을 우선)
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [yearFilter, setYearFilter] = useState<YearFilter>("all");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "card" || saved === "list") setViewMode(saved);
    } catch {
      // localStorage 사용 불가 환경은 기본 리스트 보기 유지
    }
  }, []);

  const years = Array.from(
    new Set(
      cards
        .map((c) => c.year)
        .filter((y): y is number => typeof y === "number")
    )
  ).sort((a, b) => a - b);
  const hasOther = cards.some((c) => c.year === null || c.year === undefined);
  const shownCards = cards.filter((c) => {
    if (yearFilter === "all") return true;
    if (yearFilter === "other") return c.year === null || c.year === undefined;
    return c.year === yearFilter;
  });

  function changeView(next: ViewMode) {
    setViewMode(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // 저장 실패해도 현재 화면 전환은 유지
    }
  }

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900">
          회차 목록{" "}
          <span className="text-sm font-medium text-slate-400">
            {shownCards.length === cards.length
              ? `${cards.length}개`
              : `${shownCards.length}/${cards.length}개`}
          </span>
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {showResetLink ? (
            <Link
              href="/"
              className="text-xs font-semibold text-indigo-600 underline"
            >
              전체 기준 보기
            </Link>
          ) : null}
          <div
            role="group"
            aria-label="회차 목록 보기 방식"
            className="flex rounded-xl border border-slate-200 bg-white p-0.5 shadow-sm"
          >
            <button
              type="button"
              onClick={() => changeView("card")}
              aria-pressed={viewMode === "card"}
              className={`flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition sm:px-3 sm:text-sm ${
                viewMode === "card"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span aria-hidden className="text-[13px] leading-none">
                ▦
              </span>
              카드 보기
            </button>
            <button
              type="button"
              onClick={() => changeView("list")}
              aria-pressed={viewMode === "list"}
              className={`flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition sm:px-3 sm:text-sm ${
                viewMode === "list"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span aria-hidden className="text-[13px] leading-none">
                ☰
              </span>
              리스트 보기
            </button>
          </div>
        </div>
      </div>

      {/* 년도별 필터 박스 */}
      <div
        role="group"
        aria-label="년도별 회차 필터"
        className="mb-3 flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          onClick={() => setYearFilter("all")}
          aria-pressed={yearFilter === "all"}
          className={`min-h-[36px] rounded-lg border px-3 text-xs font-bold transition ${
            yearFilter === "all"
              ? "border-indigo-500 bg-indigo-600 text-white shadow-sm"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          전체
        </button>
        {years.map((y) => (
          <button
            key={y}
            type="button"
            onClick={() => setYearFilter(y)}
            aria-pressed={yearFilter === y}
            className={`min-h-[36px] rounded-lg border px-3 text-xs font-bold transition ${
              yearFilter === y
                ? "border-indigo-500 bg-indigo-600 text-white shadow-sm"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {y}
          </button>
        ))}
        {hasOther ? (
          <button
            type="button"
            onClick={() => setYearFilter("other")}
            aria-pressed={yearFilter === "other"}
            className={`min-h-[36px] rounded-lg border px-3 text-xs font-bold transition ${
              yearFilter === "other"
                ? "border-indigo-500 bg-indigo-600 text-white shadow-sm"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            기타
          </button>
        ) : null}
      </div>

      {shownCards.length === 0 ? (
        <div className="card p-6 text-center text-sm text-slate-500">
          해당 년도의 회차가 없습니다.
        </div>
      ) : viewMode === "card" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {shownCards.map((c) => {
            const examProgress = percent(c.attemptedCount, c.total);
            return (
              <article key={c.id} className="card flex flex-col p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`chip ${
                      c.standard === "2027"
                        ? "bg-cyan-50 text-cyan-700"
                        : "bg-violet-50 text-violet-700"
                    }`}
                  >
                    {standardShortLabel(c.standard)}
                  </span>
                  <span className="chip bg-slate-100 text-slate-600">
                    {standardLabel(c.standard)}
                  </span>
                  {c.isSample ? (
                    <span className="chip bg-amber-50 text-amber-700">
                      샘플
                    </span>
                  ) : null}
                  {c.year ? (
                    <span className="text-xs text-slate-400">
                      {c.year}년
                      {c.round && c.round > 0 ? ` ${c.round}회` : ""}
                    </span>
                  ) : null}
                </div>

                <h3 className="mt-2 text-base font-bold text-slate-900">
                  {c.title}
                </h3>
                {c.description ? (
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
                    {c.description}
                  </p>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span>문항 {c.total}개</span>
                  <span>제한시간 {c.timeLimitMinutes}분</span>
                </div>

                <div className="mt-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">
                      진행 {c.attemptedCount}/{c.total} ({examProgress}%)
                    </span>
                    <span className="font-semibold text-slate-600">
                      정답률 {c.attemptedCount === 0 ? "-" : `${c.accuracy}%`}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-500"
                      style={{ width: `${Math.min(100, examProgress)}%` }}
                    />
                  </div>
                  {c.lastAt ? (
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      최근 풀이 {formatDateTime(c.lastAt)}
                    </p>
                  ) : (
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      아직 풀지 않았습니다
                    </p>
                  )}
                </div>

                <div className="mt-4 flex gap-2">
                  <Link
                    href={`/exam/${encodeURIComponent(c.id)}?mode=study`}
                    className="btn-primary flex-1"
                  >
                    학습 모드
                  </Link>
                  <Link
                    href={`/exam/${encodeURIComponent(c.id)}?mode=mock`}
                    className="btn-secondary flex-1"
                  >
                    실전 모드
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <ul className="card divide-y divide-slate-100 overflow-hidden">
          {shownCards.map((c) => {
            const examProgress = percent(c.attemptedCount, c.total);
            return (
              <li key={c.id} className="p-3.5 sm:p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`chip !px-2 !py-0.5 text-[11px] ${
                          c.standard === "2027"
                            ? "bg-cyan-50 text-cyan-700"
                            : "bg-violet-50 text-violet-700"
                        }`}
                      >
                        {standardShortLabel(c.standard)}
                      </span>
                      <span className="chip !px-2 !py-0.5 text-[11px] bg-slate-100 text-slate-600">
                        {standardLabel(c.standard)}
                      </span>
                      {c.isSample ? (
                        <span className="chip !px-2 !py-0.5 text-[11px] bg-amber-50 text-amber-700">
                          샘플
                        </span>
                      ) : null}
                      {c.year ? (
                        <span className="text-[11px] text-slate-400">
                          {c.year}년
                          {c.round && c.round > 0 ? ` ${c.round}회` : ""}
                        </span>
                      ) : null}
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-slate-900 sm:text-[15px]">
                      {c.title}
                    </h3>
                    {c.description ? (
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                        {c.description}
                      </p>
                    ) : null}
                    <p className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-slate-400">
                      <span>문항 {c.total}개</span>
                      <span>제한시간 {c.timeLimitMinutes}분</span>
                      <span>
                        {c.lastAt
                          ? `최근 풀이 ${formatDateTime(c.lastAt)}`
                          : "아직 풀지 않았습니다"}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 sm:w-[320px] sm:shrink-0 sm:justify-end">
                    <div className="min-w-[130px] flex-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-slate-500">
                          진행 {c.attemptedCount}/{c.total} ({examProgress}%)
                        </span>
                        <span className="font-semibold text-slate-600">
                          정답률{" "}
                          {c.attemptedCount === 0 ? "-" : `${c.accuracy}%`}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-indigo-500"
                          style={{ width: `${Math.min(100, examProgress)}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <Link
                        href={`/exam/${encodeURIComponent(c.id)}?mode=study`}
                        className="btn-primary !min-h-[40px] !px-3 !py-1.5 text-xs"
                      >
                        학습
                      </Link>
                      <Link
                        href={`/exam/${encodeURIComponent(c.id)}?mode=mock`}
                        className="btn-secondary !min-h-[40px] !px-3 !py-1.5 text-xs"
                      >
                        실전
                      </Link>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
