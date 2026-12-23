"use client";

import { useRef, useState } from "react";
import type { ExplanationLite } from "@/lib/types";
import { sourceLabel } from "@/lib/types";
import MarkdownLite from "./MarkdownLite";

interface ExplanationPanelProps {
  questionId: string;
  initialExplanation: ExplanationLite | null;
  hint?: string | null;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export default function ExplanationPanel({
  questionId,
  initialExplanation,
  hint,
}: ExplanationPanelProps) {
  const [explanation, setExplanation] = useState<ExplanationLite | null>(
    initialExplanation
  );
  const [loading, setLoading] = useState<"ai" | "prompt" | null>(null);
  const [needsManual, setNeedsManual] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");
  const [saving, setSaving] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fresh, setFresh] = useState<"ai" | "cached" | null>(null);

  // 추가 질문(Q&A) 상태
  const [showAsk, setShowAsk] = useState(false);
  const [askInput, setAskInput] = useState("");
  const [askLoading, setAskLoading] = useState<"ai" | "prompt" | null>(null);
  const [askMessages, setAskMessages] = useState<
    Array<{ role: "user" | "assistant"; content: string; model?: string | null }>
  >([]);
  const [askPrompt, setAskPrompt] = useState("");
  const [askNotice, setAskNotice] = useState<string | null>(null);
  const [askError, setAskError] = useState<string | null>(null);
  const [askCopied, setAskCopied] = useState(false);
  const [appendingIdx, setAppendingIdx] = useState<number | null>(null);
  const [appendedIdxs, setAppendedIdxs] = useState<Record<number, boolean>>(
    {}
  );
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [copiedAskIdx, setCopiedAskIdx] = useState<number | null>(null);
  const askBusyRef = useRef(false);

