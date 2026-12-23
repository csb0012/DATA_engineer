import React from "react";

const KEYWORDS = new Set([
  // C
  "auto", "break", "case", "char", "const", "continue", "default", "do",
  "double", "else", "enum", "extern", "float", "for", "goto", "if", "int",
  "long", "register", "return", "short", "signed", "sizeof", "static",
  "struct", "switch", "typedef", "union", "unsigned", "void", "volatile",
  "while", "include", "define", "printf", "scanf", "main",
  // Java
  "class", "extends", "implements", "interface", "public", "private",
  "protected", "new", "this", "super", "try", "catch", "finally", "throw",
  "throws", "import", "package", "boolean", "byte", "final", "abstract",
  "instanceof", "null", "true", "false", "String", "System", "out", "println",
  // Python
  "def", "elif", "except", "from", "global", "in", "is", "lambda", "nonlocal",
  "not", "or", "and", "pass", "raise", "with", "yield", "None", "True",
  "False", "self", "print", "len", "range", "list", "dict", "set", "tuple",
  // SQL
  "select", "where", "join", "inner", "outer", "left", "right", "on", "group",
  "by", "order", "having", "insert", "into", "values", "update", "delete",
  "create", "table", "primary", "key", "foreign", "references", "index", "as",
  "distinct", "limit", "union", "all", "between", "like", "exists", "when",
  "then", "end",
]);

const TOKEN_RE =
  /(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|--[^\n]*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`|\b\d+(?:\.\d+)?\b|[A-Za-z_]\w*)/g;

function highlight(code: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;
  let key = 0;

  while ((match = TOKEN_RE.exec(code)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(code.slice(lastIndex, match.index));
    }
    const token = match[0];
    let className = "";

    if (token.startsWith("//") || token.startsWith("/*") || token.startsWith("--")) {
      className = "text-slate-500 italic";
    } else if (token.startsWith("#")) {
      className = /^#\s*(include|define|if|ifdef|ifndef|endif|pragma|undef)\b/.test(token)
        ? "text-fuchsia-300"
        : "text-slate-500 italic";
    } else if (token.startsWith('"') || token.startsWith("'") || token.startsWith("`")) {
      className = "text-emerald-300";
    } else if (/^\d/.test(token)) {
      className = "text-amber-300";
    } else if (KEYWORDS.has(token) || KEYWORDS.has(token.toLowerCase())) {
      className = "text-sky-300 font-semibold";
    } else {
      className = "text-slate-100";
    }

    nodes.push(
      <span key={key++} className={className}>
        {token}
      </span>
    );
    lastIndex = match.index + token.length;
  }

  if (lastIndex < code.length) {
    nodes.push(code.slice(lastIndex));
  }
  return nodes;
}

export default function CodeBlock({
  code,
  className = "",
}: {
  code: string;
  className?: string;
}) {
  return (
    <div
      className={`my-3 min-w-0 max-w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-950 shadow-inner ${className}`}
    >
      <div className="flex items-center gap-1.5 border-b border-slate-800 bg-slate-900/80 px-3 py-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
        <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
        <span className="ml-1.5 font-mono text-[11px] text-slate-400">code</span>
      </div>
      <pre className="max-w-full overflow-x-auto p-4 font-mono text-[13px] leading-6 text-slate-100 sm:text-sm">
        <code>{highlight(code)}</code>
      </pre>
    </div>
  );
}
