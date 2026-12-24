"use client";

interface BookmarkToggleButtonProps {
  bookmarked: boolean;
  onToggle: () => void;
  disabled?: boolean;
  size?: "sm" | "md";
  className?: string;
}

/**
 * '다시 볼 문제' 체크 토글 버튼.
 * 체크됨 = 주황(amber) 채움, 미체크 = 흰 바탕. 이모지 없이 텍스트만 사용.
 */
export default function BookmarkToggleButton({
  bookmarked,
  onToggle,
  disabled = false,
  size = "sm",
  className = "",
}: BookmarkToggleButtonProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={bookmarked}
      className={`inline-flex items-center justify-center whitespace-nowrap rounded-xl border font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
        size === "sm"
          ? "min-h-[36px] px-3 py-1.5 text-xs"
          : "min-h-[44px] px-4 py-2.5 text-sm"
      } ${
        bookmarked
          ? "border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100"
          : "border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50/40"
      } ${className}`}
    >
      {bookmarked ? "다시 볼 문제 해제" : "다시 볼 문제"}
    </button>
  );
}