  async function generate(promptOnly: boolean) {
    if (loading !== null) return;
    setLoading(promptOnly ? "prompt" : "ai");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/explanations/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, promptOnly }),
      });
      const data = (await res.json()) as {
        error?: string;
        cached?: boolean;
        content?: string;
        source?: string;
        model?: string | null;
        needsManual?: boolean;
        prompt?: string;
        reason?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "해설을 불러오지 못했습니다.");
        return;
      }

      if (data.content && !data.needsManual) {
        setExplanation({
          content: data.content,
          source: data.source ?? "ai",
          model: data.model ?? null,
        });
        setNeedsManual(false);
        setFresh(data.cached ? "cached" : "ai");
        return;
      }

      setNeedsManual(true);
      setPrompt(data.prompt ?? "");
      setNotice(
        data.reason ??
          "AI 키가 설정되지 않았습니다. 아래 프롬프트를 복사해 직접 붙여넣어 저장하세요."
      );
      if (data.content) {
        setExplanation({
          content: data.content,
          source: data.source ?? "ai",
          model: data.model ?? null,
        });
      }
    } catch {
      setError("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setLoading(null);
    }
  }

  async function handleCopyPrompt() {
    if (!prompt) return;
    const ok = await copyText(prompt);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      setError("복사에 실패했습니다. 프롬프트 영역을 직접 선택해 복사해 주세요.");
    }
  }

  async function saveManual() {
    const content = pasted.trim();
    if (content.length < 5) {
      setError("해설 내용을 5자 이상 입력해 주세요.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/explanations/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, content }),
      });
      const data = (await res.json()) as {
        error?: string;
        content?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "해설 저장에 실패했습니다.");
        return;
      }
      setExplanation({
        content: data.content ?? content,
        source: "manual",
        model: null,
      });
      setNeedsManual(false);
      setShowEditor(false);
      setPasted("");
      setFresh(null);
    } catch {
      setError("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSaving(false);
    }
  }

  async function askAi(promptOnly: boolean) {
    if (askBusyRef.current || askLoading !== null) return;
    const q = askInput.trim();
    if (!promptOnly && q.length < 2) {
      setAskError("질문을 2자 이상 입력해 주세요.");
      return;
    }
    if (promptOnly && q.length === 0) {
      setAskError("질문을 입력해 주세요.");
      return;
    }

    askBusyRef.current = true;
    setAskLoading(promptOnly ? "prompt" : "ai");
    setAskError(null);
    setAskNotice(null);
    // 낙관적 UI: 질문 말풍선과 "답변 작성 중..."을 즉시 표시
    if (!promptOnly) {
      setPendingQuestion(q);
      setAskInput("");
    }

    try {
      const res = await fetch("/api/explanations/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId,
          userQuestion: q,
          explanation: explanation?.content ?? null,
          history: askMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          promptOnly,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        answer?: string;
        model?: string | null;
        needsManual?: boolean;
        prompt?: string;
        reason?: string;
      };

      if (!res.ok) {
        if (!promptOnly) {
          setPendingQuestion(null);
          setAskInput((cur) => cur || q);
        }
        setAskError(data.error ?? "질문 요청에 실패했습니다.");
        return;
      }

      if (data.answer && !data.needsManual) {
        setAskMessages((prev) => [
          ...prev,
          { role: "user", content: q },
          { role: "assistant", content: data.answer!, model: data.model ?? null },
        ]);
        setPendingQuestion(null);
        setAskPrompt("");
        return;
      }

      if (!promptOnly) {
        // 자동 답변 실패/키 없음 → 수동 프롬프트 안내로 전환하고 질문은 입력창에 돌려줌
        setPendingQuestion(null);
        setAskInput((cur) => cur || q);
      }
      setAskPrompt(data.prompt ?? "");
      setAskNotice(
        data.reason ??
          "아래 프롬프트를 복사해 Gemini·ChatGPT에 붙여넣어 질문하세요."
      );
    } catch {
      if (!promptOnly) {
        setPendingQuestion(null);
        setAskInput((cur) => cur || q);
      }
      setAskError("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      askBusyRef.current = false;
      setAskLoading(null);
    }
  }

  function clearAskThread() {
    if (askLoading !== null) return;
    setAskMessages([]);
    setAskPrompt("");
    setAskNotice(null);
    setAskError(null);
    setAppendedIdxs({});
    setCopiedAskIdx(null);
  }

  async function handleCopyAnswer(idx: number, text: string) {
    const ok = await copyText(text);
    if (ok) {
      setCopiedAskIdx(idx);
      window.setTimeout(() => {
        setCopiedAskIdx((cur) => (cur === idx ? null : cur));
      }, 2000);
    } else {
      setAskError("복사에 실패했습니다. 답변을 직접 선택해 복사해 주세요.");
    }
  }

  async function handleCopyAskPrompt() {
    if (!askPrompt) return;
    const ok = await copyText(askPrompt);
    if (ok) {
      setAskCopied(true);
      window.setTimeout(() => setAskCopied(false), 2000);
    } else {
      setAskError("복사에 실패했습니다. 프롬프트 영역을 직접 선택해 복사해 주세요.");
    }
  }

  async function appendToExplanation(msgIdx: number) {
    if (!explanation) return;
    if (appendingIdx !== null || appendedIdxs[msgIdx]) return;
    const assistantMsg = askMessages[msgIdx];
    const userMsg = askMessages[msgIdx - 1];
    if (!assistantMsg || assistantMsg.role !== "assistant") return;

    const section = [
      "",
      "---",
      userMsg?.role === "user"
        ? `**추가 질문:** ${userMsg.content}`
        : "**추가 설명**",
      assistantMsg.content,
    ].join("\n");

    const nextContent = `${explanation.content.trim()}\n${section}`;
    setAppendingIdx(msgIdx);
    setAskError(null);
    try {
      const res = await fetch("/api/explanations/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, content: nextContent }),
      });
      const data = (await res.json()) as { error?: string; content?: string };
      if (!res.ok) {
        setAskError(data.error ?? "해설에 저장하지 못했습니다.");
        return;
      }
      setExplanation({
        content: data.content ?? nextContent,
        source: "manual",
        model: null,
      });
      setAppendedIdxs((prev) => ({ ...prev, [msgIdx]: true }));
      setFresh(null);
    } catch {
      setAskError("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setAppendingIdx(null);
    }
  }

  // ── 해설이 이미 있는 경우 ────────────────────────────────
  if (explanation) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-slate-800">💡 해설</span>
          <span
            className={`chip ${
              explanation.source === "ai"
                ? "bg-violet-100 text-violet-700"
                : explanation.source === "seed"
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-indigo-100 text-indigo-700"
            }`}
          >
            {sourceLabel(explanation.source)}
          </span>
          {explanation.model ? (
            <span className="text-[11px] text-slate-400">{explanation.model}</span>
          ) : null}
          {fresh === "cached" ? (
            <span className="text-[11px] font-medium text-emerald-600">
              DB에서 즉시 로드 (0원)
            </span>
          ) : null}
          {fresh === "ai" ? (
            <span className="text-[11px] font-medium text-violet-600">
              방금 생성 → DB에 저장됨
            </span>
          ) : null}
        </div>

        <MarkdownLite text={explanation.content} />

        {explanation.source === "ai" ? (
          <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
            AI가 생성한 해설은 틀릴 수 있으니 원문·교재와 꼭 대조해 주세요.
          </p>
        ) : null}

        <div className="mt-3">
          {showEditor ? (
            <div className="space-y-2">
              <textarea
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
                rows={6}
                placeholder="새 해설을 입력하거나 붙여넣으세요."
                className="input font-mono text-sm"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void saveManual()}
                  disabled={saving}
                  className="btn-primary"
                >
                  {saving ? "저장 중..." : "해설 덮어쓰기 저장"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowEditor(false);
                    setError(null);
                  }}
                  className="btn-secondary"
                >
                  취소
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setPasted(explanation.content);
                  setShowEditor(true);
                  setShowAsk(false);
                }}
                className="text-xs font-semibold text-slate-400 underline hover:text-slate-600"
              >
                직접 수정해서 덮어쓰기
              </button>
              <span className="text-xs text-slate-300" aria-hidden="true">
                |
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowAsk((prev) => !prev);
                  setShowEditor(false);
                  setAskError(null);
                }}
                className="text-xs font-semibold text-indigo-600 underline hover:text-indigo-800"
              >
                {showAsk ? "질문 창 닫기" : "🤖 AI에게 추가 질문하기"}
              </button>
            </div>
          )}

          {showAsk ? (
            <div className="mt-3 space-y-3 rounded-xl border border-indigo-200 bg-white p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-indigo-700">
                  🤖 이 해설에 대해 추가 질문
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400">
                    기존 해설은 유지돼요
                  </span>
                  {askMessages.length > 0 ? (
                    <button
                      type="button"
                      onClick={clearAskThread}
                      disabled={askLoading !== null}
                      className="text-[11px] font-semibold text-slate-400 underline hover:text-slate-600 disabled:opacity-50"
                    >
                      대화 지우기
                    </button>
                  ) : null}
                </div>
              </div>

              {askMessages.length > 0 ? (
                <div className="space-y-2">
                  {askMessages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${
                        msg.role === "user"
                          ? "ml-6 bg-indigo-50 text-indigo-900"
                          : "mr-2 border border-slate-200 bg-slate-50 text-slate-800"
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-500">
                          {msg.role === "user" ? "내 질문" : "AI 답변"}
                          {msg.model ? ` · ${msg.model}` : ""}
                        </span>
                        {msg.role === "assistant" ? (
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => void handleCopyAnswer(idx, msg.content)}
                              className="text-[11px] font-semibold text-slate-500 underline hover:text-slate-700"
                            >
                              {copiedAskIdx === idx ? "✅ 복사됨" : "복사"}
                            </button>
                            <button
                              type="button"
                              onClick={() => void appendToExplanation(idx)}
                              disabled={
                                appendingIdx === idx || appendedIdxs[idx] === true
                              }
                              className="text-[11px] font-semibold text-indigo-600 underline hover:text-indigo-800 disabled:text-emerald-600 disabled:no-underline"
                            >
                              {appendedIdxs[idx]
                                ? "✅ 해설에 추가됨"
                                : appendingIdx === idx
                                  ? "저장 중..."
                                  : "해설에 덧붙여 저장"}
                            </button>
                          </div>
                        ) : null}
                      </div>
                      {msg.role === "assistant" ? (
                        <MarkdownLite text={msg.content} />
                      ) : (
                        <p className="break-words whitespace-pre-wrap">
                          {msg.content}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : null}

              {pendingQuestion ? (
                <div className="space-y-2" aria-live="polite">
                  <div className="ml-6 rounded-lg bg-indigo-50 px-3 py-2 text-xs leading-relaxed text-indigo-900">
                    <div className="mb-1 font-bold text-slate-500">내 질문</div>
                    <p className="break-words whitespace-pre-wrap">
                      {pendingQuestion}
                    </p>
                  </div>
                  <div className="mr-2 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
                    <span className="inline-flex gap-0.5" aria-hidden="true">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400 [animation-delay:-0.2s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400 [animation-delay:-0.1s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-400" />
                    </span>
                    답변 작성 중...
                  </div>
                </div>
              ) : null}

              <div className="space-y-2">
                <textarea
                  value={askInput}
                  onChange={(e) => setAskInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void askAi(false);
                    }
                  }}
                  rows={2}
                  placeholder="이해 안 되는 부분을 물어보세요 (예: ①번이 왜 틀렸나요? 쉽게 예시 들어줘)"
                  className="input text-sm"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void askAi(false)}
                    disabled={askLoading !== null}
                    className="btn-primary !min-h-[38px] !px-3 !py-1.5 text-xs"
                  >
                    {askLoading === "ai" ? "답변 작성 중..." : "질문하기"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void askAi(true)}
                    disabled={askLoading !== null}
                    className="btn-secondary !min-h-[38px] !px-3 !py-1.5 text-xs"
                  >
                    {askLoading === "prompt"
                      ? "생성 중..."
                      : "📋 질문 프롬프트 복사 (0원)"}
                  </button>
                </div>
              </div>

              {askNotice ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
                  {askNotice}
                </p>
              ) : null}

              {askPrompt ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-600">
                      복사용 질문 프롬프트
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyAskPrompt()}
                      className="btn-secondary !min-h-[34px] !px-2.5 !py-1 text-xs"
                    >
                      {askCopied ? "✅ 복사됨!" : "복사"}
                    </button>
                  </div>
                  <textarea
                    readOnly
                    value={askPrompt}
                    rows={7}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 p-2.5 font-mono text-xs leading-relaxed text-slate-700"
                  />
                </div>
              ) : null}

              {askError ? (
                <p className="text-xs font-medium text-rose-600">{askError}</p>
              ) : null}
            </div>
          ) : null}

          {error ? (
            <p className="mt-2 text-xs font-medium text-rose-600">{error}</p>
          ) : null}
        </div>
      </div>
    );
  }

  // ── 해설이 없는 경우 ─────────────────────────────────────
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-bold text-slate-800">💡 해설 없음</span>
        <span className="chip bg-amber-100 text-amber-700">미등록 문항</span>
      </div>

      {hint ? (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          힌트: {hint}
        </p>
      ) : null}

      <p className="mt-2 text-xs leading-relaxed text-slate-500">
        아직 이 문항의 해설이 DB에 없습니다. 무료 티어 AI(Gemini)로 한 번
        생성하면 DB에 영구 저장되어 다음부터는 <b>0원 · 즉시 로드</b>됩니다. AI
        키가 없어도 괜찮습니다 — 질문 프롬프트를 복사해 ChatGPT·Gemini에
        붙여넣고 받은 해설을 여기에 저장하면 됩니다.
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void generate(false)}
          disabled={loading !== null}
          className="btn-primary"
        >
          {loading === "ai" ? "생성 중..." : "✨ AI 해설 생성 (1회 · DB 저장)"}
        </button>
        <button
          type="button"
          onClick={() => void generate(true)}
          disabled={loading !== null}
          className="btn-secondary"
        >
          {loading === "prompt" ? "불러오는 중..." : "📋 프롬프트 복사해서 직접 저장"}
        </button>
        {!showEditor ? (
          <button
            type="button"
            onClick={() => {
              setShowEditor(true);
              setNeedsManual(false);
            }}
            className="btn-ghost"
          >
            직접 작성
          </button>
        ) : null}
      </div>

      {notice ? (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
          {notice}
        </p>
      ) : null}

      {needsManual && prompt ? (
        <div className="mt-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-600">
              AI에게 보낼 프롬프트
            </span>
            <button
              type="button"
              onClick={() => void handleCopyPrompt()}
              className="btn-secondary !min-h-[38px] !px-3 !py-1.5 text-xs"
            >
              {copied ? "✅ 복사됨!" : "📋 프롬프트 복사"}
            </button>
          </div>
          <textarea
            readOnly
            value={prompt}
            rows={9}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs leading-relaxed text-slate-700"
          />
          <p className="text-[11px] text-slate-500">
            위 프롬프트를 복사해 Gemini · ChatGPT 등에 붙여넣고, 받은 해설을
            아래에 붙여넣어 저장하세요.
          </p>
        </div>
      ) : null}

      {showEditor || needsManual ? (
        <div className="mt-3 space-y-2">
          <label className="block text-xs font-bold text-slate-600">
            해설 붙여넣기 / 직접 작성
          </label>
          <textarea
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            rows={7}
            placeholder="여기에 해설을 붙여넣으세요. **굵게**, '-' 목록 줄바꿈을 지원합니다."
            className="input text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void saveManual()}
              disabled={saving}
              className="btn-primary"
            >
              {saving ? "저장 중..." : "💾 해설 저장 (DB 영구 보관)"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowEditor(false);
                setNeedsManual(false);
                setPasted("");
              }}
              className="btn-secondary"
            >
              닫기
            </button>
          </div>
        </div>
      ) : null}

      {error ? (
        <p className="mt-2 text-xs font-medium text-rose-600">{error}</p>
      ) : null}
    </div>
  );
}
