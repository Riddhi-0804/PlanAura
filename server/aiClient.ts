import { GoogleGenAI } from '@google/genai';
import {
  AI_MODEL_DEFAULTS,
  AI_RETRY_CONFIG,
  loadServerConfig,
  type ServerConfig,
} from './config.ts';
import {
  formatFriendlyAIError,
  FriendlyAIError,
  isModelNotFoundError,
  isTransientAIError,
} from './errors.ts';

export interface RetryDependencies {
  config?: Pick<ServerConfig, 'primaryAiModel' | 'fallbackAiModel'>;
  maxRetries?: number;
  baseDelayMs?: number;
  maxJitterMs?: number;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Instantiates a configured server-side @google/genai client with AI Studio telemetry headers.
 * Throws a FriendlyAIError when GEMINI_API_KEY is unset or still using the placeholder value.
 */
export function createGeminiClient(config: ServerConfig = loadServerConfig()): GoogleGenAI {
  if (!config.geminiApiKey) {
    throw new FriendlyAIError(
      'Our AI planning service is not configured yet. Please add your Gemini API key in Settings > Secrets.',
      503,
      false,
    );
  }
  return new GoogleGenAI({
    apiKey: config.geminiApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * Executes an AI operation with exponential backoff + random jitter on transient
 * rate-limit/high-demand errors (429/503) and automatic model fallback when primary retries
 * are exhausted or when the primary model returns 404/NOT_FOUND.
 */
export async function callAIWithRetry<T>(
  stageName: string,
  operation: (modelName: string) => Promise<T>,
  deps: RetryDependencies = {},
): Promise<T> {
  const cfg = deps.config ?? loadServerConfig();
  const primaryModel = cfg.primaryAiModel;
  const maxRetries = deps.maxRetries ?? AI_RETRY_CONFIG.maxRetries;
  const baseDelayMs = deps.baseDelayMs ?? AI_RETRY_CONFIG.baseDelayMs;
  const maxJitterMs = deps.maxJitterMs ?? AI_RETRY_CONFIG.maxJitterMs;
  const sleepFn = deps.sleep ?? defaultSleep;
  const randomFn = deps.random ?? Math.random;

  const fallbackChain = Array.from(
    new Set(
      [cfg.fallbackAiModel, AI_MODEL_DEFAULTS.primary, AI_MODEL_DEFAULTS.fallback].filter(
        (m): m is string => Boolean(m) && m !== primaryModel,
      ),
    ),
  );

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation(primaryModel);
    } catch (err) {
      lastError = err;

      if (isModelNotFoundError(err)) {
        console.warn(
          `[PlanAura AI] ${stageName} model "${primaryModel}" returned 404/NOT_FOUND. Switching to fallback chain...`,
        );
        break;
      }

      if (!isTransientAIError(err)) {
        console.error(`[PlanAura AI] ${stageName} failed with non-retryable error:`, err);
        throw formatFriendlyAIError(err);
      }

      if (attempt < maxRetries) {
        const baseBackoffMs = Math.pow(2, attempt) * baseDelayMs;
        const jitterMs = Math.floor(randomFn() * (maxJitterMs + 1));
        const delayMs = baseBackoffMs + jitterMs;
        console.warn(
          `[PlanAura AI] ${stageName} received high-demand/rate-limit response on "${primaryModel}". Retry ${attempt + 1}/${maxRetries} in ${delayMs}ms...`,
        );
        await sleepFn(delayMs);
      }
    }
  }

  for (const fallbackModel of fallbackChain) {
    console.warn(`[PlanAura AI] ${stageName} trying fallback model "${fallbackModel}"...`);
    try {
      const result = await operation(fallbackModel);
      console.info(
        `[PlanAura AI] ${stageName} succeeded using fallback model "${fallbackModel}".`,
      );
      return result;
    } catch (fallbackErr) {
      lastError = fallbackErr;
      console.error(
        `[PlanAura AI] ${stageName} fallback model "${fallbackModel}" failed:`,
        fallbackErr,
      );
      if (!isTransientAIError(fallbackErr) && !isModelNotFoundError(fallbackErr)) {
        throw formatFriendlyAIError(fallbackErr);
      }
    }
  }

  throw formatFriendlyAIError(lastError);
}
