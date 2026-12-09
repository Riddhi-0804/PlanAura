import { GoogleGenAI, Type } from '@google/genai';
import type {
  AuditLogEntry,
  BudgetItem,
  ChatMessage,
  ChecklistItem,
  CurrencyCode,
  EventPlan,
  EventRecord,
  ScheduleItem,
} from '../src/types.ts';

const DEFAULT_PRIMARY_AI_MODEL = 'gemini-4-hydrogen';
const DEFAULT_FALLBACK_AI_MODEL = 'gemini-3.1-flash-lite';
const MAX_RETRIES = 4;

function isRetiredModelName(modelName: string): boolean {
  const normalized = modelName.replace(/^models\//i, '').trim().toLowerCase();
  return (
    normalized === 'gemini-pro' ||
    normalized === 'gemini-flash' ||
    normalized.startsWith('gemini-1.') ||
    normalized.startsWith('gemini-2.0') ||
    normalized.startsWith('gemini-2.5')
  );
}

function resolveModel(envValue: string | undefined, defaultModel: string, label: string): string {
  const cleaned = envValue?.trim().replace(/^models\//i, '');
  if (!cleaned) {
    return defaultModel;
  }
  if (isRetiredModelName(cleaned)) {
    console.warn(
      `[PlanAura AI] Configured ${label} "${cleaned}" is retired/unavailable; automatically using "${defaultModel}".`,
    );
    return defaultModel;
  }
  return cleaned;
}

const PRIMARY_AI_MODEL = resolveModel(
  process.env.PRIMARY_AI_MODEL,
  DEFAULT_PRIMARY_AI_MODEL,
  'PRIMARY_AI_MODEL',
);
const FALLBACK_AI_MODEL = resolveModel(
  process.env.FALLBACK_AI_MODEL,
  DEFAULT_FALLBACK_AI_MODEL,
  'FALLBACK_AI_MODEL',
);

export class FriendlyAIError extends Error {
  statusCode: number;
  isTransient: boolean;

  constructor(message: string, statusCode = 503, isTransient = true) {
    super(message);
    this.name = 'FriendlyAIError';
    this.statusCode = statusCode;
    this.isTransient = isTransient;
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new FriendlyAIError(
      'Our AI planning service is not configured yet. Please add your Gemini API key in Settings > Secrets.',
      503,
      false,
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractNumericStatus(err: unknown): number | null {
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

function isModelNotFoundError(err: unknown): boolean {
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

export async function callAIWithRetry<T>(
  stageName: string,
  operation: (modelName: string) => Promise<T>,
): Promise<T> {
  const fallbackChain = Array.from(
    new Set([
      FALLBACK_AI_MODEL,
      DEFAULT_PRIMARY_AI_MODEL,
      DEFAULT_FALLBACK_AI_MODEL,
    ].filter((m) => Boolean(m) && m !== PRIMARY_AI_MODEL)),
  );

  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await operation(PRIMARY_AI_MODEL);
    } catch (err) {
      lastError = err;

      if (isModelNotFoundError(err)) {
        console.warn(
          `[PlanAura AI] ${stageName} model "${PRIMARY_AI_MODEL}" returned 404/NOT_FOUND. Switching to fallback chain...`,
        );
        break;
      }

      const transient = isTransientAIError(err);
      if (!transient) {
        console.error(`[PlanAura AI] ${stageName} failed with non-retryable error:`, err);
        throw formatFriendlyAIError(err);
      }

      if (attempt < MAX_RETRIES) {
        const baseBackoffMs = Math.pow(2, attempt) * 1000; // 1s, 2s, 4s, 8s
        const jitterMs = Math.floor(Math.random() * 301); // up to 300ms jitter
        const delayMs = baseBackoffMs + jitterMs;
        console.warn(
          `[PlanAura AI] ${stageName} received high-demand/rate-limit response on "${PRIMARY_AI_MODEL}". Retry ${attempt + 1}/${MAX_RETRIES} in ${delayMs}ms...`,
        );
        await sleep(delayMs);
      }
    }
  }

  for (const fallbackModel of fallbackChain) {
    console.warn(
      `[PlanAura AI] ${stageName} trying fallback model "${fallbackModel}"...`,
    );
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

export interface EventGenerationInput {
  eventType: string;
  eventDate: string;
  totalBudget: number;
  currency: CurrencyCode;
  guestCount: number;
  notes: string;
}

export interface MastermindOutput {
  strategySummary: string;
  subTasks: string[];
  budgetGuidance: string;
  primaryRisks: string[];
}

export interface WorkhorseDraftOutput {
  title: string;
  schedule: ScheduleItem[];
  budgetSplit: BudgetItem[];
  checklist: ChecklistItem[];
}

export interface DevilsAdvocateCritique {
  id: string;
  severity: 'high' | 'medium';
  area: 'Schedule' | 'Budget' | 'Checklist' | 'Operations';
  issue: string;
  recommendation: string;
}

export interface DevilsAdvocateOutput {
  critiques: DevilsAdvocateCritique[];
  overallAssessment: string;
}

export interface RevisionOutput {
  schedule: ScheduleItem[];
  budgetSplit: BudgetItem[];
  checklist: ChecklistItem[];
  auditLogs: AuditLogEntry[];
  approvalBadgeText: string;
}

function parseJsonResponse<T>(text: string | undefined, stageName: string): T {
  if (!text) {
    throw new Error(`${stageName} returned an empty response from the model.`);
  }
  try {
    return JSON.parse(text.trim()) as T;
  } catch {
    throw new Error(`${stageName} returned malformed JSON output.`);
  }
}

export async function runMastermindAgent(
  input: EventGenerationInput,
): Promise<MastermindOutput> {
  const ai = getAiClient();
  const perGuest = (input.totalBudget / Math.max(1, input.guestCount)).toFixed(2);

  return callAIWithRetry('The Planner (Mastermind)', async (modelName) => {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: `Analyze this event brief and produce a clear strategic plan:
- Event Type: ${input.eventType}
- Event Date: ${input.eventDate}
- Total Budget: ${input.totalBudget} ${input.currency} (${perGuest} ${input.currency} per guest)
- Guest Count: ${input.guestCount}
- Optional Notes: ${input.notes || 'None provided'}`,
      config: {
        systemInstruction:
          'You are The Planner (Mastermind), a friendly lead event strategist. Look at the guest count, budget per person, and event style, then write a warm, plain-English overview and 4-6 clear planning steps anyone can follow. Avoid technical or corporate jargon.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            strategySummary: {
              type: Type.STRING,
              description:
                '2-3 sentence strategic analysis referencing budget per head and core priorities.',
            },
            subTasks: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '4 to 6 concrete strategic sub-tasks for execution.',
            },
            budgetGuidance: {
              type: Type.STRING,
              description:
                'Recommended percentage allocation across Venue, Food, Decor, Tech/AV, and Contingency.',
            },
            primaryRisks: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 4 key operational risks to guard against.',
            },
          },
          required: ['strategySummary', 'subTasks', 'budgetGuidance', 'primaryRisks'],
        },
      },
    });

    return parseJsonResponse<MastermindOutput>(response.text, 'The Planner');
  });
}

