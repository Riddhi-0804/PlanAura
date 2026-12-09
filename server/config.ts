import { z } from 'zod';
import type {
  AuditLogEntry,
  BudgetCategory,
  ChecklistPhase,
  CurrencyCode,
  ScheduleItem,
} from '../src/types.ts';

/** Supported currency codes across the planner UI and backend API. */
export const ALLOWED_CURRENCIES: readonly CurrencyCode[] = [
  'USD',
  'EUR',
  'GBP',
  'INR',
  'CAD',
  'AUD',
] as const;

/** Allowed schedule slot categories. */
export const ALLOWED_SCHEDULE_CATEGORIES: readonly ScheduleItem['category'][] = [
  'Logistics',
  'Program',
  'Catering',
  'Networking',
  'Buffer',
] as const;

/** Allowed budget line-item categories. */
export const ALLOWED_BUDGET_CATEGORIES: readonly BudgetCategory[] = [
  'Venue',
  'Food',
  'Decor',
  'Tech/AV',
  'Contingency',
  'Program',
] as const;

/** Allowed checklist phases. */
export const ALLOWED_CHECKLIST_PHASES: readonly ChecklistPhase[] = [
  'Pre-event',
  'Day-of',
  'Post-event',
] as const;

/** Default supported Gemini models used when env overrides are omitted or retired. */
export const AI_MODEL_DEFAULTS = {
  primary: 'gemini-4-hydrogen',
  fallback: 'gemini-3.1-flash-lite',
} as const;

/** Exponential backoff and jitter settings for transient AI provider errors. */
export const AI_RETRY_CONFIG = {
  maxRetries: 4,
  baseDelayMs: 1000,
  maxJitterMs: 300,
} as const;

/** Authentication and password-hashing constants. */
export const AUTH_CONFIG = {
  tokenTtlMs: 1000 * 60 * 60 * 24 * 7,
  minSessionSecretLength: 16,
  minPasswordLength: 8,
  maxPasswordLength: 128,
  saltBytes: 16,
  scryptKeyBytes: 64,
} as const;

/** Validation bounds for event generation, import, and chat requests. */
export const VALIDATION_LIMITS = {
  minNameLength: 2,
  maxNameLength: 80,
  maxEmailLength: 160,
  maxTitleLength: 140,
  minEventTypeLength: 2,
  maxEventTypeLength: 80,
  minDateLength: 4,
  maxDateLength: 40,
  maxBudget: 100_000_000,
  maxGuests: 100_000,
  maxNotesLength: 1200,
  minChatMessageLength: 2,
  maxChatMessageLength: 1000,
  recentChatContextCount: 6,
  maxScheduleItems: 100,
  maxBudgetItems: 100,
  maxChecklistItems: 150,
  maxAuditLogItems: 50,
  maxSubTasks: 20,
  maxImportedMessages: 20,
} as const;

const RawEnvSchema = z.object({
  PORT: z
    .string()
    .optional()
    .transform((val) => {
      const parsed = val ? Number(val) : 3000;
      return Number.isInteger(parsed) && parsed > 0 && parsed <= 65535 ? parsed : 3000;
    }),
  NODE_ENV: z.enum(['development', 'production', 'test']).optional().default('development'),
  GEMINI_API_KEY: z.string().optional(),
  PRIMARY_AI_MODEL: z.string().optional(),
  FALLBACK_AI_MODEL: z.string().optional(),
  SESSION_SECRET: z.string().optional(),
  DISABLE_HMR: z.string().optional(),
});

export interface ServerConfig {
  port: number;
  nodeEnv: 'development' | 'production' | 'test';
  geminiApiKey: string | null;
  primaryAiModel: string;
  fallbackAiModel: string;
  sessionSecret: string | null;
  hmrDisabled: boolean;
  warnings: string[];
}

/**
 * Checks whether a configured model identifier belongs to a retired or unsupported Gemini family.
 */
export function isRetiredModelName(modelName: string): boolean {
  const normalized = modelName.replace(/^models\//i, '').trim().toLowerCase();
  return (
    normalized === 'gemini-pro' ||
    normalized === 'gemini-flash' ||
    normalized.startsWith('gemini-1.') ||
    normalized.startsWith('gemini-2.0') ||
    normalized.startsWith('gemini-2.5')
  );
}

/**
 * Resolves a model override string against retired-model safeguards and falls back cleanly.
 */
export function resolveActiveModel(
  envValue: string | undefined,
  defaultModel: string,
  label: string,
  warnings?: string[],
): string {
  const cleaned = envValue?.trim().replace(/^models\//i, '');
  if (!cleaned) {
    return defaultModel;
  }
  if (isRetiredModelName(cleaned)) {
    warnings?.push(
      `[PlanAura Config] Configured ${label} "${cleaned}" is retired/unavailable; automatically using "${defaultModel}".`,
    );
    return defaultModel;
  }
  return cleaned;
}

/**
 * Parses and validates runtime environment variables into a typed configuration object.
 * Throws a descriptive Error if required variables are explicitly required (`strict: true`) and missing.
 */
export function loadServerConfig(
  env: Record<string, string | undefined> = process.env,
  options: { strictGeminiKey?: boolean } = {},
): ServerConfig {
  const parsed = RawEnvSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.') || 'env'}: ${i.message}`).join('; ');
    throw new Error(`Invalid server environment configuration: ${details}`);
  }

  const warnings: string[] = [];
  const rawKey = parsed.data.GEMINI_API_KEY?.trim();
  const hasValidKey = Boolean(rawKey && rawKey !== 'MY_GEMINI_API_KEY');

  if (!hasValidKey) {
    const missingMsg =
      'GEMINI_API_KEY is missing or still set to the placeholder value. Add a valid GEMINI_API_KEY in Settings > Secrets (or .env) to enable live AI event generation.';
    if (options.strictGeminiKey) {
      throw new Error(missingMsg);
    }
    warnings.push(`[PlanAura Config] ${missingMsg}`);
  }

  const rawSessionSecret = parsed.data.SESSION_SECRET?.trim();
  if (rawSessionSecret && rawSessionSecret.length < AUTH_CONFIG.minSessionSecretLength) {
    warnings.push(
      `[PlanAura Config] SESSION_SECRET is shorter than ${AUTH_CONFIG.minSessionSecretLength} characters; using an ephemeral runtime signing secret instead.`,
    );
  }

  const primaryAiModel = resolveActiveModel(
    parsed.data.PRIMARY_AI_MODEL,
    AI_MODEL_DEFAULTS.primary,
    'PRIMARY_AI_MODEL',
    warnings,
  );
  const fallbackAiModel = resolveActiveModel(
    parsed.data.FALLBACK_AI_MODEL,
    AI_MODEL_DEFAULTS.fallback,
    'FALLBACK_AI_MODEL',
    warnings,
  );

  return {
    port: parsed.data.PORT,
    nodeEnv: parsed.data.NODE_ENV,
    geminiApiKey: hasValidKey ? rawKey! : null,
    primaryAiModel,
    fallbackAiModel,
    sessionSecret:
      rawSessionSecret && rawSessionSecret.length >= AUTH_CONFIG.minSessionSecretLength
        ? rawSessionSecret
        : null,
    hmrDisabled: parsed.data.DISABLE_HMR === 'true',
    warnings,
  };
}

/** Allowed audit log areas for validation reuse. */
export const ALLOWED_AUDIT_AREAS: readonly AuditLogEntry['area'][] = [
  'Schedule',
  'Budget',
  'Checklist',
  'Operations',
] as const;
