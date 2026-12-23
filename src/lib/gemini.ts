const FALLBACK_GEMINI_MODELS = [
  "gemini-flash-latest",
  "gemini-2.5-flash",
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

// 서버 인스턴스 내 1시간 캐시 (매 질문마다 ListModels 호출하지 않아 빠름)
let cachedModels: { at: number; models: string[] } | null = null;
const CACHE_TTL_MS = 60 * 60 * 1000;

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
  if (cachedModels && Date.now() - cachedModels.at < CACHE_TTL_MS) {
    return cachedModels.models;
  }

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

    // 안정 flash 계열 우선 → flash-lite → 나머지(pro 등), 최신 버전 역순
    const sorted = candidates.sort((a, b) => {
      const aFlash = a.includes("flash") ? 0 : 1;
      const bFlash = b.includes("flash") ? 0 : 1;
      if (aFlash !== bFlash) return aFlash - bFlash;
      const aLite = a.includes("lite") ? 1 : 0;
      const bLite = b.includes("lite") ? 1 : 0;
      if (aLite !== bLite) return aLite - bLite;
      return b.localeCompare(a);
    });

    if (sorted.length > 0) {
      cachedModels = { at: Date.now(), models: sorted };
    }
    return sorted;
  } catch (err) {
    console.error("Gemini ListModels exception:", err);
    return [];
  }
}

/**
 * 실제 계정에 살아 있는 Gemini 무료 모델을 ListModels 로 먼저 조회(1시간 캐시)해
 * 가장 빠른 최신 flash 모델부터 호출합니다.
 */
export async function generateWithGeminiFallback(
  apiKey: string,
  prompt: string,
  options: { temperature?: number; maxOutputTokens?: number } = {}
): Promise<GeminiResult> {
  const { temperature = 0.25, maxOutputTokens = 1536 } = options;

  const discovered = await listAvailableFlashModels(apiKey);
  const queue =
    discovered.length > 0
      ? discovered.slice(0, 6)
      : [...FALLBACK_GEMINI_MODELS];

  const tried = new Set<string>();
  let lastStatus: number | undefined;
  let lastDetail = "";

  for (const model of queue) {
    if (!model || tried.has(model)) continue;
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
        if (lastStatus === undefined || lastStatus === 404 || res.status !== 404) {
          lastStatus = res.status;
          lastDetail = await res.text().catch(() => "");
        } else {
          await res.text().catch(() => "");
        }
        console.error(`Gemini ${model} error:`, res.status);
        if (res.status === 404) {
          // 목록이 오래됐을 수 있어 캐시 무효화
          cachedModels = null;
        }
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