export async function runWorkhorseAgent(
  input: EventGenerationInput,
  mastermind: MastermindOutput,
): Promise<WorkhorseDraftOutput> {
  const ai = getAiClient();

  return callAIWithRetry('The Organizer (Workhorse)', async (modelName) => {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: `Build the full execution plan based on this event brief and Mastermind strategy.
Event Brief:
- Type: ${input.eventType}
- Date: ${input.eventDate}
- Total Budget: ${input.totalBudget} ${input.currency}
- Guests: ${input.guestCount}
- Notes: ${input.notes || 'None'}

Mastermind Strategy:
${mastermind.strategySummary}
Sub-tasks: ${mastermind.subTasks.join('; ')}
Budget Guidance: ${mastermind.budgetGuidance}`,
      config: {
        systemInstruction:
          'You are The Organizer (Workhorse), a practical event coordinator. Produce a realistic, itemized event plan: a warm event title, a 6-9 slot timeline schedule (using 24h HH:MM times), a budget breakdown across Venue, Food, Decor, Tech/AV, Contingency (and Program if relevant) whose sum does not exceed the total budget, and an 8-12 item checklist across Pre-event, Day-of, and Post-event phases.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: 'Distinctive, polished event title.' },
            schedule: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  startTime: { type: Type.STRING, description: 'HH:MM 24-hour format' },
                  endTime: { type: Type.STRING, description: 'HH:MM 24-hour format' },
                  title: { type: Type.STRING },
                  owner: { type: Type.STRING },
                  location: { type: Type.STRING },
                  notes: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: ['Logistics', 'Program', 'Catering', 'Networking', 'Buffer'],
                  },
                },
                required: [
                  'id',
                  'startTime',
                  'endTime',
                  'title',
                  'owner',
                  'location',
                  'notes',
                  'category',
                ],
              },
            },
            budgetSplit: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: ['Venue', 'Food', 'Decor', 'Tech/AV', 'Contingency', 'Program'],
                  },
                  item: { type: Type.STRING },
                  estimatedCost: { type: Type.NUMBER },
                  notes: { type: Type.STRING },
                },
                required: ['id', 'category', 'item', 'estimatedCost', 'notes'],
              },
            },
            checklist: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  phase: { type: Type.STRING, enum: ['Pre-event', 'Day-of', 'Post-event'] },
                  task: { type: Type.STRING },
                  deadline: { type: Type.STRING },
                  owner: { type: Type.STRING },
                  completed: { type: Type.BOOLEAN },
                },
                required: ['id', 'phase', 'task', 'deadline', 'owner', 'completed'],
              },
            },
          },
          required: ['title', 'schedule', 'budgetSplit', 'checklist'],
        },
      },
    });

    const draft = parseJsonResponse<WorkhorseDraftOutput>(response.text, 'The Organizer');
    draft.checklist = draft.checklist.map((item) => ({ ...item, completed: false }));
    return draft;
  });
}

