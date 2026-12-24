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
import { setReviewBookmark } from "@/lib/bookmarks";
import {
  WRONG_CONCEPT_BRIEFS,
  conceptsForQuestion,
  type WrongConceptBrief,
} from "@/lib/wrong-concepts";
import MarkdownLite from "./MarkdownLite";
import QuestionCard from "./QuestionCard";
import BookmarkToggleButton from "./BookmarkToggleButton";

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
  /** '다시 볼 문제' 체크 여부 (bookmarks.kind = 'bookmark') */
  bookmarked: boolean;
  bookmarkedAt: string | null;
  explanation: ExplanationLite | null;
}

type StatusFilter = "all" | "wrong" | "bookmarked" | "resolved";

/** 한 번이라도 틀린 이력이 있는 문항인지 */
function hasWrongHistory(item: WrongItemInitial): boolean {
  return item.wrongCount > 0;
}

/** 틀린 이력이 있고, 해결 표시되었거나 최근 풀이가 정답인 문항 */
function isResolved(item: WrongItemInitial): boolean {
  return (
    hasWrongHistory(item) &&
    (item.manualResolved || item.latestCorrect === true)
  );
}

/** 아직 해결되지 않은 오답 문항 */
function isOpenWrong(item: WrongItemInitial): boolean {
  return hasWrongHistory(item) && !isResolved(item);
}

/** 복습 세션에 넣을 문항: 해결 안 된 오답 또는 다시 볼 문제 체크 문항 */
function needsReview(item: WrongItemInitial): boolean {
  return isOpenWrong(item) || item.bookmarked;
}

const CONCEPT_TONE: Record<string, string> = {
  "소프트웨어 설계": "bg-violet-50 text-violet-700",
  "소프트웨어 개발": "bg-sky-50 text-sky-700",
  "데이터베이스 구축": "bg-emerald-50 text-emerald-700",
  "프로그래밍 언어 활용": "bg-amber-50 text-amber-700",
  "정보시스템 구축 관리": "bg-rose-50 text-rose-700",
};

const PILL_LIMIT = 12;

function ConceptMnemonic({ brief }: { brief: WrongConceptBrief }) {
  if (!brief.mnemonic) return null;
  return (
    <div className="mt-2 rounded-lg border border-amber-100 bg-amber-50 px-2.5 py-2">
      <p className="text-[11px] font-bold text-amber-800">📌 암기 포인트</p>
      <MarkdownLite
        text={brief.mnemonic}
        className="mt-0.5 !text-xs text-amber-900"
      />
    </div>
  );
}

