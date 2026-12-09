import { describe, expect, it } from 'vitest';
import { callAIWithRetry } from '../server/aiClient.ts';
import { FriendlyAIError } from '../server/errors.ts';
import {
  MastermindOutputSchema,
  parseAndValidateAiJson,
} from '../server/schemas.ts';

describe('AI retry and fallback behavior', () => {
  it('retries 503/429 responses up to 4 times with exponential backoff + jitter and falls back cleanly', async () => {
    const delays: number[] = [];
    const modelsCalled: string[] = [];

    const result = await callAIWithRetry(
      'Test Stage',
      async (modelName) => {
        modelsCalled.push(modelName);
        if (modelName === 'gemini-4-hydrogen') {
          const err = { status: 503, message: 'This model is experiencing high demand' };
          throw err;
        }
        return { ok: true, model: modelName };
      },
      {
        config: {
          primaryAiModel: 'gemini-4-hydrogen',
          fallbackAiModel: 'gemini-3.1-flash-lite',
        },
        sleep: async (ms) => {
          delays.push(ms);
        },
        random: () => 0.5, // 150ms jitter
      },
    );

    expect(result).toEqual({ ok: true, model: 'gemini-3.1-flash-lite' });
    expect(modelsCalled).toEqual([
      'gemini-4-hydrogen',
      'gemini-4-hydrogen',
      'gemini-4-hydrogen',
      'gemini-4-hydrogen',
      'gemini-4-hydrogen',
      'gemini-3.1-flash-lite',
    ]);
    expect(delays).toEqual([1150, 2150, 4150, 8150]);
  });

  it('recovers immediately from 429 before exhausting retries', async () => {
    let attempts = 0;
    const delays: number[] = [];

    const value = await callAIWithRetry(
      'Transient Recovery',
      async () => {
        attempts += 1;
        if (attempts < 3) {
          throw { status: 429, message: 'RESOURCE_EXHAUSTED' };
        }
        return 'recovered';
      },
      {
        config: {
          primaryAiModel: 'gemini-4-hydrogen',
          fallbackAiModel: 'gemini-3.1-flash-lite',
        },
        sleep: async (ms) => {
          delays.push(ms);
        },
        random: () => 0,
      },
    );

    expect(value).toBe('recovered');
    expect(attempts).toBe(3);
    expect(delays).toEqual([1000, 2000]);
  });

  it('switches directly to fallback on 404 NOT_FOUND without wasting retries', async () => {
    const delays: number[] = [];
    const modelsCalled: string[] = [];

    const result = await callAIWithRetry(
      'Retired Model Check',
      async (modelName) => {
        modelsCalled.push(modelName);
        if (modelName === 'custom-missing-model') {
          throw { status: 404, message: 'models/custom-missing-model is not found' };
        }
        return 'fallback-ok';
      },
      {
        config: {
          primaryAiModel: 'custom-missing-model',
          fallbackAiModel: 'gemini-3.1-flash-lite',
        },
        sleep: async (ms) => {
          delays.push(ms);
        },
      },
    );

    expect(result).toBe('fallback-ok');
    expect(modelsCalled).toEqual(['custom-missing-model', 'gemini-3.1-flash-lite']);
    expect(delays).toEqual([]);
  });

  it('throws a sanitized FriendlyAIError when all retries and fallbacks fail', async () => {
    await expect(
      callAIWithRetry(
        'Total Outage',
        async () => {
          throw new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}');
        },
        {
          config: {
            primaryAiModel: 'gemini-4-hydrogen',
            fallbackAiModel: 'gemini-3.1-flash-lite',
          },
          sleep: async () => {},
        },
      ),
    ).rejects.toMatchObject({
      name: 'FriendlyAIError',
      statusCode: 503,
      message:
        'Our planning team is extra busy right now due to high traffic. Please try again in a few moments.',
    } satisfies Partial<FriendlyAIError>);
  });
});

describe('Structured AI output validation', () => {
  it('parses valid structured JSON and rejects malformed or incomplete AI responses', () => {
    const valid = parseAndValidateAiJson(
      JSON.stringify({
        strategySummary: 'Focus on venue and catering.',
        subTasks: ['Book hall', 'Order food'],
        budgetGuidance: '40% venue, 40% food, 20% buffer',
        primaryRisks: ['Late arrival'],
      }),
      MastermindOutputSchema,
      'The Planner',
    );
    expect(valid.subTasks).toHaveLength(2);

    expect(() =>
      parseAndValidateAiJson('{bad json', MastermindOutputSchema, 'The Planner'),
    ).toThrow(/malformed JSON/);

    expect(() =>
      parseAndValidateAiJson(
        JSON.stringify({ strategySummary: 'Only summary' }),
        MastermindOutputSchema,
        'The Planner',
      ),
    ).toThrow(/invalid structured data/);
  });
});
