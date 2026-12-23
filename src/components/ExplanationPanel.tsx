"use client";

import { useState } from "react";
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

  async function generate(promptOnly: boolean) {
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
            <button
              type="button"
              onClick={() => {
                setPasted(explanation.content);
                setShowEditor(true);
              }}
              className="text-xs font-semibold text-slate-400 underline hover:text-slate-600"
            >
              직접 수정해서 덮어쓰기
            </button>
          )}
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
