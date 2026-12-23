"use client";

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
}

export default function QuestionView({
  question,
  numberLabel,
  subjectLabel,
  selectedIndex,
  showResult,
  locked = false,
  onSelect,
}: QuestionViewProps) {
  const answer = question.answer_index;
  const disabled = locked || !onSelect;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="chip bg-indigo-50 text-indigo-700">{numberLabel}</span>
        <span className="chip bg-slate-100 text-slate-600">{subjectLabel}</span>
      </div>

      <p className="whitespace-pre-wrap text-[15px] font-semibold leading-relaxed text-slate-900 sm:text-base">
        {question.question_text}
      </p>

      {question.code_block?.startsWith("data:image/") ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={question.code_block} alt="문제 원본 그림" className="my-3 w-full max-w-md rounded-xl border border-slate-200 bg-white" />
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
              onClick={() => onSelect?.(index)}
              aria-pressed={isSelected}
              className={`flex min-h-[52px] w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-[15px] leading-relaxed transition active:scale-[0.99] disabled:cursor-default ${tone}`}
            >
              <span className="mt-0.5 shrink-0 text-base font-bold">
                {CIRCLED[index]}
              </span>
              <span className="flex-1 whitespace-pre-wrap">{choice}</span>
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
