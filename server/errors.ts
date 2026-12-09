import type { Response } from 'express';

/**
 * Base structured HTTP error for predictable, client-safe API error responses.
 */
export class AppError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

/** Raised when request payload or query parameters fail schema validation. */
export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400, 'VALIDATION_ERROR');
    this.name = 'ValidationError';
  }
}

/** Raised when an authentication token or credential check fails. */
export class AuthenticationError extends AppError {
  constructor(message: string) {
    super(message, 401, 'AUTHENTICATION_ERROR');
    this.name = 'AuthenticationError';
  }
}

/** Raised when a requested event or resource does not exist or is not owned by the caller. */
export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 404, 'NOT_FOUND');
    this.name = 'NotFoundError';
  }
}

/** Raised when creating a duplicate resource such as an already-registered email. */
export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, 'CONFLICT');
    this.name = 'ConflictError';
  }
}

/**
 * Raised when an AI generation or chat modification step fails, carrying a safe user-facing message.
 */
export class FriendlyAIError extends AppError {
  isTransient: boolean;

  constructor(message: string, statusCode = 503, isTransient = true) {
    super(message, statusCode, isTransient ? 'AI_UNAVAILABLE' : 'AI_ERROR');
    this.name = 'FriendlyAIError';
    this.isTransient = isTransient;
  }
}

/**
 * Extracts a numeric HTTP or provider status code from arbitrary thrown error objects.
 */
export function extractNumericStatus(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null;
  const obj = err as Record<string, unknown>;
  if (typeof obj.status === 'number') return obj.status;
  if (typeof obj.code === 'number') return obj.code;
  if (obj.error && typeof obj.error === 'object') {
    const nested = obj.error as Record<string, unknown>;
    if (typeof nested.code === 'number') return nested.code;
    if (typeof nested.status === 'number') return nested.status;
  }
  return null;
}

/**
 * Returns true if the error indicates an unsupported or retired model (HTTP 404 / NOT_FOUND).
 */
export function isModelNotFoundError(err: unknown): boolean {
  const status = extractNumericStatus(err);
  if (status === 404) return true;
  const rawMsg = err instanceof Error ? err.message : String(err ?? '');
  const lower = rawMsg.toLowerCase();
  return (
    lower.includes('"code":404') ||
    lower.includes('not_found') ||
    lower.includes('no longer available') ||
    lower.includes('is not found')
  );
}

/**
 * Returns true for transient rate-limit, high-demand, or network errors eligible for retry.
 */
export function isTransientAIError(err: unknown): boolean {
  const status = extractNumericStatus(err);
  if (status === 429 || status === 503 || status === 502 || status === 504) {
    return true;
  }

  const rawMsg = err instanceof Error ? err.message : String(err ?? '');
  const lower = rawMsg.toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('429') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('resource_exhausted') ||
    lower.includes('overloaded') ||
    lower.includes('rate limit') ||
    lower.includes('temporarily') ||
    lower.includes('timeout') ||
    lower.includes('econnreset')
  );
}

/**
 * Converts arbitrary upstream provider/parsing errors into a safe, human-friendly FriendlyAIError
 * without leaking raw JSON error payloads or internal stack traces.
 */
export function formatFriendlyAIError(err: unknown): FriendlyAIError {
  if (err instanceof FriendlyAIError) {
    return err;
  }

  if (isTransientAIError(err)) {
    return new FriendlyAIError(
      'Our planning team is extra busy right now due to high traffic. Please try again in a few moments.',
      503,
      true,
    );
  }

  const rawMsg = err instanceof Error ? err.message : String(err ?? '');
  const lower = rawMsg.toLowerCase();
  if (
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('403') ||
    lower.includes('gemini_api_key')
  ) {
    return new FriendlyAIError(
      'Our AI planning service is temporarily unavailable. Please verify your API key in Settings > Secrets and try again.',
      503,
      false,
    );
  }

  return new FriendlyAIError(
    'Our planning team ran into an unexpected hiccup while updating your plan. Please try again in a moment.',
    502,
    false,
  );
}

/**
 * Sends a sanitized JSON error response for Express routes without leaking raw stack traces.
 */
export function sendErrorResponse(res: Response, err: unknown): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  console.error('[PlanAura Server Error]', err);
  res.status(500).json({ error: 'An unexpected server error occurred. Please try again.' });
}
