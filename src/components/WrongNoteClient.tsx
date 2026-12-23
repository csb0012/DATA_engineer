"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  ExplanationLite,
  Question,
  Standard,
} from "@/lib/types";
import { standardShortLabel, subjectForQuestion } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { recordAttempt } from "@/lib/attempts";
import QuestionCard from "./QuestionCard";

export interface WrongItemInitial {
  question: Question;
  examTitle: string;
  examStandard: Standard;
  wrongCount: number;
  latestSelected: number | null;
  latestCorrect: boolean | null;
  lastAnsweredAt: string | null;
  lastWrongAt: string | null;
  manualResolved: boolean;
  explanation: ExplanationLite | null;
}

type StatusFilter = "all" | "open" | "resolved";

function isResolved(item: WrongItemInitial): boolean {
  return item.manualResolved || item.latestCorrect === true;
}

export default function WrongNoteClient({
  userId,
  items: initialItems,
}: {
  userId: string;
  items: WrongItemInitial[];
}) {
  const router = useRouter();
  const [items, setItems] = useState<WrongItemInitial[]>(initialItems);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [standardFilter, setStandardFilter] = useState<"all" | Standard>("all");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedAnswers, setExpandedAnswers] = useState<
    Record<string, number>
  >({});
  // 해설·정답은 기본 숨김 — 보기를 다시 고르거나 '정답·해설 보기'를 눌러야 표시
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [warning, setWarning] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const savingRef = useRef<Set<string>>(new Set());

  // 복습 세션
  const [reviewMode, setReviewMode] = useState(false);
  const [reviewQueue, setReviewQueue] = useState<WrongItemInitial[]>([]);
  const [reviewPos, setReviewPos] = useState(0);
  const [reviewAnswers, setReviewAnswers] = useState<Record<string, number>>({});
  const [reviewRevealed, setReviewRevealed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  const openCount = items.filter((it) => !isResolved(it)).length;
  const resolvedCount = items.length - openCount;

  const subjectOptions = useMemo(() => {
    const set = new Set<string>();
    for (const it of items) {
      set.add(subjectForQuestion(it.question, it.examStandard));
    }
    return Array.from(set);
  }, [items]);

  const filtered = useMemo(() => {
    return items.filter((it) => {
      const resolved = isResolved(it);
      if (statusFilter === "open" && resolved) return false;
      if (statusFilter === "resolved" && !resolved) return false;
      if (standardFilter !== "all" && it.examStandard !== standardFilter)
        return false;
      if (
        subjectFilter !== "all" &&
        subjectForQuestion(it.question, it.examStandard) !== subjectFilter
      )
        return false;
      return true;
    });
  }, [items, statusFilter, standardFilter, subjectFilter]);

  async function toggleManualResolved(item: WrongItemInitial) {
    const qid = item.question.id;
    if (savingRef.current.has(qid)) return;
    const supabase = createClient();
    if (!supabase) return;
    setWarning(null);
    const nextManual = !item.manualResolved;
    savingRef.current.add(qid);
    setTogglingId(qid);

    let error: { message: string } | null = null;
    if (nextManual) {
      const res = await supabase
        .from("bookmarks")
        .upsert(
          {
            user_id: userId,
            question_id: item.question.id,
            kind: "resolved",
          },
          { onConflict: "user_id,question_id,kind" }
        );
      error = res.error;
    } else {
      const res = await supabase
        .from("bookmarks")
        .delete()
        .eq("user_id", userId)
        .eq("question_id", item.question.id)
        .eq("kind", "resolved");
      error = res.error;
    }
    savingRef.current.delete(qid);
    setTogglingId(null);

    if (error) {
      setWarning(`해결 상태 저장에 실패했습니다: ${error.message}`);
      return;
    }

    setItems((prev) =>
      prev.map((it) =>
        it.question.id === item.question.id
          ? { ...it, manualResolved: nextManual }
          : it
      )
    );
  }

  async function handleExpandedSelect(item: WrongItemInitial, index: number) {
    const qid = item.question.id;
    if (expandedAnswers[qid] !== undefined) return;
    if (savingRef.current.has(qid)) return;
    savingRef.current.add(qid);

    const isCorrect = index === item.question.answer_index;
    setExpandedAnswers((prev) => ({ ...prev, [qid]: index }));

    const { error } = await recordAttempt({
      userId,
      questionId: qid,
      examId: item.question.exam_id,
      mode: "review",
      selectedIndex: index,
      isCorrect,
    });
    savingRef.current.delete(qid);
    if (error) setWarning(`풀이 기록 저장에 실패했습니다: ${error}`);

    setItems((prev) =>
      prev.map((it) =>
        it.question.id === qid
          ? {
              ...it,
              latestSelected: index,
              latestCorrect: isCorrect,
              lastAnsweredAt: new Date().toISOString(),
              wrongCount: it.wrongCount + (isCorrect ? 0 : 1),
              lastWrongAt: isCorrect
                ? it.lastWrongAt
                : new Date().toISOString(),
            }
          : it
      )
    );
  }

  function startReview() {
    const queue = filtered.filter((it) => !isResolved(it));
    const target = queue.length > 0 ? queue : items.filter((it) => !isResolved(it));
    if (target.length === 0) {
      setWarning("복습할 오답이 없습니다. 모두 해결했어요! 🎉");
      return;
    }
    setWarning(null);
    setReviewQueue(target);
    setReviewPos(0);
    setReviewAnswers({});
    setReviewRevealed({});
    setReviewMode(true);
  }

  // 목록 카드에서 정답·해설 보기 ↔ 다시 가리기(또는 답한 문항은 다시 풀기 상태로)
  function toggleListReveal(qid: string) {
    if (expandedAnswers[qid] !== undefined) {
      setExpandedAnswers((prev) => {
        const next = { ...prev };
        delete next[qid];
        return next;
      });
      setRevealed((prev) => ({ ...prev, [qid]: false }));
      return;
    }
    setRevealed((prev) => ({ ...prev, [qid]: !prev[qid] }));
  }

  // 복습 세션에서 정답·해설 보기 ↔ 다시 가리기(답한 문항은 다시 풀기 상태로)
  function toggleReviewReveal(qid: string) {
    if (reviewAnswers[qid] !== undefined) {
      setReviewAnswers((prev) => {
        const next = { ...prev };
        delete next[qid];
        return next;
      });
      setReviewRevealed((prev) => ({ ...prev, [qid]: false }));
      return;
    }
    setReviewRevealed((prev) => ({ ...prev, [qid]: !prev[qid] }));
  }

  // 모든 문항의 선택·해설을 가리고 처음부터 다시 풀 수 있게 초기화
  function resetRetryState() {
    setExpandedAnswers({});
    setRevealed({});
    setReviewAnswers({});
    setReviewRevealed({});
    setWarning(null);
  }

  const hasRetryState =
    Object.keys(expandedAnswers).length > 0 ||
    Object.values(revealed).some(Boolean) ||
    Object.keys(reviewAnswers).length > 0 ||
    Object.values(reviewRevealed).some(Boolean);

  async function handleReviewSelect(item: WrongItemInitial, index: number) {
    const qid = item.question.id;
    if (reviewAnswers[qid] !== undefined) return;
    if (savingRef.current.has(qid)) return;
    savingRef.current.add(qid);

    const isCorrect = index === item.question.answer_index;
    setReviewAnswers((prev) => ({ ...prev, [qid]: index }));

    const { error } = await recordAttempt({
      userId,
      questionId: qid,
      examId: item.question.exam_id,
      mode: "review",
      selectedIndex: index,
      isCorrect,
    });
    savingRef.current.delete(qid);
    if (error) setWarning(`풀이 기록 저장에 실패했습니다: ${error}`);

    setItems((prev) =>
      prev.map((it) =>
        it.question.id === qid
          ? {
              ...it,
              latestSelected: index,
              latestCorrect: isCorrect,
              lastAnsweredAt: new Date().toISOString(),
              wrongCount: it.wrongCount + (isCorrect ? 0 : 1),
              lastWrongAt: isCorrect
                ? it.lastWrongAt
                : new Date().toISOString(),
            }
          : it
      )
    );
  }

  function exitReview() {
    setReviewMode(false);
    setReviewPos(0);
    router.refresh();
  }

  // ── 복습 세션 화면 ───────────────────────────────────────
  if (reviewMode) {
    const done = reviewPos >= reviewQueue.length;
    const item = reviewQueue[reviewPos];

    if (done) {
      const correct = reviewQueue.filter(
        (it) => reviewAnswers[it.question.id] === it.question.answer_index
      ).length;
      return (
        <div className="mx-auto w-full max-w-3xl px-4 py-8">
          <div className="card p-6 text-center">
            <div className="text-4xl">🎉</div>
            <h1 className="mt-3 text-xl font-bold text-slate-900">
              오답 복습 완료!
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {reviewQueue.length}문항 중 {correct}문항을 맞혔습니다. 맞힌 문항은
              해결됨으로 표시됩니다.
            </p>
            <button type="button" onClick={exitReview} className="btn-primary mt-5">
              오답노트로 돌아가기
            </button>
          </div>
        </div>
      );
    }

    const selected = reviewAnswers[item.question.id] ?? null;
    const answered = selected !== null;
    const reviewRevealedNow = reviewRevealed[item.question.id] === true;
    const reviewShowAnswer = answered || reviewRevealedNow;

    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:py-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-indigo-600">오답 복습</p>
            <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
              {reviewPos + 1} / {reviewQueue.length} 문항
            </h1>
          </div>
          <button type="button" onClick={exitReview} className="btn-secondary">
            복습 끝내기
          </button>
        </div>

        <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-indigo-500 transition-all"
            style={{
              width: `${Math.round((reviewPos / reviewQueue.length) * 100)}%`,
            }}
          />
        </div>

        {warning ? (
          <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {warning}
          </div>
        ) : null}

        <QuestionCard
          key={item.question.id}
          question={item.question}
          numberLabel={`문항 ${item.question.question_no}`}
          subjectLabel={subjectForQuestion(item.question, item.examStandard)}
          explanation={item.explanation}
          selectedIndex={selected}
          showResult={reviewShowAnswer}
          showExplanation={reviewShowAnswer}
          locked={answered}
          onSelect={(idx) => void handleReviewSelect(item, idx)}
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => toggleReviewReveal(item.question.id)}
            className="btn-secondary !min-h-[40px] !px-3.5 !py-2 text-xs"
          >
            {answered
              ? "↺ 다시 가리기 · 다시 풀기"
              : reviewRevealedNow
                ? "🙈 다시 가리기"
                : "👁 정답·해설 보기"}
          </button>
          {!answered ? (
            <span className="text-[11px] text-slate-500">
              보기를 선택해 다시 풀면 정답·해설이 바로 표시됩니다.
            </span>
          ) : null}
        </div>

        {answered ? (
          <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-xs text-indigo-800">
            {selected === item.question.answer_index
              ? "정답입니다! 이 문항은 해결됨으로 표시됩니다."
              : "아직 틀렸어요. 해설을 읽고 다시 기억해 두세요. 이 문항은 복습 필요로 남습니다."}
          </div>
        ) : null}

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setReviewPos((p) => Math.max(0, p - 1))}
            disabled={reviewPos === 0}
            className="btn-secondary flex-1 sm:flex-none sm:px-6"
          >
            ← 이전
          </button>
          <span className="min-w-0 flex-1 truncate text-center text-sm text-slate-500">
            {item.examTitle} · {standardShortLabel(item.examStandard)}
          </span>
          <button
            type="button"
            onClick={() =>
              setReviewPos((p) => Math.min(reviewQueue.length, p + 1))
            }
            className="btn-primary flex-1 sm:flex-none sm:px-6"
          >
            {reviewPos === reviewQueue.length - 1 ? "복습 완료" : "다음 →"}
          </button>
        </div>
      </div>
    );
  }

  // ── 오답노트 목록 화면 ───────────────────────────────────
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-5 sm:py-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
            📕 오답노트
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            내가 틀린 문제를 모아 다시 풀고, 해결 상태를 관리합니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasRetryState ? (
            <button
              type="button"
              onClick={resetRetryState}
              className="btn-secondary !min-h-[40px] !px-3 !py-1.5 text-xs"
            >
              🙈 전체 가리기 · 다시 풀기 초기화
            </button>
          ) : null}
          <button
            type="button"
            onClick={startReview}
            disabled={openCount === 0}
            className="btn-primary"
          >
            🔁 복습 필요 {openCount}문항 다시 풀기
          </button>
        </div>
      </div>

      {warning ? (
        <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {warning}
        </div>
      ) : null}

      {items.length === 0 ? (
        <div className="card p-8 text-center">
          <div className="text-3xl">✨</div>
          <p className="mt-2 text-sm font-medium text-slate-600">
            아직 틀린 문제가 없습니다.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            문제를 풀다 틀리면 오답이 자동으로 여기에 모입니다.
          </p>
          <Link href="/" className="btn-primary mt-4">
            문제 풀러 가기
          </Link>
        </div>
      ) : (
        <>
          {/* 상태 필터 */}
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {(
              [
                { key: "all", label: `전체 (${items.length})` },
                { key: "open", label: `복습 필요 (${openCount})` },
                { key: "resolved", label: `해결됨 (${resolvedCount})` },
              ] as Array<{ key: StatusFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`chip border !px-3 !py-1.5 text-xs transition ${
                  statusFilter === tab.key
                    ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 기준·과목 필터 */}
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <select
              value={standardFilter}
              onChange={(e) =>
                setStandardFilter(e.target.value as "all" | Standard)
              }
              aria-label="기준 필터"
              className="input !w-auto !py-2 text-sm"
            >
              <option value="all">기준: 전체</option>
              <option value="2027">기준: 2027 개편</option>
              <option value="legacy">기준: 기존 5과목</option>
            </select>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="과목 필터"
              className="input !w-auto !py-2 text-sm"
            >
              <option value="all">과목: 전체</option>
              {subjectOptions.map((subject) => (
                <option key={subject} value={subject}>
                  {subject}
                </option>
              ))}
            </select>
            <span className="text-xs text-slate-400">
              표시 중 {filtered.length}문항
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="card p-6 text-center text-sm text-slate-500">
              필터 조건에 맞는 오답이 없습니다.
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => {
                const q = item.question;
                const resolved = isResolved(item);
                const expanded = expandedId === q.id;
                const subject = subjectForQuestion(q, item.examStandard);
                const selected = expandedAnswers[q.id] ?? null;
                const revealedNow = revealed[q.id] === true;
                const showAnswer = selected !== null || revealedNow;

                return (
                  <article key={q.id} className="card overflow-hidden">
                    <div className="p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`chip ${
                            resolved
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {resolved ? "해결됨" : "복습 필요"}
                        </span>
                        <span className="chip bg-slate-100 text-slate-600">
                          {standardShortLabel(item.examStandard)}
                        </span>
                        <span className="chip bg-indigo-50 text-indigo-700">
                          {subject}
                        </span>
                        <span className="text-xs text-slate-400">
                          {item.examTitle} · 문항 {q.question_no}
                        </span>
                      </div>

                      <p className="mt-2 line-clamp-2 text-sm font-medium text-slate-800">
                        {q.question_text}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>오답 {item.wrongCount}회</span>
                        <span>최근 풀이 {formatDateTime(item.lastAnsweredAt)}</span>
                        {item.manualResolved ? (
                          <span className="text-indigo-600">직접 해결 표시됨</span>
                        ) : item.latestCorrect === true ? (
                          <span className="text-emerald-600">
                            최근 풀이 정답
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId(expanded ? null : q.id)
                          }
                          className="btn-secondary"
                        >
                          {expanded ? "접기" : "다시 풀기 · 해설"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleManualResolved(item)}
                          disabled={togglingId === q.id}
                          className={
                            item.manualResolved ? "btn-secondary" : "btn-primary"
                          }
                        >
                          {togglingId === q.id
                            ? "저장 중..."
                            : item.manualResolved
                              ? "해결 표시 해제"
                              : "해결됨으로 표시"}
                        </button>
                      </div>
                    </div>

                    {expanded ? (
                      <div className="border-t border-slate-100 bg-slate-50/70 p-4">
                        <p className="mb-3 text-xs text-slate-500">
                          정답·해설은 기본으로 가려져 있습니다. 보기를 선택해 다시
                          풀면 정오답과 해설이 바로 표시되고, 해설만 먼저 보려면
                          &lsquo;정답·해설 보기&rsquo;를 누르세요.
                        </p>
                        <QuestionCard
                          question={q}
                          numberLabel={`문항 ${q.question_no}`}
                          subjectLabel={subject}
                          explanation={item.explanation}
                          selectedIndex={selected}
                          showResult={showAnswer}
                          showExplanation={showAnswer}
                          locked={selected !== null}
                          onSelect={(idx) =>
                            void handleExpandedSelect(item, idx)
                          }
                          className="rounded-xl border border-slate-200 bg-white p-4"
                        />
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => toggleListReveal(q.id)}
                            className="btn-secondary !min-h-[40px] !px-3.5 !py-2 text-xs"
                          >
                            {selected !== null
                              ? "↺ 다시 가리기 · 다시 풀기"
                              : revealedNow
                                ? "🙈 다시 가리기"
                                : "👁 정답·해설 보기"}
                          </button>
                          {selected === null ? (
                            <span className="text-[11px] text-slate-500">
                              보기를 선택해 다시 풀면 정오답과 해설이 바로 표시됩니다.
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
