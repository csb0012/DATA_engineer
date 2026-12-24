"use client";

import { useRef } from "react";
import type { Question } from "@/lib/types";
import { CIRCLED } from "@/lib/types";
import CodeBlock from "./CodeBlock";

interface QuestionViewProps {
  question: Question;
  numberLabel: string;
  subjectLabel: string;
  selectedIndex: number | null;
  showResult: boolean;
  locked?: boolean;
  onSelect?: (index: number) => void;
  /** 문항 상단 칩 줄 오른쪽에 함께 표시할 버튼 (예: 다시 볼 문제 토글) */
  headerAction?: React.ReactNode;
}

export default function QuestionView({
  question,
  numberLabel,
  subjectLabel,
  selectedIndex,
  showResult,
  locked = false,
  onSelect,
  headerAction,
}: QuestionViewProps) {
  const answer = question.answer_index;
  const disabled = locked || !onSelect;

  // 모바일에서 세로 스크롤 중 손가락이 보기 위에서 움직였을 때
  // 실수로 보기가 선택(터치)되는 것을 막기 위한 터치 추적
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const movedRef = useRef(false);

  function handleTouchStart(e: React.TouchEvent<HTMLButtonElement>) {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
    movedRef.current = false;
  }

  function handleTouchMove(e: React.TouchEvent<HTMLButtonElement>) {
    const t = e.touches[0];
    const start = touchStartRef.current;
    if (!t || !start) return;
    if (Math.hypot(t.clientX - start.x, t.clientY - start.y) > 10) {
      movedRef.current = true;
    }
  }

  function handleTouchEnd() {
    touchStartRef.current = null;
  }

  function handleTouchCancel() {
    touchStartRef.current = null;
    movedRef.current = false;
  }

  function handleChoiceClick(index: number) {
    if (movedRef.current) {
      // 스크롤로 판정된 터치에서 발생한 클릭은 무시
      movedRef.current = false;
      return;
    }
    onSelect?.(index);
  }

  return (
    <div className="min-w-0 max-w-full">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="chip bg-indigo-50 text-indigo-700">{numberLabel}</span>
          <span className="chip bg-slate-100 text-slate-600">{subjectLabel}</span>
        </div>
        {headerAction ? <div className="shrink-0">{headerAction}</div> : null}
      </div>

      <p className="break-words whitespace-pre-wrap text-[15px] font-semibold leading-relaxed text-slate-900 sm:text-base">
        {question.question_text}
      </p>

      {question.code_block?.startsWith("data:image/") ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={question.code_block}
          alt="문제 원본 그림"
          className="my-3 h-auto w-full max-w-md rounded-xl border border-slate-200 bg-white"
        />
      ) : question.code_block ? (
        <CodeBlock code={question.code_block} />
      ) : null}

      <div className="mt-4 space-y-2.5" role="group" aria-label="보기">
        {question.choices.map((choice, index) => {
          const isSelected = selectedIndex === index;
          const isAnswer = index === answer;

          let tone =
            "border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/50";
          if (showResult) {
            if (isAnswer) {
              tone = "border-emerald-500 bg-emerald-50 text-emerald-900";
            } else if (isSelected) {
              tone = "border-rose-500 bg-rose-50 text-rose-900";
            } else {
              tone = "border-slate-200 bg-white text-slate-500";
            }
          } else if (isSelected) {
            tone =
              "border-indigo-500 bg-indigo-50 text-indigo-900 ring-1 ring-indigo-500";
          }

          return (
            <button
              key={index}
              type="button"
              disabled={disabled}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onTouchCancel={handleTouchCancel}
              onClick={() => handleChoiceClick(index)}
              aria-pressed={isSelected}
              className={`flex min-h-[52px] w-full min-w-0 touch-pan-y items-start gap-3 rounded-xl border px-4 py-3 text-left text-[15px] leading-relaxed transition active:scale-[0.99] disabled:cursor-default ${tone}`}
            >
              <span className="mt-0.5 shrink-0 text-base font-bold">
                {CIRCLED[index]}
              </span>
              <span className="min-w-0 flex-1 break-words whitespace-pre-wrap">
                {choice}
              </span>
              {showResult && isAnswer ? (
                <span className="mt-0.5 shrink-0 text-xs font-bold text-emerald-600">
                  정답
                </span>
              ) : null}
              {showResult && isSelected && !isAnswer ? (
                <span className="mt-0.5 shrink-0 text-xs font-bold text-rose-600">
                  내 선택
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