export async function runDevilsAdvocateAgent(
  input: EventGenerationInput,
  draft: WorkhorseDraftOutput,
): Promise<DevilsAdvocateOutput> {
  const ai = getAiClient();

  return callAIWithRetry("The Safety Checker (Devil's Advocate)", async (modelName) => {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: `Critically audit this draft event plan against real-world operational constraints.
Event Details:
- Event Type: ${input.eventType}, Date: ${input.eventDate}, Guests: ${input.guestCount}, Total Budget: ${input.totalBudget} ${input.currency}
- Notes: ${input.notes || 'None'}

Draft Plan:
${JSON.stringify(draft)}`,
      config: {
        systemInstruction:
          "You are The Safety Checker (Devil's Advocate). Inspect the draft for clashing timings, missing check-in or transition buffer times, hidden costs (gratuity, overtime, AV backups, dietary labeling, weather backup), or easy-to-miss essentials. Output 2 to 4 clear, friendly, actionable checks.",
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            critiques: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  severity: { type: Type.STRING, enum: ['high', 'medium'] },
                  area: { type: Type.STRING, enum: ['Schedule', 'Budget', 'Checklist', 'Operations'] },
                  issue: { type: Type.STRING, description: 'Specific risk detected in the draft plan.' },
                  recommendation: {
                    type: Type.STRING,
                    description: 'Concrete fix to apply.',
                  },
                },
                required: ['id', 'severity', 'area', 'issue', 'recommendation'],
              },
            },
            overallAssessment: {
              type: Type.STRING,
              description: 'One-sentence friendly review summary.',
            },
          },
          required: ['critiques', 'overallAssessment'],
        },
      },
    });

    return parseJsonResponse<DevilsAdvocateOutput>(response.text, 'The Safety Checker');
  });
}

