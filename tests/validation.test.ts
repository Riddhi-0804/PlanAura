import { describe, expect, it } from 'vitest';
import { AI_MODEL_DEFAULTS, loadServerConfig } from '../server/config.ts';
import { ValidationError } from '../server/errors.ts';
import {
  ChatRequestSchema,
  GenerateEventRequestSchema,
  LoginRequestSchema,
  PatchEventPlanRequestSchema,
  RegisterRequestSchema,
  validateRequestPayload,
} from '../server/schemas.ts';

describe('Environment configuration validation', () => {
  it('loads defaults and overrides retired model names safely', () => {
    const config = loadServerConfig({
      PORT: '4000',
      GEMINI_API_KEY: 'test-key-123',
      PRIMARY_AI_MODEL: 'gemini-2.5-flash',
      FALLBACK_AI_MODEL: 'gemini-2.5-flash-lite',
    });

    expect(config.port).toBe(4000);
    expect(config.geminiApiKey).toBe('test-key-123');
    expect(config.primaryAiModel).toBe(AI_MODEL_DEFAULTS.primary);
    expect(config.fallbackAiModel).toBe(AI_MODEL_DEFAULTS.fallback);
    expect(config.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('warns on placeholder GEMINI_API_KEY and throws when strictGeminiKey is enabled', () => {
    const nonStrict = loadServerConfig({ GEMINI_API_KEY: 'MY_GEMINI_API_KEY' });
    expect(nonStrict.geminiApiKey).toBeNull();
    expect(nonStrict.warnings.some((w) => w.includes('GEMINI_API_KEY'))).toBe(true);

    expect(() =>
      loadServerConfig({ GEMINI_API_KEY: '' }, { strictGeminiKey: true }),
    ).toThrow(/GEMINI_API_KEY/);
  });
});

describe('API request schema validation', () => {
  it('accepts valid event generation requests and defaults unknown currencies to USD', () => {
    const parsed = validateRequestPayload(GenerateEventRequestSchema, {
      eventType: 'Workshop',
      eventDate: '2027-05-15',
      totalBudget: 3500,
      currency: 'XYZ',
      guestCount: 45,
      notes: '  Include vegetarian snacks  ',
    });

    expect(parsed.eventType).toBe('Workshop');
    expect(parsed.currency).toBe('USD');
    expect(parsed.notes).toBe('Include vegetarian snacks');
  });

  it('rejects invalid budgets, dates, and guest counts', () => {
    expect(() =>
      validateRequestPayload(GenerateEventRequestSchema, {
        eventType: 'Workshop',
        eventDate: '2027-05-15',
        totalBudget: -100,
        guestCount: 20,
      }),
    ).toThrow(ValidationError);

    expect(() =>
      validateRequestPayload(GenerateEventRequestSchema, {
        eventType: 'Workshop',
        eventDate: '2026-02-30',
        totalBudget: 1000,
        guestCount: 20,
      }),
    ).toThrow(ValidationError);

    expect(() =>
      validateRequestPayload(GenerateEventRequestSchema, {
        eventType: 'Workshop',
        eventDate: '2027-05-15',
        totalBudget: 1000,
        guestCount: 12.5,
      }),
    ).toThrow(ValidationError);

    expect(() =>
      validateRequestPayload(GenerateEventRequestSchema, {
        eventType: 'A',
        eventDate: '2027-05-15',
        totalBudget: 1000,
        guestCount: 10,
      }),
    ).toThrow(ValidationError);
  });

  it('validates chat messages and auth payloads', () => {
    expect(() => validateRequestPayload(ChatRequestSchema, { message: ' ' })).toThrow(
      ValidationError,
    );
    expect(() =>
      validateRequestPayload(ChatRequestSchema, { message: 'x'.repeat(1001) }),
    ).toThrow(ValidationError);
    expect(validateRequestPayload(ChatRequestSchema, { message: '  Add 15 min buffer  ' })).toEqual({
      message: 'Add 15 min buffer',
    });

    expect(() =>
      validateRequestPayload(RegisterRequestSchema, {
        name: 'Elena',
        email: 'bad-email',
        password: 'password123',
      }),
    ).toThrow(ValidationError);

    expect(() =>
      validateRequestPayload(LoginRequestSchema, { email: 'a@b.com', password: '' }),
    ).toThrow(ValidationError);

    expect(() =>
      validateRequestPayload(PatchEventPlanRequestSchema, { totalBudget: -5 }),
    ).toThrow(ValidationError);
  });
});
