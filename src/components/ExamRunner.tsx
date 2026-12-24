"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Exam, ExplanationLite, Question, Standard } from "@/lib/types";
import {
  SUBJECTS_2027,
  SUBJECTS_LEGACY,
  subjectForQuestion,
  standardLabel,
  standardShortLabel,
} from "@/lib/types";
import { formatSeconds } from "@/lib/format";
import { makeSessionId, recordAttempt, recordAttempts } from "@/lib/attempts";
import { setReviewBookmark } from "@/lib/bookmarks";
import QuestionCard from "./QuestionCard";
import OmrGrid, { type OmrStatus } from "./OmrGrid";

type Mode = "study" | "mock";

interface ExamRunnerProps {
  exam: Exam;
  questions: Question[];
  explanations: Record<string, ExplanationLite>;
  userId: string;
  initialMode: Mode;
  initialStudyAnswers?: Record<string, number>;
  initialQuestionNo?: number;
  /** '다시 볼 문제'로 체크돼 있는 문항 ID 목록 */
  initialBookmarkIds?: string[];
  /** 뒤로가기 링크 (출처 페이지로 복귀) */
  backHref?: string;
  backLabel?: string;
}

interface SubjectResult {
  subject: string;
  total: number;
  correct: number;
  unanswered: number;
  score: number;
  failed: boolean;
}