export async function runWorkhorseRevisionLoop(
  input: EventGenerationInput,
  draft: WorkhorseDraftOutput,
  audit: DevilsAdvocateOutput,
): Promise<RevisionOutput> {
  const ai = getAiClient();
  const now = new Date().toISOString();

  return callAIWithRetry('Double-Checking & Polishing', async (modelName) => {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: `Revise the draft plan to resolve every single issue raised by The Safety Checker, keeping total budget <= ${input.totalBudget} ${input.currency}.

Draft Plan:
${JSON.stringify(draft)}

Safety Checks to Fix:
${JSON.stringify(audit.critiques)}`,
      config: {
        systemInstruction:
          'You are The Organizer polishing the event plan together with The Safety Checker. Apply concrete fixes to the schedule, budgetSplit, and checklist for every check raised, and explain each fix clearly in plain language in auditLogs.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            schedule: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  startTime: { type: Type.STRING },
                  endTime: { type: Type.STRING },
                  title: { type: Type.STRING },
                  owner: { type: Type.STRING },
                  location: { type: Type.STRING },
                  notes: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: ['Logistics', 'Program', 'Catering', 'Networking', 'Buffer'],
                  },
                },
                required: [
                  'id',
                  'startTime',
                  'endTime',
                  'title',
                  'owner',
                  'location',
                  'notes',
                  'category',
                ],
              },
            },
            budgetSplit: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: ['Venue', 'Food', 'Decor', 'Tech/AV', 'Contingency', 'Program'],
                  },
                  item: { type: Type.STRING },
                  estimatedCost: { type: Type.NUMBER },
                  notes: { type: Type.STRING },
                },
                required: ['id', 'category', 'item', 'estimatedCost', 'notes'],
              },
            },
            checklist: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  phase: { type: Type.STRING, enum: ['Pre-event', 'Day-of', 'Post-event'] },
                  task: { type: Type.STRING },
                  deadline: { type: Type.STRING },
                  owner: { type: Type.STRING },
                  completed: { type: Type.BOOLEAN },
                },
                required: ['id', 'phase', 'task', 'deadline', 'owner', 'completed'],
              },
            },
            auditLogs: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  severity: { type: Type.STRING, enum: ['high', 'medium'] },
                  area: { type: Type.STRING, enum: ['Schedule', 'Budget', 'Checklist', 'Operations'] },
                  issueDetected: { type: Type.STRING },
                  resolutionApplied: { type: Type.STRING },
                },
                required: ['id', 'severity', 'area', 'issueDetected', 'resolutionApplied'],
              },
            },
            approvalBadgeText: {
              type: Type.STRING,
              description: 'Must be "Ready to Go!"',
            },
          },
          required: ['schedule', 'budgetSplit', 'checklist', 'auditLogs', 'approvalBadgeText'],
        },
      },
    });

    const parsed = parseJsonResponse<{
      schedule: ScheduleItem[];
      budgetSplit: BudgetItem[];
      checklist: ChecklistItem[];
      auditLogs: Array<Omit<AuditLogEntry, 'status' | 'timestamp'>>;
      approvalBadgeText: string;
    }>(response.text, 'Double-Checking & Polishing');

    return {
      schedule: parsed.schedule,
      budgetSplit: parsed.budgetSplit,
      checklist: parsed.checklist.map((item) => ({ ...item, completed: false })),
      auditLogs: parsed.auditLogs.map((entry) => ({
        ...entry,
        status: 'resolved',
        timestamp: now,
      })),
      approvalBadgeText: 'Ready to Go!',
    };
  });
}

export interface ChatModificationResult {
  workhorseReply: string;
  updatedGuestCount?: number;
  updatedTotalBudget?: number;
  updatedEventDate?: string;
  schedule: ScheduleItem[];
  budgetSplit: BudgetItem[];
  checklist: ChecklistItem[];
  devilsAdvocateHasNewRisk: boolean;
  devilsAdvocateComment: string;
  newAuditEntry?: {
    severity: 'high' | 'medium';
    area: 'Schedule' | 'Budget' | 'Checklist' | 'Operations';
    issueDetected: string;
    resolutionApplied: string;
  };
}

