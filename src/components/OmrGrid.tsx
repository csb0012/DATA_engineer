"use client";

export type OmrStatus = "none" | "answered" | "correct" | "wrong";

interface OmrGridProps {
  statuses: OmrStatus[];
  currentIndex: number;
  onJump: (index: number) => void;
  numberLabels?: string[];
  /** 다시 볼 문제 체크 여부 — 해당 문항 셀에 작은 주황 점 표시 */
  bookmarked?: boolean[];
}

const TONE: Record<OmrStatus, string> = {
  none: "bg-slate-100 text-slate-600 hover:bg-slate-200",
  answered: "bg-indigo-100 text-indigo-800 hover:bg-indigo-200",
  correct: "bg-emerald-100 text-emerald-800 hover:bg-emerald-200",
  wrong: "bg-rose-100 text-rose-800 hover:bg-rose-200",
};

export default function OmrGrid({
  statuses,
  currentIndex,
  onJump,
  numberLabels,
  bookmarked,
}: OmrGridProps) {
  return (
    <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-6">
      {statuses.map((status, index) => {
        const current = index === currentIndex;
        const isBookmarked = bookmarked?.[index] === true;
        const label = numberLabels?.[index] ?? String(index + 1);
        return (
          <button
            key={index}
            type="button"
            onClick={() => onJump(index)}
            aria-current={current ? "true" : undefined}
            aria-label={`${label}번${isBookmarked ? " · 다시 볼 문제" : ""}`}
            className={`relative flex min-h-[44px] items-center justify-center rounded-lg text-sm font-bold transition ${TONE[status]} ${
              current ? "ring-2 ring-indigo-500 ring-offset-1" : ""
            }`}
          >
            {label}
            {isBookmarked ? (
              <span
                aria-hidden="true"
                className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber-500 ring-1 ring-white"
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
