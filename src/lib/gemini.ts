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
  triedModels?: string[];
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

// 마지막으로 성공한 모델을 기억한다.
// 다음 요청부터는 ListModels 조회와 실패한 모델 시도를 모두 건너뛰고
// 이 모델로 바로 1회 HTTP 호출만 수행한다. (웜 인스턴스 기준)
let lastWorkingModel: string | null = null;

// 실패한 모델은 잠시 건너뛰어 매 요청마다 같은 실패를 반복하지 않는다.
const failedUntil = new Map<string, number>();
const FAILED_MODEL_COOLDOWN_MS = 60 * 1000;

// thinkingConfig 를 지원하지 않는 것으로 확인된 모델 (400 응답 학습)
const thinkingUnsupported = new Set<string>();

// 요청당 1개 모델 시도 제한 시간 (과부하/지연 모델이 전체 요청을 붙잡지 않도록)
const DEFAULT_ATTEMPT_TIMEOUT_MS = 12000;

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
    !lower.includes("image") &&
    !lower.includes("live") &&
    !lower.includes("gemma")
  );
}

function supportsThinkingConfig(model: string): boolean {
  const lower = model.toLowerCase();
  return lower.includes("2.5-flash") || lower.includes("flash-latest");
}

function isCoolingDown(model: string): boolean {
  const until = failedUntil.get(model);
  if (until === undefined) return false;
  if (Date.now() >= until) {
    failedUntil.delete(model);
    return false;
  }
  return true;
}

function markFailed(model: string) {
  failedUntil.set(model, Date.now() + FAILED_MODEL_COOLDOWN_MS);
}

function summarizeErrorDetail(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) return parsed.error.message.slice(0, 180);
  } catch {
    // ignore json parse error
  }
  return raw.replace(/\s+/g, " ").trim().slice(0, 180);
}

function extractText(raw: string): string {
  try {
    const data = JSON.parse(raw) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    return (data.candidates?.[0]?.content?.parts ?? [])
      .map((p) => p.text ?? "")
      .join("")
      .trim();
  } catch {
    return "";
  }
}