/** 문항별 '관련 개념' 토글 박스 — 정답·해설은 드러내지 않고 개념 요약만 보여준다. */
function RelatedConceptBox({ ids }: { ids: string[] }) {
  const briefs = ids
    .map((id) => WRONG_CONCEPT_BRIEFS[id])
    .filter((b): b is WrongConceptBrief => Boolean(b));
  if (briefs.length === 0) return null;
  return (
    <div className="mt-3 min-w-0 space-y-2">
      <p className="text-[11px] text-slate-500">
        이 문항과 연결된 개념입니다. 개념을 먼저 보고 정답·해설은 가린 채 다시
        풀어보세요.
      </p>
      {briefs.map((brief) => (
        <div
          key={brief.id}
          className="min-w-0 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`chip ${
                CONCEPT_TONE[brief.subject] ?? "bg-slate-100 text-slate-600"
              }`}
            >
              {brief.subject}
            </span>
            <span className="min-w-0 break-words text-sm font-bold text-slate-800">
              {brief.title}
            </span>
          </div>
          <p className="mt-1.5 break-words text-xs leading-relaxed text-slate-600">
            {brief.summary}
          </p>
          <ConceptMnemonic brief={brief} />
          <Link
            href={`/concepts?open=${encodeURIComponent(brief.id)}`}
            className="mt-2 inline-flex min-h-[34px] items-center rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            개념 정리에서 자세히 보기 →
          </Link>
        </div>
      ))}
    </div>
  );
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
  const [bookmarkSavingId, setBookmarkSavingId] = useState<string | null>(null);
  const savingRef = useRef<Set<string>>(new Set());
  const bookmarkSavingRef = useRef<Set<string>>(new Set());

  // 자주 틀린 개념 필터 · 문항별 관련 개념 박스
  const [conceptFilter, setConceptFilter] = useState<string | null>(null);
  const [relatedOpen, setRelatedOpen] = useState<Record<string, boolean>>({});
  const [showAllConcepts, setShowAllConcepts] = useState(false);

  // 복습 세션
  const [reviewMode, setReviewMode] = useState(false);
  const [reviewQueue, setReviewQueue] = useState<WrongItemInitial[]>([]);
  const [reviewPos, setReviewPos] = useState(0);
  const [reviewAnswers, setReviewAnswers] = useState<Record<string, number>>({});
  const [reviewRevealed, setReviewRevealed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  // 오답 이력도 없고 '다시 볼 문제' 체크도 해제된 문항은 오답노트에서 제외
  const activeItems = useMemo(
    () => items.filter((it) => hasWrongHistory(it) || it.bookmarked),
    [items]
  );

  const openCount = activeItems.filter(isOpenWrong).length;
  const resolvedCount = activeItems.filter(isResolved).length;
  const wrongHistoryCount = activeItems.filter(hasWrongHistory).length;
  const bookmarkedCount = activeItems.filter((it) => it.bookmarked).length;

  const subjectOptions = useMemo(() => {
    const set = new Set<string>();
    for (const it of activeItems) {
      set.add(subjectForQuestion(it.question, it.examStandard));
    }
    return Array.from(set);
  }, [activeItems]);

  const filtered = useMemo(() => {
    return activeItems.filter((it) => {
      const wrong = hasWrongHistory(it);
      const resolved = isResolved(it);
      if (statusFilter === "wrong" && !(wrong && !resolved)) return false;
      if (statusFilter === "bookmarked" && !it.bookmarked) return false;
      if (statusFilter === "resolved" && !resolved) return false;
      if (standardFilter !== "all" && it.examStandard !== standardFilter)
        return false;
      if (
        subjectFilter !== "all" &&
        subjectForQuestion(it.question, it.examStandard) !== subjectFilter
      )
        return false;
      if (
        conceptFilter &&
        !conceptsForQuestion(
          it.question.exam_id,
          it.question.question_no
        ).includes(conceptFilter)
      )
        return false;
      return true;
    });
  }, [activeItems, statusFilter, standardFilter, subjectFilter, conceptFilter]);

  // 자주 틀린 개념: 복습 필요(현재 틀린) 문항 기준, 없으면 오답노트 전체 기준
  const conceptBaseItems = useMemo(() => {
    const open = activeItems.filter(isOpenWrong);
    return open.length > 0 ? open : activeItems;
  }, [activeItems]);

  const conceptCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of conceptBaseItems) {
      for (const id of conceptsForQuestion(
        it.question.exam_id,
        it.question.question_no
      )) {
        map.set(id, (map.get(id) ?? 0) + 1);
      }
    }
    const list: Array<{ brief: WrongConceptBrief; count: number }> = [];
    for (const [id, count] of map.entries()) {
      const brief = WRONG_CONCEPT_BRIEFS[id];
      if (brief) list.push({ brief, count });
    }
    list.sort(
      (a, b) =>
        b.count - a.count || a.brief.title.localeCompare(b.brief.title, "ko")
    );
    return list;
  }, [conceptBaseItems]);

  const activeConcept = conceptFilter
    ? WRONG_CONCEPT_BRIEFS[conceptFilter] ?? null
    : null;
  const activeConceptCount = conceptFilter
    ? conceptCounts.find((c) => c.brief.id === conceptFilter)?.count ?? 0
    : 0;

  const visibleConcepts = useMemo(() => {
    const base = showAllConcepts
      ? conceptCounts
      : conceptCounts.slice(0, PILL_LIMIT);
    if (conceptFilter && !base.some((c) => c.brief.id === conceptFilter)) {
      const brief = WRONG_CONCEPT_BRIEFS[conceptFilter];
      if (brief) return [...base, { brief, count: activeConceptCount }];
    }
    return base;
  }, [conceptCounts, showAllConcepts, conceptFilter, activeConceptCount]);

  // '다시 풀기' 버튼이 실제로 시작할 복습 큐 (현재 필터 우선, 없으면 전체에서)
  const reviewQueuePreview = useMemo(() => {
    const inView = filtered.filter(needsReview);
    return inView.length > 0 ? inView : activeItems.filter(needsReview);
  }, [filtered, activeItems]);

  const reviewLabel =
    statusFilter === "bookmarked"
      ? `다시 볼 문제 ${reviewQueuePreview.length}문항 다시 풀기`
      : statusFilter === "wrong"
        ? `오답 ${reviewQueuePreview.length}문항 다시 풀기`
        : `복습 필요 ${reviewQueuePreview.length}문항 다시 풀기`;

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

  // '다시 볼 문제' 체크 추가/해제 — 낙관적 업데이트 후 실패 시 되돌림
  async function toggleBookmark(item: WrongItemInitial) {
    const qid = item.question.id;
    if (bookmarkSavingRef.current.has(qid)) return;
    bookmarkSavingRef.current.add(qid);
    const next = !item.bookmarked;
    setWarning(null);
    setBookmarkSavingId(qid);

    const applyBookmarked = (on: boolean) => {
      setItems((prev) =>
        prev.map((it) =>
          it.question.id === qid ? { ...it, bookmarked: on } : it
        )
      );
      setReviewQueue((prev) =>
        prev.map((it) =>
          it.question.id === qid ? { ...it, bookmarked: on } : it
        )
      );
    };
    applyBookmarked(next);

    const { error } = await setReviewBookmark(userId, qid, next);
    bookmarkSavingRef.current.delete(qid);
    setBookmarkSavingId(null);

    if (error) {
      applyBookmarked(!next);
      setWarning(`다시 볼 문제 저장에 실패했습니다: ${error}`);
      return;
    }

    // 해제된 문항이 오답 이력 없는 정답 문항이면 목록에서 깔끔하게 제거
    if (!next && !hasWrongHistory(item)) {
      setItems((prev) => prev.filter((it) => it.question.id !== qid));
    }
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
    let target = filtered.filter(needsReview);
    if (target.length === 0) target = activeItems.filter(needsReview);
    if (target.length === 0) {
      setWarning("복습할 문제가 없습니다. 모두 해결했어요! 🎉");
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
    setRelatedOpen({});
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
              복습 완료!
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {reviewQueue.length}문항 중 {correct}문항을 맞혔습니다. 맞힌 오답은
              해결됨으로 표시되고, &lsquo;다시 볼 문제&rsquo;로 체크한 문항은
              체크를 해제할 때까지 남습니다.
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
    const reviewRelatedIds = conceptsForQuestion(
      item.question.exam_id,
      item.question.question_no
    );
    const reviewRelatedOpen = relatedOpen[item.question.id] === true;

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
          <div className="flex flex-wrap items-center gap-2">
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
            <BookmarkToggleButton
              bookmarked={item.bookmarked}
              onToggle={() => void toggleBookmark(item)}
              disabled={bookmarkSavingId === item.question.id}
            />
            {reviewRelatedIds.length > 0 ? (
              <button
                type="button"
                aria-expanded={reviewRelatedOpen}
                onClick={() =>
                  setRelatedOpen((prev) => ({
                    ...prev,
                    [item.question.id]: !prev[item.question.id],
                  }))
                }
                className={`btn-secondary !min-h-[40px] !px-3.5 !py-2 text-xs ${
                  reviewRelatedOpen
                    ? "!border-indigo-300 !bg-indigo-50 !text-indigo-700"
                    : ""
                }`}
              >
                📘 관련 개념{reviewRelatedOpen ? " 접기" : ""}
              </button>
            ) : null}
          </div>
          {!answered ? (
            <span className="text-[11px] text-slate-500">
              보기를 선택해 다시 풀면 정답·해설이 바로 표시됩니다.
            </span>
          ) : null}
        </div>

        {reviewRelatedOpen && reviewRelatedIds.length > 0 ? (
          <RelatedConceptBox ids={reviewRelatedIds} />
        ) : null}

        {answered ? (
          <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-xs text-indigo-800">
            {selected === item.question.answer_index
              ? hasWrongHistory(item)
                ? "정답입니다! 이 문항은 해결됨으로 표시됩니다."
                : "정답입니다!"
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
            틀린 문제와 &lsquo;다시 볼 문제&rsquo;로 체크한 문항을 모아 다시
            풀고, 해결 상태를 관리합니다.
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
            disabled={reviewQueuePreview.length === 0}
            className="btn-primary"
          >
            🔁 {reviewLabel}
          </button>
        </div>
      </div>

      {warning ? (
        <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {warning}
        </div>
      ) : null}

      {activeItems.length === 0 ? (
        <div className="card p-8 text-center">
          <div className="text-3xl">✨</div>
          <p className="mt-2 text-sm font-medium text-slate-600">
            아직 오답이나 다시 볼 문제가 없습니다.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            문제를 풀다 틀리면 오답이 자동으로 모이고, 학습 모드에서 &lsquo;다시
            볼 문제&rsquo;를 체크하면 여기에 함께 모입니다.
          </p>
          <Link href="/" className="btn-primary mt-4">
            문제 풀러 가기
          </Link>
        </div>
      ) : (
        <>
          {/* 자주 틀린 개념 요약 */}
          {conceptCounts.length > 0 ? (
            <section className="mb-4 min-w-0 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3 sm:p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-800">
                    🎯 자주 틀린 개념
                  </h2>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                    {conceptBaseItems.length === openCount
                      ? `복습 필요 ${conceptBaseItems.length}문항`
                      : `오답노트 ${conceptBaseItems.length}문항`}
                    을 개념별로 묶었습니다. 개념을 누르면 해당 문항만 모아 보고,
                    다시 누르면 필터가 풀립니다.
                  </p>
                </div>
                {conceptFilter ? (
                  <button
                    type="button"
                    onClick={() => setConceptFilter(null)}
                    className="shrink-0 text-xs font-semibold text-indigo-600 underline"
                  >
                    개념 필터 해제
                  </button>
                ) : null}
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {visibleConcepts.map(({ brief, count }) => {
                  const active = conceptFilter === brief.id;
                  return (
                    <button
                      key={brief.id}
                      type="button"
                      aria-pressed={active}
                      title={brief.title}
                      onClick={() =>
                        setConceptFilter(active ? null : brief.id)
                      }
                      className={`inline-flex min-h-[36px] max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-indigo-500 bg-indigo-600 text-white shadow-sm"
                          : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                      }`}
                    >
                      <span className="min-w-0 break-words">
                        {brief.label}
                      </span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          active
                            ? "bg-white/25 text-white"
                            : "bg-indigo-50 text-indigo-700"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
              {conceptCounts.length > PILL_LIMIT ? (
                <button
                  type="button"
                  onClick={() => setShowAllConcepts((v) => !v)}
                  className="mt-2 text-[11px] font-semibold text-indigo-600 underline"
                >
                  {showAllConcepts
                    ? "접기"
                    : `개념 ${conceptCounts.length - PILL_LIMIT}개 더 보기`}
                </button>
              ) : null}

              {activeConcept ? (
                <div className="mt-3 min-w-0 rounded-xl border border-indigo-200 bg-white p-3.5 shadow-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`chip ${
                        CONCEPT_TONE[activeConcept.subject] ??
                        "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {activeConcept.subject}
                    </span>
                    <h3 className="min-w-0 break-words text-sm font-bold text-slate-900">
                      {activeConcept.title}
                    </h3>
                    <span className="chip bg-indigo-50 text-indigo-700">
                      {activeConceptCount}문항
                    </span>
                  </div>
                  <p className="mt-2 break-words text-xs leading-relaxed text-slate-600">
                    {activeConcept.summary}
                  </p>
                  <ConceptMnemonic brief={activeConcept} />
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <Link
                      href={`/concepts?open=${encodeURIComponent(activeConcept.id)}`}
                      className="inline-flex min-h-[36px] items-center rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                    >
                      개념 정리에서 자세히 보기 →
                    </Link>
                    <span className="text-[11px] text-slate-400">
                      문항별 정답·해설은 가려진 상태로 유지됩니다.
                    </span>
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}

          {/* 상태 필터 */}
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {(
              [
                { key: "all", label: `전체 (${activeItems.length})` },
                { key: "wrong", label: `오답만 (${wrongHistoryCount})` },
                {
                  key: "bookmarked",
                  label: `다시 볼 문제 (${bookmarkedCount})`,
                },
                { key: "resolved", label: `해결됨 (${resolvedCount})` },
              ] as Array<{ key: StatusFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                aria-pressed={statusFilter === tab.key}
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
              {statusFilter === "bookmarked"
                ? "다시 볼 문제로 체크한 문항이 없습니다."
                : statusFilter === "wrong"
                  ? "복습이 필요한 오답이 없습니다."
                  : statusFilter === "resolved"
                    ? "해결된 문항이 없습니다."
                    : "필터 조건에 맞는 문항이 없습니다."}
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => {
                const q = item.question;
                const wrong = hasWrongHistory(item);
                const resolved = isResolved(item);
                const expanded = expandedId === q.id;
                const subject = subjectForQuestion(q, item.examStandard);
                const selected = expandedAnswers[q.id] ?? null;
                const revealedNow = revealed[q.id] === true;
                const showAnswer = selected !== null || revealedNow;
                const relatedIds = conceptsForQuestion(
                  q.exam_id,
                  q.question_no
                );
                const relatedNow = relatedOpen[q.id] === true;

                return (
                  <article key={q.id} className="card overflow-hidden">
                    <div className="p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.bookmarked ? (
                          <span className="chip bg-amber-100 text-amber-800">
                            다시 볼 문제
                          </span>
                        ) : null}
                        {wrong ? (
                          <span
                            className={`chip ${
                              resolved
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {resolved ? "해결됨" : "복습 필요"}
                          </span>
                        ) : (
                          <span className="chip bg-emerald-50 text-emerald-700">
                            {item.latestCorrect === true ? "정답" : "미풀이"}
                          </span>
                        )}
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
                        {wrong ? <span>오답 {item.wrongCount}회</span> : null}
                        <span>
                          {item.lastAnsweredAt
                            ? `최근 풀이 ${formatDateTime(item.lastAnsweredAt)}`
                            : "아직 풀지 않음"}
                        </span>
                        {item.bookmarked && item.bookmarkedAt ? (
                          <span className="text-amber-700">
                            다시 볼 문제 체크 {formatDateTime(item.bookmarkedAt)}
                          </span>
                        ) : null}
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
                        <BookmarkToggleButton
                          bookmarked={item.bookmarked}
                          onToggle={() => void toggleBookmark(item)}
                          disabled={bookmarkSavingId === q.id}
                          size="md"
                        />
                        {wrong ? (
                          <button
                            type="button"
                            onClick={() => void toggleManualResolved(item)}
                            disabled={togglingId === q.id}
                            className={
                              item.manualResolved
                                ? "btn-secondary"
                                : "btn-primary"
                            }
                          >
                            {togglingId === q.id
                              ? "저장 중..."
                              : item.manualResolved
                                ? "해결 표시 해제"
                                : "해결됨으로 표시"}
                          </button>
                        ) : null}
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
                        <div className="mt-3 flex flex-wrap items-center gap-2">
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
                          {relatedIds.length > 0 ? (
                            <button
                              type="button"
                              aria-expanded={relatedNow}
                              onClick={() =>
                                setRelatedOpen((prev) => ({
                                  ...prev,
                                  [q.id]: !prev[q.id],
                                }))
                              }
                              className={`btn-secondary !min-h-[40px] !px-3.5 !py-2 text-xs ${
                                relatedNow
                                  ? "!border-indigo-300 !bg-indigo-50 !text-indigo-700"
                                  : ""
                              }`}
                            >
                              📘 관련 개념{relatedNow ? " 접기" : ""}
                            </button>
                          ) : null}
                          {selected === null ? (
                            <span className="text-[11px] text-slate-500">
                              보기를 선택해 다시 풀면 정오답과 해설이 바로 표시됩니다.
                            </span>
                          ) : null}
                        </div>
                        {relatedNow && relatedIds.length > 0 ? (
                          <RelatedConceptBox ids={relatedIds} />
                        ) : null}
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
