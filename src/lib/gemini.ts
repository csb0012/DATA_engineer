export const GEMINI_MODELS = [
  "gemini-3.8-flash",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
] as const;

export interface GeminiResult {
  ok: boolean;
  text?: string;
  model?: string;
  status?: number;
  errorDetail?: string;
}

/**
 * Gemini 무료 모델들을 순서대로 시도합니다.
 * 503(혼잡)·429(요청 제한)·404(모델 없음)일 경우 다음 모델로 자동 폴백합니다.
 */
export async function generateWithGeminiFallback(
  apiKey: string,
  prompt: string,
  options: { temperature?: number; maxOutputTokens?: number } = {}
): Promise<GeminiResult> {
  const { temperature = 0.25, maxOutputTokens = 1536 } = options;

  let lastStatus: number | undefined;
  let lastDetail = "";

  for (const model of GEMINI_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature, maxOutputTokens },
        }),
        cache: "no-store",
      });

      if (!res.ok) {
        lastStatus = res.status;
        lastDetail = await res.text().catch(() => "");
        console.error(`Gemini ${model} error:`, res.status, lastDetail.slice(0, 300));
        // 503/429/404/500 이면 다음 무료 모델로 즉시 전환
        if ([404, 429, 500, 502, 503, 504].includes(res.status)) {
          continue;
        }
        return { ok: false, status: res.status, errorDetail: lastDetail };
      }

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const text = (data.candidates?.[0]?.content?.parts ?? [])
        .map((p) => p.text ?? "")
        .join("")
        .trim();

      if (!text) {
        lastStatus = 200;
        lastDetail = "empty response";
        continue;
      }

      return { ok: true, text, model };
    } catch (err) {
      console.error(`Gemini ${model} exception:`, err);
      lastDetail = err instanceof Error ? err.message : String(err);
      continue;
    }
  }

  return { ok: false, status: lastStatus, errorDetail: lastDetail };
}