export async function runDynamicChatModification(
  event: EventRecord,
  plan: EventPlan,
  userMessage: string,
  recentMessages: ChatMessage[],
): Promise<ChatModificationResult> {
  const ai = getAiClient();

  const historySummary = recentMessages
    .slice(-6)
    .map((m) => `${m.sender.toUpperCase()}: ${m.message}`)
    .join('\n');

  return callAIWithRetry('Ask Your Planner Chat', async (modelName) => {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: `User Request: "${userMessage}"

Current Event Details:
- Title: ${event.title}
- Event Type: ${event.eventType}
- Date: ${event.eventDate}
- Total Budget: ${event.totalBudget} ${event.currency}
- Guest Count: ${event.guestCount}

Recent Chat Context:
${historySummary}

Current Plan:
${JSON.stringify({
  schedule: plan.schedule,
  budgetSplit: plan.budgetSplit,
  checklist: plan.checklist,
})}`,
      config: {
        systemInstruction:
          "You are a warm, encouraging human event coordinator team: The Organizer (updating the schedule, budget, and to-do list) and The Safety Checker (making sure the change doesn't cause a hidden snag like tight timing, tight seating, or overspending). Speak naturally like a supportive teammate (for example: 'Got it! I adjusted your food budget and added 15 extra minutes for guest check-in so things don't feel rushed.'). Preserve existing completed checklist items and IDs where possible. If the change introduces a new risk, set devilsAdvocateHasNewRisk=true and write a friendly, clear heads-up in devilsAdvocateComment and newAuditEntry.",
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            workhorseReply: {
              type: Type.STRING,
              description: 'Clear 1-3 sentence summary of what The Organizer updated.',
            },
            updatedGuestCount: { type: Type.INTEGER, nullable: true },
            updatedTotalBudget: { type: Type.NUMBER, nullable: true },
            updatedEventDate: { type: Type.STRING, nullable: true },
            schedule: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  startTime: { type: Type.STRING },
                  endTime: { type: Type.STRING },
                  title: { type: Type.STRING },
                  owner: { type: Type.STRING },
                  location: { type: Type.STRING },
                  notes: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: ['Logistics', 'Program', 'Catering', 'Networking', 'Buffer'],
                  },
                },
                required: [
                  'id',
                  'startTime',
                  'endTime',
                  'title',
                  'owner',
                  'location',
                  'notes',
                  'category',
                ],
              },
            },
            budgetSplit: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: ['Venue', 'Food', 'Decor', 'Tech/AV', 'Contingency', 'Program'],
                  },
                  item: { type: Type.STRING },
                  estimatedCost: { type: Type.NUMBER },
                  notes: { type: Type.STRING },
                },
                required: ['id', 'category', 'item', 'estimatedCost', 'notes'],
              },
            },
            checklist: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  phase: { type: Type.STRING, enum: ['Pre-event', 'Day-of', 'Post-event'] },
                  task: { type: Type.STRING },
                  deadline: { type: Type.STRING },
                  owner: { type: Type.STRING },
                  completed: { type: Type.BOOLEAN },
                },
                required: ['id', 'phase', 'task', 'deadline', 'owner', 'completed'],
              },
            },
            devilsAdvocateHasNewRisk: { type: Type.BOOLEAN },
            devilsAdvocateComment: {
              type: Type.STRING,
              description: "The Safety Checker's friendly remark if a risk is spotted or confirmation if sound.",
            },
            newAuditEntry: {
              type: Type.OBJECT,
              nullable: true,
              properties: {
                severity: { type: Type.STRING, enum: ['high', 'medium'] },
                area: { type: Type.STRING, enum: ['Schedule', 'Budget', 'Checklist', 'Operations'] },
                issueDetected: { type: Type.STRING },
                resolutionApplied: { type: Type.STRING },
              },
              required: ['severity', 'area', 'issueDetected', 'resolutionApplied'],
            },
          },
          required: [
            'workhorseReply',
            'schedule',
            'budgetSplit',
            'checklist',
            'devilsAdvocateHasNewRisk',
            'devilsAdvocateComment',
          ],
        },
      },
    });

    return parseJsonResponse<ChatModificationResult>(response.text, 'Ask Your Planner');
  });
}