async function listAvailableFlashModels(apiKey: string): Promise<string[]> {
  if (cachedModels && Date.now() - cachedModels.at < CACHE_TTL_MS) {
    return cachedModels.models;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      DEFAULT_ATTEMPT_TIMEOUT_MS
    );
    let res: Response;
    try {
      res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
        { cache: "no-store", signal: controller.signal }
      );
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) return [];
    const data = (await res.json()) as ListModelsResponse;
    const candidates = (data.models ?? [])
      .filter((m) =>
        (m.supportedGenerationMethods ?? []).includes("generateContent")
      )
      .map((m) => (m.name ?? "").replace(/^models\//, ""))
      .filter((n) => n && isUsableTextModel(n));

    // 안정 flash / flash-lite 우선 → pro, 최신 버전 역순
    const sorted = candidates.sort((a, b) => {
      const aFlash = a.includes("flash") ? 0 : 1;
      const bFlash = b.includes("flash") ? 0 : 1;
      if (aFlash !== bFlash) return aFlash - bFlash;
      const aPreview = a.includes("preview") || a.includes("exp") ? 1 : 0;
      const bPreview = b.includes("preview") || b.includes("exp") ? 1 : 0;
      if (aPreview !== bPreview) return aPreview - bPreview;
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

interface AttemptOutcome {
  ok: boolean;
  status: number;
  body: string;
  error?: string;
}

async function callModel(
  apiKey: string,
  model: string,
  body: Record<string, unknown>,
  timeoutMs: number
): Promise<AttemptOutcome> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: controller.signal,
    });
    const text = await res.text().catch(() => "");
    return { ok: res.ok, status: res.status, body: text };
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      status: aborted ? 408 : 0,
      body: "",
      error: aborted
        ? `시간 초과(${timeoutMs}ms)`
        : err instanceof Error
          ? err.message
          : String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 실제 계정에 살아 있는 Gemini 무료 모델을 ListModels 로 먼저 조회(1시간 캐시)해
 * 과부하(503) 시 flash-lite / 다른 버전으로 자동 분산 시도합니다.
 *
 * 속도 최적화:
 *  - 직전에 성공한 모델(lastWorkingModel)이 있으면 ListModels 없이 그 모델로 바로 호출
 *  - 실패한 모델은 60초 동안 건너뜀
 *  - thinkingBudget: 0 을 넘기면 지원 모델은 thinking 없이 즉시 응답
 *    (모델이 400 으로 거부하면 thinkingConfig 없이 같은 모델을 1회 재시도)
 *  - 모델별 시도 시간 제한(AbortController)으로 지연 모델에서 빠르게 넘어감
 */
export async function generateWithGeminiFallback(
  apiKey: string,
  prompt: string,
  options: {
    temperature?: number;
    maxOutputTokens?: number;
    thinkingBudget?: number;
    timeoutMs?: number;
  } = {}
): Promise<GeminiResult> {
  const {
    temperature = 0.25,
    maxOutputTokens = 1536,
    thinkingBudget,
    timeoutMs = DEFAULT_ATTEMPT_TIMEOUT_MS,
  } = options;

  const queue: string[] = [];
  if (lastWorkingModel && !isCoolingDown(lastWorkingModel)) {
    queue.push(lastWorkingModel);
  }

  let fallbacksLoaded = false;
  async function enqueueFallbacks() {
    if (fallbacksLoaded) return;
    fallbacksLoaded = true;
    const discovered = await listAvailableFlashModels(apiKey);
    const list =
      discovered.length > 0
        ? discovered.slice(0, 8)
        : [...FALLBACK_GEMINI_MODELS];
    for (const m of list) {
      if (m && !queue.includes(m)) queue.push(m);
    }
  }

  if (queue.length === 0) {
    await enqueueFallbacks();
  }

  const tried: string[] = [];
  let lastStatus: number | undefined;
  let lastDetail = "";

  function recordError(status: number | undefined, detail: string) {
    if (
      lastStatus === undefined ||
      (lastStatus === 404 && status !== 404)
    ) {
      lastStatus = status;
      lastDetail = detail;
    }
  }

  for (let i = 0; i < queue.length; i++) {
    const model = queue[i];
    if (!model || tried.includes(model)) continue;
    // 쿨다운 중인 모델은 건너뛰되, 시도할 다른 모델이 하나도 없으면 다시 시도한다.
    if (
      isCoolingDown(model) &&
      queue.some((m) => !tried.includes(m) && !isCoolingDown(m))
    ) {
      continue;
    }
    tried.push(model);

    const useThinking =
      thinkingBudget !== undefined &&
      supportsThinkingConfig(model) &&
      !thinkingUnsupported.has(model);

    const generationConfig: Record<string, unknown> = {
      temperature,
      maxOutputTokens,
    };
    if (useThinking) {
      generationConfig.thinkingConfig = { thinkingBudget };
    }

    let out = await callModel(
      apiKey,
      model,
      {
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig,
      },
      timeoutMs
    );

    // thinkingConfig 를 거부하는 모델(HTTP 400)은 설정 없이 같은 모델로 1회 재시도
    if (
      !out.ok &&
      out.status === 400 &&
      useThinking &&
      /thinking/i.test(out.body)
    ) {
      thinkingUnsupported.add(model);
      console.error(
        `Gemini ${model} rejected thinkingConfig, retrying without it`
      );
      out = await callModel(
        apiKey,
        model,
        {
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature, maxOutputTokens },
        },
        timeoutMs
      );
    }

    if (!out.ok) {
      const detail = out.error ?? summarizeErrorDetail(out.body);
      recordError(out.status || undefined, detail);
      console.error(
        `Gemini ${model} error:`,
        out.status,
        detail.slice(0, 200)
      );
      if (out.status === 404) {
        cachedModels = null;
        if (lastWorkingModel === model) lastWorkingModel = null;
      }
      if (out.status === 400) {
        // 요청 자체가 잘못된 경우(400)는 다른 모델도 마찬가지로 실패할 가능성이 큼
        markFailed(model);
        return {
          ok: false,
          status: out.status,
          errorDetail: detail,
          triedModels: tried,
        };
      }
      // 404/408(시간초과)/429/5xx/네트워크 오류 → 다음 모델로 폴백
      markFailed(model);
      if (!fallbacksLoaded) await enqueueFallbacks();
      continue;
    }

    const text = extractText(out.body);
    if (!text) {
      recordError(200, "empty response");
      console.error(`Gemini ${model} returned empty response`);
      markFailed(model);
      if (!fallbacksLoaded) await enqueueFallbacks();
      continue;
    }

    lastWorkingModel = model;
    failedUntil.delete(model);
    return { ok: true, text, model, triedModels: tried };
  }

  return {
    ok: false,
    status: lastStatus,
    errorDetail: lastDetail,
    triedModels: tried,
  };
}
