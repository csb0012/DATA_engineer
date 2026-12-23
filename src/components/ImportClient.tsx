"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { todayStamp } from "@/lib/format";
import {
  EXAMPLE_IMPORT_JSON,
  validateAndNormalize,
} from "@/lib/import-format";

function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function ImportClient({ userId }: { userId: string }) {
  const [rawText, setRawText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageTone, setMessageTone] = useState<"ok" | "error">("ok");
  const [overwriteExplanations, setOverwriteExplanations] = useState(false);
  const [result, setResult] = useState<{
    exams: number;
    questions: number;
    explanations: number;
  } | null>(null);

  // 큰 JSON을 붙여넣고 수정할 때 입력이 끊기지 않도록 검증은 지연 계산
  const deferredRawText = useDeferredValue(rawText);
  const analyzing = rawText !== deferredRawText;

  const analysis = useMemo(() => {
    if (!deferredRawText.trim()) {
      return {
        data: null,
        errors: [] as string[],
        warnings: [] as string[],
        summary: { exams: 0, questions: 0, explanations: 0 },
        parseError: null as string | null,
      };
    }
    try {
      const parsed: unknown = JSON.parse(deferredRawText);
      const res = validateAndNormalize(parsed);
      return { ...res, parseError: null };
    } catch (e) {
      return {
        data: null,
        errors: [] as string[],
        warnings: [] as string[],
        summary: { exams: 0, questions: 0, explanations: 0 },
        parseError:
          "JSON 파싱 오류: " + (e instanceof Error ? e.message : "알 수 없는 오류"),
      };
    }
  }, [deferredRawText]);

  const hasErrors =
    analysis.parseError !== null || analysis.errors.length > 0;

  async function handleFileChange(file: File | null) {
    if (!file) return;
    setFileName(file.name);
    setResult(null);
    setMessage(null);
    try {
      const text = await file.text();
      setRawText(text);
    } catch {
      setMessageTone("error");
      setMessage("파일을 읽지 못했습니다.");
    }
  }

  async function handleImport() {
    if (busy || !analysis.data || hasErrors) return;
    const supabase = createClient();
    if (!supabase) {
      setMessageTone("error");
      setMessage("Supabase 환경변수가 설정되지 않았습니다.");
      return;
    }

    setBusy(true);
    setMessage(null);
    setResult(null);

    const data = analysis.data;
    try {
      if (data.exams.length > 0) {
        const { error } = await supabase
          .from("exams")
          .upsert(data.exams, { onConflict: "id" });
        if (error) throw new Error(`exams 저장 실패: ${error.message}`);
      }

      if (data.questions.length > 0) {
        const { error } = await supabase
          .from("questions")
          .upsert(data.questions, { onConflict: "id" });
        if (error) throw new Error(`questions 저장 실패: ${error.message}`);
      }

      if (data.explanations.length > 0) {
        const rows = data.explanations.map((e) => ({
          question_id: e.question_id,
          content: e.content,
          source: e.source,
          model: null,
          updated_by: userId,
        }));
        const { error } = await supabase
          .from("explanations")
          .upsert(rows, {
            onConflict: "question_id",
            ignoreDuplicates: !overwriteExplanations,
          });
        if (error) throw new Error(`explanations 저장 실패: ${error.message}`);
      }

      setResult({
        exams: data.exams.length,
        questions: data.questions.length,
        explanations: data.explanations.length,
      });
      setMessageTone("ok");
      setMessage(
        "업로드가 완료되었습니다. 대시보드에서 회차를 확인하고 바로 풀어 보세요!"
      );
    } catch (e) {
      setMessageTone("error");
      setMessage(e instanceof Error ? e.message : "업로드 중 오류가 발생했습니다.");
    } finally {
      setBusy(false);
    }
  }

  async function handleExport() {
    if (exporting) return;
    const supabase = createClient();
    if (!supabase) return;
    setExporting(true);
    setMessage(null);
    try {
      const [examsRes, questionsRes, explanationsRes] = await Promise.all([
        supabase.from("exams").select("*").order("id"),
        supabase
          .from("questions")
          .select("*")
          .order("exam_id")
          .order("question_no"),
        supabase
          .from("explanations")
          .select("question_id, content, source, model"),
      ]);
      const error =
        examsRes.error || questionsRes.error || explanationsRes.error;
      if (error) throw new Error(error.message);

      const payload = {
        exported_at: new Date().toISOString(),
        exams: examsRes.data ?? [],
        questions: questionsRes.data ?? [],
        explanations: explanationsRes.data ?? [],
      };
      downloadJson(`정처기_내보내기_${todayStamp()}.json`, payload);
      setMessageTone("ok");
      setMessage("현재 DB 데이터를 JSON 파일로 내보냈습니다.");
    } catch (e) {
      setMessageTone("error");
      setMessage(
        "내보내기에 실패했습니다: " +
          (e instanceof Error ? e.message : "알 수 없는 오류")
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-5 sm:py-8">
      <div className="mb-4">
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
          📥 데이터 임포트 / 내보내기
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-slate-500">
          내가 정리한 연습문제(JSON)를 업로드해 회차·문항·해설을 한 번에
          등록하고, 현재 DB 데이터를 JSON으로 내려받을 수 있습니다.
        </p>
      </div>

      <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800">
        ⚠️ 이 저장소는 <b>PUBLIC(공개)</b>입니다. 업로드한 데이터는 내 Supabase
        DB에만 저장되며 GitHub에는 올라가지 않습니다. 시나공 등 <b>저작권이 있는
        교재·기출 문제 원문은 개인 학습용으로만</b> 사용하고, 공개 저장소에
        커밋하지 마세요.
      </div>

      {message ? (
        <div
          className={`mb-4 rounded-xl border px-4 py-3 text-sm font-medium ${
            messageTone === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {message}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        {/* ── 업로드 ─────────────────────────────────────── */}
        <section className="card p-4 sm:p-5">
          <h2 className="text-base font-bold text-slate-900">
            1. JSON 업로드
          </h2>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="btn-secondary cursor-pointer">
              📂 JSON 파일 선택
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  // 같은 파일을 다시 선택해도 onChange 가 발생하도록 입력값을 비운다.
                  e.target.value = "";
                  void handleFileChange(file);
                }}
              />
            </label>
            {fileName ? (
              <span className="text-xs text-slate-500">{fileName}</span>
            ) : (
              <span className="text-xs text-slate-400">
                파일을 선택하거나 아래에 직접 붙여넣으세요.
              </span>
            )}
          </div>

          <textarea
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              setResult(null);
            }}
            rows={14}
            spellCheck={false}
            placeholder='{ "exams": [...], "questions": [...], "explanations": [...] }'
            className="input mt-3 font-mono text-xs leading-relaxed"
          />

          {/* 검증 결과 */}
          {rawText.trim() ? (
            <div className="mt-3 space-y-2">
              {analysis.parseError ? (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {analysis.parseError}
                </p>
              ) : null}

              {!analysis.parseError ? (
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="chip bg-slate-100 text-slate-700">
                    회차 {analysis.summary.exams}
                  </span>
                  <span className="chip bg-slate-100 text-slate-700">
                    문항 {analysis.summary.questions}
                  </span>
                  <span className="chip bg-slate-100 text-slate-700">
                    해설 {analysis.summary.explanations}
                  </span>
                  {hasErrors ? (
                    <span className="chip bg-rose-100 text-rose-700">
                      오류 {analysis.errors.length}건
                    </span>
                  ) : (
                    <span className="chip bg-emerald-100 text-emerald-700">
                      검증 통과 ✓
                    </span>
                  )}
                </div>
              ) : null}

              {analysis.errors.length > 0 ? (
                <ul className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                  {analysis.errors.map((err, i) => (
                    <li key={i}>• {err}</li>
                  ))}
                </ul>
              ) : null}

              {analysis.warnings.length > 0 ? (
                <ul className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  {analysis.warnings.map((w, i) => (
                    <li key={i}>• {w}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <label className="mt-3 flex items-start gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={overwriteExplanations}
              onChange={(e) => setOverwriteExplanations(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300"
            />
            <span>
              이미 해설이 있는 문항도 <b>덮어쓰기</b> (기본값: 꺼짐 — 기존 해설
              보호)
            </span>
          </label>

          <button
            type="button"
            onClick={() => void handleImport()}
            disabled={busy || analyzing || hasErrors || !analysis.data}
            className="btn-primary mt-4 w-full sm:w-auto sm:px-6"
          >
            {busy ? "업로드 중..." : analyzing ? "검증 중..." : "⬆️ DB에 업로드 (upsert)"}
          </button>

          {result ? (
            <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
              저장 완료 · 회차 {result.exams}개 · 문항 {result.questions}개 ·
              해설 {result.explanations}개 →{" "}
              <Link href="/" className="font-bold underline">
                대시보드에서 확인
              </Link>
            </div>
          ) : null}
        </section>

        {/* ── 도구 ───────────────────────────────────────── */}
        <div className="space-y-4">
          <section className="card p-4 sm:p-5">
            <h2 className="text-base font-bold text-slate-900">
              2. 예시 JSON · 내보내기
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              예시 파일을 내려받아 형식을 확인한 뒤 수정해서 업로드해 보세요.
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadJson("예시_임포트_형식.json", EXAMPLE_IMPORT_JSON)
                }
                className="btn-secondary"
              >
                ⬇️ 예시 JSON 다운로드
              </button>
              <button
                type="button"
                onClick={() => void handleExport()}
                disabled={exporting}
                className="btn-secondary"
              >
                {exporting ? "내보내는 중..." : "⬇️ 현재 DB 데이터 내보내기"}
              </button>
            </div>
          </section>

          <section className="card p-4 text-xs leading-relaxed text-slate-600 sm:p-5">
            <h2 className="text-base font-bold text-slate-900">
              업로드 JSON 형식
            </h2>
            <ul className="mt-2 space-y-2">
              <li>
                <b>exams</b> (선택):{" "}
                <code className="rounded bg-slate-100 px-1 font-mono">
                  id, title, standard(&quot;2027&quot; | &quot;legacy&quot;)
                </code>
                , year, round, time_limit_minutes, description, is_sample
              </li>
              <li>
                <b>questions</b>:{" "}
                <code className="rounded bg-slate-100 px-1 font-mono">
                  id, exam_id, question_no, subject, question_text, choices(4개),
                  answer_index(0~3)
                </code>
                , code_block, standard_2027_subject, explanation_hint
                <br />
                <span className="text-slate-400">
                  (0=①, 1=②, 2=③, 3=④ · standard_2027_subject를 비우면 자동
                  매핑)
                </span>
              </li>
              <li>
                <b>explanations</b> (선택):{" "}
                <code className="rounded bg-slate-100 px-1 font-mono">
                  question_id, content
                </code>
                , source
                <br />
                <span className="text-slate-400">
                  문항 객체에 explanation 문자열을 넣어도 해설로 저장됩니다.
                </span>
              </li>
            </ul>
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-slate-500">
              💡 시나공 PDF는 저장소의{" "}
              <code className="rounded bg-slate-200 px-1 font-mono">
                scripts/parse_sinagong_pdf.py
              </code>{" "}
              로 변환해 이 페이지에서 업로드할 수 있습니다. 사용법은 README.md를
              확인하세요.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
