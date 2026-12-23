import React from "react";

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong
          key={`${keyPrefix}-${index}`}
          className="font-semibold text-slate-900"
        >
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={`${keyPrefix}-${index}`}
          className="rounded bg-slate-200 px-1 py-0.5 font-mono text-[0.9em] text-slate-800"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

/**
 * 해설 텍스트용 가벼운 마크다운 렌더러.
 * **굵게**, `코드`, '-' 목록, '1.' 번호 목록, '### 제목', '---' 구분선,
 * 줄바꿈 정도만 지원한다.
 */
export default function MarkdownLite({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let bullets: string[] = [];
  let numbers: string[] = [];
  let key = 0;

  const flushBullets = () => {
    if (bullets.length === 0) return;
    blocks.push(
      <ul
        key={`ul-${key++}`}
        className="my-1.5 list-disc space-y-1 pl-5 marker:text-slate-400"
      >
        {bullets.map((b, i) => (
          <li key={i}>{renderInline(b, `li-${key}-${i}`)}</li>
        ))}
      </ul>
    );
    bullets = [];
  };

  const flushNumbers = () => {
    if (numbers.length === 0) return;
    blocks.push(
      <ol
        key={`ol-${key++}`}
        className="my-1.5 list-decimal space-y-1 pl-5 marker:text-slate-400"
      >
        {numbers.map((n, i) => (
          <li key={i}>{renderInline(n, `oli-${key}-${i}`)}</li>
        ))}
      </ol>
    );
    numbers = [];
  };

  const flushLists = () => {
    flushBullets();
    flushNumbers();
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (/^[-*]\s+/.test(trimmed)) {
      flushNumbers();
      bullets.push(trimmed.replace(/^[-*]\s+/, ""));
      continue;
    }
    if (/^\d+[.)]\s+/.test(trimmed)) {
      flushBullets();
      numbers.push(trimmed.replace(/^\d+[.)]\s+/, ""));
      continue;
    }
    flushLists();

    if (trimmed === "") {
      blocks.push(<div key={`sp-${key++}`} className="h-2" />);
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(
        <hr key={`hr-${key++}`} className="my-2 border-slate-200" />
      );
      continue;
    }

    if (/^#{1,4}\s+/.test(trimmed)) {
      blocks.push(
        <p key={`h-${key++}`} className="mt-2 font-bold text-slate-900">
          {renderInline(trimmed.replace(/^#{1,4}\s+/, ""), `h-${key}`)}
        </p>
      );
      continue;
    }

    blocks.push(
      <p key={`p-${key++}`} className="leading-relaxed">
        {renderInline(trimmed, `p-${key}`)}
      </p>
    );
  }
  flushLists();

  return (
    <div
      className={`min-w-0 max-w-full break-words [overflow-wrap:anywhere] text-[15px] text-slate-700 ${className}`}
    >
      {blocks}
    </div>
  );
}
