import { Type } from '@google/genai';
import { callAIWithRetry, createGeminiClient } from './aiClient.ts';
import { VALIDATION_LIMITS } from './config.ts';
import {
  ChatModificationResultSchema,
  DevilsAdvocateOutputSchema,
  MastermindOutputSchema,
  parseAndValidateAiJson,
  RevisionOutputSchema,
  WorkhorseDraftOutputSchema,
} from './schemas.ts';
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

export interface ChatModificationResult {
  workhorseReply: string;
  updatedGuestCount?: number | null;
  updatedTotalBudget?: number | null;
  updatedEventDate?: string | null;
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
  } | null;
}

/**
 * Stage 1 (The Planner / Mastermind): Analyzes guest count, per-head budget, and event brief
 * to produce a plain-English strategic overview, prioritized sub-tasks, and risk flags.
 */
export async function runMastermindAgent(
  input: EventGenerationInput,
): Promise<MastermindOutput> {
  const ai = createGeminiClient();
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

    return parseAndValidateAiJson(response.text, MastermindOutputSchema, 'The Planner');
  });
}

/**
 * Stage 2 (The Organizer / Workhorse): Translates the strategic brief into an itemized
 * timeline, categorized budget split, and phased action checklist.
 */
export async function runWorkhorseAgent(
  input: EventGenerationInput,
  mastermind: MastermindOutput,
): Promise<WorkhorseDraftOutput> {
  const ai = createGeminiClient();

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

    const draft = parseAndValidateAiJson(response.text, WorkhorseDraftOutputSchema, 'The Organizer');
    return {
      ...draft,
      checklist: draft.checklist.map((item) => ({ ...item, completed: false })),
    };
  });
}

/**
 * Stage 3 (The Safety Checker / Devil's Advocate): Audits the draft plan for timing clashes,
 * missing transition buffers, hidden fees, or overlooked operational details.
 */
export async function runDevilsAdvocateAgent(
  input: EventGenerationInput,
  draft: WorkhorseDraftOutput,
): Promise<DevilsAdvocateOutput> {
  const ai = createGeminiClient();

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

    return parseAndValidateAiJson(
      response.text,
      DevilsAdvocateOutputSchema,
      'The Safety Checker',
    );
  });
}

/**
 * Stage 4 (Automated Revision Loop): Resolves every critique flagged by The Safety Checker
 * while staying within the user's total budget cap, returning the polished plan and audit log.
 */
export async function runWorkhorseRevisionLoop(
  input: EventGenerationInput,
  draft: WorkhorseDraftOutput,
  audit: DevilsAdvocateOutput,
): Promise<RevisionOutput> {
  const ai = createGeminiClient();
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

    const parsed = parseAndValidateAiJson(
      response.text,
      RevisionOutputSchema,
      'Double-Checking & Polishing',
    );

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

/**
 * Dynamic Chat Coordinator: Interprets a natural-language user instruction against the live
 * event workspace, updates schedule/budget/checklist/metadata, and runs a safety check.
 */
export async function runDynamicChatModification(
  event: EventRecord,
  plan: EventPlan,
  userMessage: string,
  recentMessages: ChatMessage[],
): Promise<ChatModificationResult> {
  const ai = createGeminiClient();

  const historySummary = recentMessages
    .slice(-VALIDATION_LIMITS.recentChatContextCount)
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

    return parseAndValidateAiJson(
      response.text,
      ChatModificationResultSchema,
      'Ask Your Planner',
    );
  });
}
