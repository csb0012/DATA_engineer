"use client";

import type { ExplanationLite, Question } from "@/lib/types";
import { CIRCLED } from "@/lib/types";
import QuestionView from "./QuestionView";
import ExplanationPanel from "./ExplanationPanel";
import BookmarkToggleButton from "./BookmarkToggleButton";

interface QuestionCardProps {
  question: Question;
  numberLabel: string;
  subjectLabel: string;
  explanation: ExplanationLite | null;
  selectedIndex: number | null;
  showResult: boolean;
  showExplanation?: boolean;
  locked?: boolean;
  onSelect?: (index: number) => void;
  className?: string;
  /** '다시 볼 문제' 체크 상태. onToggleBookmark와 함께 넘기면 문항 상단에 토글 버튼 표시 */
  bookmarked?: boolean;
  onToggleBookmark?: () => void;
  bookmarkDisabled?: boolean;
}

export default function QuestionCard({
  question,
  numberLabel,
  subjectLabel,
  explanation,
  selectedIndex,
  showResult,
  showExplanation,
  locked = false,
  onSelect,
  className,
  bookmarked = false,
  onToggleBookmark,
  bookmarkDisabled = false,
}: QuestionCardProps) {
  const isCorrect =
    selectedIndex !== null && selectedIndex === question.answer_index;
  const revealExplanation = showExplanation ?? showResult;

  return (
    <div
      className={`min-w-0 max-w-full ${className ?? "card p-4 sm:p-6"}`}
    >
      <QuestionView
        question={question}
        numberLabel={numberLabel}
        subjectLabel={subjectLabel}
        selectedIndex={selectedIndex}
        showResult={showResult}
        locked={locked}
        onSelect={onSelect}
        headerAction={
          onToggleBookmark ? (
            <BookmarkToggleButton
              bookmarked={bookmarked}
              onToggle={onToggleBookmark}
              disabled={bookmarkDisabled}
            />
          ) : undefined
        }
      />

      {showResult && selectedIndex !== null ? (
        <div
          className={`mt-4 rounded-xl border px-4 py-3 text-sm font-semibold ${
            isCorrect
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {isCorrect
            ? "정답입니다! 🎉"
            : `오답입니다. 정답은 ${CIRCLED[question.answer_index]} 입니다.`}
        </div>
      ) : null}

      {showResult && selectedIndex === null ? (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          답을 선택하지 않았습니다. 정답은 {CIRCLED[question.answer_index]} 입니다.
        </div>
      ) : null}

      {revealExplanation ? (
        <div className="mt-4">
          <ExplanationPanel
            key={`${question.id}:${explanation?.updated_at ?? explanation?.content?.length ?? 0}`}
            questionId={question.id}
            initialExplanation={explanation}
            hint={question.explanation_hint}
          />
        </div>
      ) : null}
    </div>
  );
}
