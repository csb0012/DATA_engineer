export const PREFERRED_GEMINI_MODELS = [
  "gemini-3.8-flash",
  "gemini-2.5-flash",
  "gemini-flash-latest",
  "gemini-2.5-flash-lite",
] as const;

export interface GeminiResult {
  ok: boolean;
  text?: string;
  model?: string;
  status?: number;
  errorDetail?: string;
}

interface ListModelsResponse {
  models?: Array<{
    name?: string;
    supportedGenerationMethods?: string[];
  }>;
}

function isUsableTextModel(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.includes("gemini") &&
    !lower.includes("embedding") &&
    !lower.includes("imagen") &&
    !lower.includes("veo") &&
    !lower.includes("tts") &&
    !lower.includes("audio") &&
    !lower.includes("aqa") &&
    !lower.includes("robotics") &&
    !lower.includes("computer-use") &&
    !lower.includes("gemma")
  );
}

async function listAvailableFlashModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as ListModelsResponse;
    const candidates = (data.models ?? [])
      .filter((m) =>
        (m.supportedGenerationMethods ?? []).includes("generateContent")
      )
      .map((m) => (m.name ?? "").replace(/^models\//, ""))
      .filter((n) => n && isUsableTextModel(n));

    // flash 계열 우선, 최신 버전 이름 역순 정렬
    return candidates.sort((a, b) => {
      const aFlash = a.includes("flash") ? 0 : 1;
      const bFlash = b.includes("flash") ? 0 : 1;
      if (aFlash !== bFlash) return aFlash - bFlash;
      const aLite = a.includes("lite") ? 1 : 0;
      const bLite = b.includes("lite") ? 1 : 0;
      if (aLite !== bLite) return aLite - bLite;
      return b.localeCompare(a);
    });
  } catch (err) {
    console.error("Gemini ListModels exception:", err);
    return [];
  }
}

/**
 * Gemini 무료 모델들을 순서대로 시도합니다.
 * 고정 선호 모델이 503/429/404 등으로 실패하면 ListModels 로 실제 사용 가능한
 * 최신 모델을 조회해 자동으로 전환합니다.
 */
export async function generateWithGeminiFallback(
  apiKey: string,
  prompt: string,
  options: { temperature?: number; maxOutputTokens?: number } = {}
): Promise<GeminiResult> {
  const { temperature = 0.25, maxOutputTokens = 1536 } = options;

  const tried = new Set<string>();
  let lastStatus: number | undefined;
  let lastDetail = "";

  async function tryModel(model: string): Promise<GeminiResult | null> {
    if (!model || tried.has(model)) return null;
    tried.add(model);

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
        // 503/429/500 을 404 보다 우선 보존해서 사용자에게 진짜 원인을 보여 줌
        if (lastStatus === undefined || lastStatus === 404 || res.status !== 404) {
          lastStatus = res.status;
          lastDetail = await res.text().catch(() => "");
        } else {
          await res.text().catch(() => "");
        }
        console.error(`Gemini ${model} error:`, res.status);
        if ([404, 429, 500, 502, 503, 504].includes(res.status)) {
          return null;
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
        return null;
      }

      return { ok: true, text, model };
    } catch (err) {
      console.error(`Gemini ${model} exception:`, err);
      lastDetail = err instanceof Error ? err.message : String(err);
      return null;
    }
  }

  // 1) 선호 모델 먼저 시도
  for (const model of PREFERRED_GEMINI_MODELS) {
    const result = await tryModel(model);
    if (result) return result;
  }

  // 2) 실제 계정에 활성화된 최신 모델 목록 조회 후 최대 6개 추가 시도
  const discovered = await listAvailableFlashModels(apiKey);
  let extra = 0;
  for (const model of discovered) {
    if (tried.has(model)) continue;
    const result = await tryModel(model);
    if (result) return result;
    extra += 1;
    if (extra >= 6) break;
  }

  return { ok: false, status: lastStatus, errorDetail: lastDetail };
}