export default function ExamRunner({
  exam,
  questions,
  explanations,
  userId,
  initialMode,
  initialStudyAnswers = {},
  initialQuestionNo,
  initialBookmarkIds = [],
  backHref = "/",
  backLabel = "← 대시보드",
}: ExamRunnerProps) {
  const total = questions.length;
  const totalTime = Math.max(1, exam.time_limit_minutes) * 60;

  const initialIdx = useMemo(() => {
    // ?q=문항번호 로 진입하면 그 문항으로 바로 이동 (유사 문제 뱃지 링크)
    if (initialQuestionNo !== undefined) {
      const target = questions.findIndex(
        (q) => q.question_no === initialQuestionNo
      );
      if (target !== -1) return target;
    }
    if (initialMode !== "study") return 0;
    const firstUnanswered = questions.findIndex(
      (q) => initialStudyAnswers[q.id] === undefined
    );
    return firstUnanswered === -1 ? 0 : firstUnanswered;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [mode, setMode] = useState<Mode>(initialMode);
  const [currentIdx, setCurrentIdx] = useState(initialIdx);
  const [warning, setWarning] = useState<string | null>(null);

  // 학습 모드: 문항별 선택 (답변 완료 = 잠금, 새로고침 시 DB 최신 기록 복원)
  const [studyAnswers, setStudyAnswers] = useState<Record<string, number>>(
    initialStudyAnswers
  );

  // 실전 모드
  const [mockAnswers, setMockAnswers] = useState<Record<string, number>>({});
  const [mockSubmitted, setMockSubmitted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(totalTime);
  const [omrOpen, setOmrOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resultTab, setResultTab] = useState<"wrong" | "all">("wrong");
  const mockSessionRef = useRef<string>(makeSessionId());
  // 타이머 종료 시각(ms). 탭이 백그라운드로 가도 실제 남은 시간이 정확하도록 계산한다.
  const endAtRef = useRef<number | null>(null);
  // 같은 문항에 대한 중복 선택/기록 요청 방지
  const studySavingRef = useRef<Set<string>>(new Set());

  // ── '다시 볼 문제' 체크 (bookmarks.kind = 'bookmark') ────────
  // 화면에는 즉시 반영(낙관적 업데이트)하고, 저장 실패 시 되돌림
  const bookmarksRef = useRef<Set<string>>(new Set(initialBookmarkIds));
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(
    () => new Set(initialBookmarkIds)
  );
  const bookmarkSavingRef = useRef<Set<string>>(new Set());

  const applyBookmarkLocally = useCallback((questionId: string, on: boolean) => {
    const next = new Set(bookmarksRef.current);
    if (on) next.add(questionId);
    else next.delete(questionId);
    bookmarksRef.current = next;
    setBookmarkedIds(next);
  }, []);

  const toggleBookmark = useCallback(
    async (questionId: string) => {
      if (bookmarkSavingRef.current.has(questionId)) return;
      bookmarkSavingRef.current.add(questionId);
      const wasOn = bookmarksRef.current.has(questionId);
      const next = !wasOn;
      setWarning(null);
      applyBookmarkLocally(questionId, next);
      try {
        const { error } = await setReviewBookmark(userId, questionId, next);
        if (error) {
          applyBookmarkLocally(questionId, wasOn);
          setWarning(`다시 볼 문제 저장에 실패했습니다: ${error}`);
        }
      } finally {
        bookmarkSavingRef.current.delete(questionId);
      }
    },
    [userId, applyBookmarkLocally]
  );

  const current = questions[currentIdx] ?? questions[0];

  // ── 타이머 ───────────────────────────────────────────────
  useEffect(() => {
    if (mode !== "mock" || mockSubmitted) {
      endAtRef.current = null;
      return;
    }
    if (endAtRef.current === null) {
      endAtRef.current = Date.now() + timeLeft * 1000;
    }
    const tick = () => {
      if (endAtRef.current === null) return;
      const remain = Math.max(
        0,
        Math.ceil((endAtRef.current - Date.now()) / 1000)
      );
      setTimeLeft(remain);
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, mockSubmitted]);

  // ── 학습 모드: 선택 즉시 정오답 + 기록 ────────────────────
  const handleStudySelect = useCallback(
    async (question: Question, index: number) => {
      if (
        studyAnswers[question.id] !== undefined ||
        studySavingRef.current.has(question.id)
      ) {
        return;
      }
      studySavingRef.current.add(question.id);
      setStudyAnswers((prev) => ({ ...prev, [question.id]: index }));
      try {
        const isCorrect = index === question.answer_index;
        const { error } = await recordAttempt({
          userId,
          questionId: question.id,
          examId: exam.id,
          mode: "study",
          selectedIndex: index,
          isCorrect,
        });
        if (error) setWarning(`풀이 기록 저장에 실패했습니다: ${error}`);
      } finally {
        studySavingRef.current.delete(question.id);
      }
    },
    [studyAnswers, userId, exam.id]
  );

  // ── 실전 모드: 선택 ──────────────────────────────────────
  const handleMockSelect = useCallback(
    (questionId: string, index: number) => {
      if (mockSubmitted) return;
      setMockAnswers((prev) => ({ ...prev, [questionId]: index }));
    },
    [mockSubmitted]
  );

  const answeredCount = useMemo(
    () => questions.filter((q) => mockAnswers[q.id] !== undefined).length,
    [questions, mockAnswers]
  );

  // ── 실전 모드: 제출 ──────────────────────────────────────
  const submitMock = useCallback(async () => {
    if (mockSubmitted || submitting) return;
    setConfirmOpen(false);
    setOmrOpen(false);
    setSubmitting(true);

    const rows = questions
      .filter((q) => mockAnswers[q.id] !== undefined)
      .map((q) => ({
        userId,
        questionId: q.id,
        examId: exam.id,
        mode: "mock" as const,
        selectedIndex: mockAnswers[q.id],
        isCorrect: mockAnswers[q.id] === q.answer_index,
        sessionId: mockSessionRef.current,
      }));

    const { error } = await recordAttempts(rows);
    if (error) setWarning(`풀이 기록 저장에 실패했습니다: ${error}`);

    setSubmitting(false);
    setMockSubmitted(true);
    setResultTab("wrong");
  }, [mockSubmitted, submitting, questions, mockAnswers, userId, exam.id]);

  const submitRef = useRef<() => void>(() => {});
  useEffect(() => {
    submitRef.current = () => void submitMock();
  }, [submitMock]);

  // 시간 종료 시 자동 제출
  useEffect(() => {
    if (mode === "mock" && !mockSubmitted && timeLeft <= 0 && !submitting) {
      submitRef.current();
    }
  }, [mode, mockSubmitted, timeLeft, submitting]);

  function resetMock() {
    setMockAnswers({});
    setMockSubmitted(false);
    setTimeLeft(totalTime);
    endAtRef.current = null;
    setCurrentIdx(0);
    setOmrOpen(false);
    setConfirmOpen(false);
    mockSessionRef.current = makeSessionId();
  }

  function switchMode(next: Mode) {
    if (next === mode) return;
    if (submitting) return;
    if (mode === "mock" && !mockSubmitted) {
      const answered = Object.keys(mockAnswers).length;
      if (
        answered > 0 &&
        !window.confirm(
          "실전 모드에서 선택한 답안이 사라집니다. 모드를 바꿀까요?"
        )
      ) {
        return;
      }
      resetMock();
    }
    if (next === "mock" && mockSubmitted) resetMock();
    setCurrentIdx(0);
    setMode(next);
  }

  // ── 채점 결과 계산 ────────────────────────────────────────
  const result = useMemo(() => {
    if (!mockSubmitted) return null;
    const bySubject = new Map<
      string,
      { subject: string; total: number; correct: number; unanswered: number }
    >();

    for (const q of questions) {
      const subject = subjectForQuestion(q, exam.standard);
      const entry =
        bySubject.get(subject) ?? {
          subject,
          total: 0,
          correct: 0,
          unanswered: 0,
        };
      entry.total += 1;
      const selected = mockAnswers[q.id];
      if (selected === undefined) entry.unanswered += 1;
      else if (selected === q.answer_index) entry.correct += 1;
      bySubject.set(subject, entry);
    }

    const order: readonly string[] =
      exam.standard === "2027" ? SUBJECTS_2027 : SUBJECTS_LEGACY;
    const subjectResults: SubjectResult[] = Array.from(bySubject.values())
      .map((s) => {
        const raw = s.total > 0 ? (s.correct / s.total) * 100 : 0;
        return {
          ...s,
          score: Math.round(raw * 10) / 10,
          failed: s.total > 0 && raw < 40,
        };
      })
      .sort((a, b) => {
        const ia = order.indexOf(a.subject);
        const ib = order.indexOf(b.subject);
        return (
          (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib)
        );
      });

    const avg =
      subjectResults.length > 0
        ? Math.round(
            (subjectResults.reduce((acc, s) => acc + s.score, 0) /
              subjectResults.length) *
              10
          ) / 10
        : 0;
    const passed =
      subjectResults.length > 0 &&
      subjectResults.every((s) => !s.failed) &&
      avg >= 60;

    const correctCount = questions.filter(
      (q) => mockAnswers[q.id] === q.answer_index
    ).length;

    return {
      subjectResults,
      avg,
      passed,
      correctCount,
      answeredCount,
      total,
    };
  }, [mockSubmitted, questions, exam.standard, mockAnswers, answeredCount, total]);

  const studyStatuses: OmrStatus[] = questions.map((q) => {
    const sel = studyAnswers[q.id];
    if (sel === undefined) return "none";
    return sel === q.answer_index ? "correct" : "wrong";
  });

  const mockStatuses: OmrStatus[] = questions.map((q) =>
    mockAnswers[q.id] === undefined ? "none" : "answered"
  );

  const numberLabels = questions.map((q) => String(q.question_no));
  const unansweredCount = total - answeredCount;
  const bookmarkFlags = questions.map((q) => bookmarkedIds.has(q.id));

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-5 sm:py-8">
      {/* 시험 헤더 + 모드 전환 */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={backHref}
              className="text-sm font-medium text-slate-500 hover:text-slate-700"
            >
              {backLabel}
            </Link>
            <span
              className={`chip ${
                exam.standard === "2027"
                  ? "bg-cyan-50 text-cyan-700"
                  : "bg-violet-50 text-violet-700"
              }`}
            >
              {standardShortLabel(exam.standard)}
            </span>
            <span className="text-xs text-slate-400">
              {standardLabel(exam.standard)}
            </span>
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
            {exam.title}
          </h1>
        </div>

        <div className="flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => switchMode("study")}
            className={`min-h-[40px] rounded-lg px-3.5 text-sm font-semibold transition ${
              mode === "study"
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            학습 모드
          </button>
          <button
            type="button"
            onClick={() => switchMode("mock")}
            className={`min-h-[40px] rounded-lg px-3.5 text-sm font-semibold transition ${
              mode === "mock"
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            실전 모드
          </button>
        </div>
      </div>

      {warning ? (
        <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {warning}
        </div>
      ) : null}

      {total === 0 ? (
        <div className="card p-6 text-center text-sm text-slate-500">
          이 회차에는 아직 문항이 없습니다. 데이터 임포트 페이지에서 문항을
          올려 보세요.
        </div>
      ) : mode === "study" ? (
        // ───────────────────────────────────────── 학습 모드
        <div className="space-y-4">
          {current ? (
            <QuestionCard
              key={current.id}
              question={current}
              numberLabel={`문항 ${current.question_no}`}
              subjectLabel={subjectForQuestion(current, exam.standard)}
              explanation={explanations[current.id] ?? null}
              selectedIndex={studyAnswers[current.id] ?? null}
              showResult={studyAnswers[current.id] !== undefined}
              locked={studyAnswers[current.id] !== undefined}
              onSelect={(idx) => void handleStudySelect(current, idx)}
              bookmarked={bookmarkedIds.has(current.id)}
              onToggleBookmark={() => void toggleBookmark(current.id)}
            />
          ) : null}

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              disabled={currentIdx === 0}
              className="btn-secondary flex-1 sm:flex-none sm:px-6"
            >
              ← 이전 문항
            </button>
            <span className="text-sm font-medium text-slate-500">
              {currentIdx + 1} / {total}
            </span>
            <button
              type="button"
              onClick={() => setCurrentIdx((i) => Math.min(total - 1, i + 1))}
              disabled={currentIdx >= total - 1}
              className="btn-primary flex-1 sm:flex-none sm:px-6"
            >
              다음 문항 →
            </button>
          </div>

          <div className="card p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-700">
                문항 이동
              </span>
              <span className="text-xs text-slate-500">
                맞힌 문항 {studyStatuses.filter((s) => s === "correct").length} · 틀린
                문항 {studyStatuses.filter((s) => s === "wrong").length} / 총 {total}
              </span>
            </div>
            <OmrGrid
              statuses={studyStatuses}
              currentIndex={currentIdx}
              onJump={setCurrentIdx}
              numberLabels={numberLabels}
              bookmarked={bookmarkFlags}
            />
            <p className="mt-2 text-[11px] text-slate-400">
              초록 = 정답 · 빨강 = 오답 · 회색 = 미풀이 · 주황 점 = 다시 볼 문제. 보기를
              고르면 즉시 정오답과 해설이 표시되고 풀이 기록이 저장됩니다.
            </p>
          </div>
        </div>
      ) : mockSubmitted && result ? (
        // ───────────────────────────────────────── 실전 모드 결과
        <div className="space-y-5">
          <div
            className={`card p-5 sm:p-6 ${
              result.passed
                ? "border-emerald-200 bg-emerald-50/60"
                : "border-rose-200 bg-rose-50/60"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {exam.title} · 실전 모드 채점 결과
                </p>
                <h2
                  className={`mt-1 text-2xl font-extrabold sm:text-3xl ${
                    result.passed ? "text-emerald-700" : "text-rose-700"
                  }`}
                >
                  {result.passed ? "합격 🎉" : "불합격"}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  평균 <b>{result.avg}점</b> · 맞힌 문항{" "}
                  <b>
                    {result.correctCount}/{result.total}
                  </b>{" "}
                  (답한 문항 {result.answeredCount})
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {result.subjectResults.map((s) => (
                  <div
                    key={s.subject}
                    className={`rounded-xl border px-3 py-2 ${
                      s.failed
                        ? "border-rose-300 bg-white"
                        : "border-emerald-200 bg-white"
                    }`}
                  >
                    <div className="text-[11px] font-semibold text-slate-500">
                      {s.subject}
                    </div>
                    <div className="mt-0.5 flex items-baseline gap-1.5">
                      <span
                        className={`text-xl font-extrabold ${
                          s.failed ? "text-rose-600" : "text-emerald-700"
                        }`}
                      >
                        {s.score}점
                      </span>
                      {s.failed ? (
                        <span className="chip bg-rose-100 !px-2 !py-0.5 text-[10px] text-rose-700">
                          과락
                        </span>
                      ) : null}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      정답 {s.correct}/{s.total}
                      {s.unanswered > 0 ? ` · 미답 ${s.unanswered}` : ""}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              합격 기준: 모든 과목 40점 이상(과락 없음) 그리고 평균 60점 이상.
              미답 문항은 오답으로 계산됩니다.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={resetMock}
                className="btn-primary"
              >
                🔄 같은 회차 다시 풀기
              </button>
              <Link href="/wrong" className="btn-secondary">
                📕 오답노트로
              </Link>
              <Link href="/" className="btn-secondary">
                🏠 대시보드로
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setResultTab("wrong")}
              className={`min-h-[42px] rounded-xl px-4 text-sm font-semibold ${
                resultTab === "wrong"
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600"
              }`}
            >
              틀린 문항 (
              {questions.filter((q) => mockAnswers[q.id] !== q.answer_index)
                .length}
              )
            </button>
            <button
              type="button"
              onClick={() => setResultTab("all")}
              className={`min-h-[42px] rounded-xl px-4 text-sm font-semibold ${
                resultTab === "all"
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600"
              }`}
            >
              전체 문항 ({total})
            </button>
          </div>

          <div className="space-y-4">
            {questions
              .filter((q) =>
                resultTab === "all"
                  ? true
                  : mockAnswers[q.id] !== q.answer_index
              )
              .map((q) => (
                <QuestionCard
                  key={q.id}
                  question={q}
                  numberLabel={`문항 ${q.question_no}`}
                  subjectLabel={subjectForQuestion(q, exam.standard)}
                  explanation={explanations[q.id] ?? null}
                  selectedIndex={mockAnswers[q.id] ?? null}
                  showResult
                  locked
                  bookmarked={bookmarkedIds.has(q.id)}
                  onToggleBookmark={() => void toggleBookmark(q.id)}
                />
              ))}
            {resultTab === "wrong" &&
            questions.every((q) => mockAnswers[q.id] === q.answer_index) ? (
              <div className="card p-6 text-center text-sm font-medium text-emerald-700">
                틀린 문항이 없습니다! 완벽해요 🎉
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        // ───────────────────────────────────────── 실전 모드 풀이
        <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
          <div className="min-w-0">
            {/* 모바일 상단 바 */}
            <div className="sticky top-14 z-20 -mx-4 mb-3 flex items-center justify-between gap-2 border-y border-slate-200 bg-white/95 px-4 py-2 backdrop-blur lg:hidden">
              <div className="flex items-center gap-2">
                <span
                  className={`font-mono text-lg font-bold ${
                    timeLeft < 300 ? "text-rose-600" : "text-slate-900"
                  }`}
                >
                  ⏱ {formatSeconds(timeLeft)}
                </span>
                <span className="text-xs text-slate-500">
                  답 {answeredCount}/{total}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOmrOpen(true)}
                  className="btn-secondary !min-h-[40px] !px-3 !py-1.5 text-xs"
                >
                  OMR
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  disabled={submitting}
                  className="btn-primary !min-h-[40px] !px-3 !py-1.5 text-xs"
                >
                  제출
                </button>
              </div>
            </div>

            {current ? (
              <QuestionCard
                key={current.id}
                question={current}
                numberLabel={`문항 ${current.question_no}`}
                subjectLabel={subjectForQuestion(current, exam.standard)}
                explanation={explanations[current.id] ?? null}
                selectedIndex={mockAnswers[current.id] ?? null}
                showResult={false}
                showExplanation={false}
                locked={false}
                onSelect={(idx) => handleMockSelect(current.id, idx)}
              />
            ) : null}

            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                disabled={currentIdx === 0}
                className="btn-secondary flex-1 sm:flex-none sm:px-6"
              >
                ← 이전
              </button>
              <span className="text-sm font-medium text-slate-500">
                {currentIdx + 1} / {total}
              </span>
              {currentIdx < total - 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setCurrentIdx((i) => Math.min(total - 1, i + 1))
                  }
                  className="btn-primary flex-1 sm:flex-none sm:px-6"
                >
                  다음 →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  disabled={submitting}
                  className="btn-primary flex-1 sm:flex-none sm:px-6"
                >
                  제출하기
                </button>
              )}
            </div>
          </div>

          {/* 데스크톱 사이드바 */}
          <aside className="hidden lg:block">
            <div className="card sticky top-20 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-600">
                  남은 시간
                </span>
                <span
                  className={`font-mono text-2xl font-bold ${
                    timeLeft < 300 ? "text-rose-600" : "text-slate-900"
                  }`}
                >
                  {formatSeconds(timeLeft)}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-500">
                답한 문항 {answeredCount} / {total}
                {unansweredCount > 0 ? ` · 미답 ${unansweredCount}` : ""}
              </div>
              <div className="my-4 h-px bg-slate-200" />
              <div className="mb-2 text-sm font-semibold text-slate-600">
                OMR 문항 이동
              </div>
              <OmrGrid
                statuses={mockStatuses}
                currentIndex={currentIdx}
                onJump={setCurrentIdx}
                numberLabels={numberLabels}
                bookmarked={bookmarkFlags}
              />
              <p className="mt-2 text-[11px] text-slate-400">
                파랑 = 답한 문항 · 회색 = 미답 · 주황 점 = 다시 볼 문제. 시간이 끝나면
                자동 제출됩니다.
              </p>
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                disabled={submitting}
                className="btn-primary mt-4 w-full"
              >
                제출하고 채점하기
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* 모바일 OMR 모달 */}
      {omrOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4"
          onClick={() => setOmrOpen(false)}
        >
          <div
            className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                OMR 문항 이동
              </h2>
              <button
                type="button"
                onClick={() => setOmrOpen(false)}
                className="btn-ghost !min-h-[40px] !px-3"
              >
                닫기
              </button>
            </div>
            <OmrGrid
              statuses={mockStatuses}
              currentIndex={currentIdx}
              onJump={(i) => {
                setCurrentIdx(i);
                setOmrOpen(false);
              }}
              numberLabels={numberLabels}
              bookmarked={bookmarkFlags}
            />
            <p className="mt-2 text-[11px] text-slate-400">
              파랑 = 답한 문항 · 회색 = 미답 · 주황 점 = 다시 볼 문제
            </p>
            <button
              type="button"
              onClick={() => {
                setOmrOpen(false);
                setConfirmOpen(true);
              }}
              disabled={submitting}
              className="btn-primary mt-4 w-full"
            >
              제출하고 채점하기
            </button>
          </div>
        </div>
      ) : null}

      {/* 제출 확인 모달 */}
      {confirmOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              실전 모드를 제출할까요?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              답한 문항 {answeredCount} / {total}
              {unansweredCount > 0
                ? ` · 답하지 않은 ${unansweredCount}문항은 오답 처리됩니다.`
                : ""}
              <br />
              제출하면 채점 결과와 해설을 확인할 수 있습니다.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={submitting}
                className="btn-secondary flex-1"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => void submitMock()}
                disabled={submitting}
                className="btn-primary flex-1"
              >
                {submitting ? "제출 중..." : "제출"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
