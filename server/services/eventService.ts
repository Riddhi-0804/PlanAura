import crypto from 'node:crypto';
import {
  type ChatModificationResult,
  type DevilsAdvocateOutput,
  type EventGenerationInput,
  type MastermindOutput,
  type RevisionOutput,
  runDevilsAdvocateAgent,
  runDynamicChatModification,
  runMastermindAgent,
  runWorkhorseAgent,
  runWorkhorseRevisionLoop,
  type WorkhorseDraftOutput,
} from '../agents.ts';
import {
  ALLOWED_AUDIT_AREAS,
  ALLOWED_BUDGET_CATEGORIES,
  ALLOWED_CHECKLIST_PHASES,
  ALLOWED_CURRENCIES,
  ALLOWED_SCHEDULE_CATEGORIES,
  VALIDATION_LIMITS,
} from '../config.ts';
import { NotFoundError, ValidationError } from '../errors.ts';
import {
  getEventWorkspace,
  saveNewEventWorkspace,
  updateEventWorkspace,
} from '../store.ts';
import type {
  AuditLogEntry,
  BudgetCategory,
  BudgetItem,
  ChatMessage,
  ChecklistItem,
  ChecklistPhase,
  CurrencyCode,
  EventPlan,
  EventRecord,
  EventWorkspaceData,
  ScheduleItem,
} from '../../src/types.ts';

export type PipelineStep = 'mastermind' | 'workhorse' | 'devils_advocate' | 'revision';

export interface PipelineCheckpoint {
  mastermind?: MastermindOutput;
  draft?: WorkhorseDraftOutput;
  audit?: DevilsAdvocateOutput;
}

export interface AgentStreamStepPayload {
  agent: PipelineStep;
  status: 'running' | 'completed' | 'warning';
  message?: string;
  summary?: string;
  details?: string[];
  checkpoint?: PipelineCheckpoint;
  critiques?: DevilsAdvocateOutput['critiques'];
}

export interface EventStoreAdapter {
  getEventWorkspace: typeof getEventWorkspace;
  saveNewEventWorkspace: typeof saveNewEventWorkspace;
  updateEventWorkspace: typeof updateEventWorkspace;
}

export interface AgentRunnerAdapter {
  runMastermindAgent: (input: EventGenerationInput) => Promise<MastermindOutput>;
  runWorkhorseAgent: (
    input: EventGenerationInput,
    mastermind: MastermindOutput,
  ) => Promise<WorkhorseDraftOutput>;
  runDevilsAdvocateAgent: (
    input: EventGenerationInput,
    draft: WorkhorseDraftOutput,
  ) => Promise<DevilsAdvocateOutput>;
  runWorkhorseRevisionLoop: (
    input: EventGenerationInput,
    draft: WorkhorseDraftOutput,
    audit: DevilsAdvocateOutput,
  ) => Promise<RevisionOutput>;
  runDynamicChatModification: (
    event: EventRecord,
    plan: EventPlan,
    userMessage: string,
    recentMessages: ChatMessage[],
  ) => Promise<ChatModificationResult>;
}

const defaultStore: EventStoreAdapter = {
  getEventWorkspace,
  saveNewEventWorkspace,
  updateEventWorkspace,
};

const defaultAgents: AgentRunnerAdapter = {
  runMastermindAgent,
  runWorkhorseAgent,
  runDevilsAdvocateAgent,
  runWorkhorseRevisionLoop,
  runDynamicChatModification,
};

function strOrDefault(val: unknown, fallback: string, maxLen: number): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : fallback;
}

/**
 * Executes the 4-stage multi-agent event generation pipeline (Mastermind -> Workhorse ->
 * Devil's Advocate -> Revision Loop) with checkpoint resume support and atomic persistence.
 */
export async function runEventGenerationPipeline(
  userId: string,
  request: EventGenerationInput & {
    resumeFrom?: PipelineStep;
    checkpoint?: PipelineCheckpoint;
  },
  onStep: (payload: AgentStreamStepPayload) => void,
  deps: {
    store?: EventStoreAdapter;
    agents?: AgentRunnerAdapter;
    onStageChange?: (stage: PipelineStep) => void;
  } = {},
): Promise<EventWorkspaceData> {
  const store = deps.store ?? defaultStore;
  const agents = deps.agents ?? defaultAgents;
  const { resumeFrom, checkpoint, ...input } = request;

  let mastermind = checkpoint?.mastermind;
  let draft = checkpoint?.draft;
  let audit = checkpoint?.audit;

  // Stage 1: The Planner (Mastermind)
  if (!mastermind || resumeFrom === 'mastermind' || !resumeFrom) {
    deps.onStageChange?.('mastermind');
    onStep({
      agent: 'mastermind',
      status: 'running',
      message: 'Looking at your guest count, budget per person, and overall event flow...',
    });
    mastermind = await agents.runMastermindAgent(input);
    onStep({
      agent: 'mastermind',
      status: 'completed',
      summary: mastermind.strategySummary,
      details: mastermind.subTasks,
      checkpoint: { mastermind },
    });
  }

  // Stage 2: The Organizer (Workhorse)
  if (!draft || resumeFrom === 'mastermind' || resumeFrom === 'workhorse' || !resumeFrom) {
    deps.onStageChange?.('workhorse');
    onStep({
      agent: 'workhorse',
      status: 'running',
      message: 'Putting together your hour-by-hour schedule, budget split, and to-do list...',
    });
    draft = await agents.runWorkhorseAgent(input, mastermind);
    onStep({
      agent: 'workhorse',
      status: 'completed',
      summary: `Put together "${draft.title}" with ${draft.schedule.length} schedule blocks, ${draft.budgetSplit.length} budget items, and ${draft.checklist.length} to-do tasks.`,
      checkpoint: { draft },
    });
  }

  // Stage 3: The Safety Checker (Devil's Advocate)
  if (
    !audit ||
    resumeFrom === 'mastermind' ||
    resumeFrom === 'workhorse' ||
    resumeFrom === 'devils_advocate' ||
    !resumeFrom
  ) {
    deps.onStageChange?.('devils_advocate');
    onStep({
      agent: 'devils_advocate',
      status: 'running',
      message: 'Double-checking timing buffers, hidden costs, and easy-to-miss essentials...',
    });
    audit = await agents.runDevilsAdvocateAgent(input, draft);
    onStep({
      agent: 'devils_advocate',
      status: 'warning',
      summary: audit.overallAssessment,
      critiques: audit.critiques,
      checkpoint: { audit },
    });
  }

  // Stage 4: Automated Revision Loop (Workhorse + Safety Checker reconciliation)
  deps.onStageChange?.('revision');
  onStep({
    agent: 'revision',
    status: 'running',
    message: `Fixing ${audit.critiques.length} potential snag${audit.critiques.length === 1 ? '' : 's'} and polishing the final plan...`,
  });
  const revised = await agents.runWorkhorseRevisionLoop(input, draft, audit);
  onStep({
    agent: 'revision',
    status: 'completed',
    summary: `All ${revised.auditLogs.length} safety checks resolved. Your plan is ready to go!`,
  });

  const now = new Date().toISOString();
  const eventId = `evt_${crypto.randomUUID()}`;

  const event: EventRecord = {
    id: eventId,
    userId,
    title: draft.title,
    eventType: input.eventType,
    eventDate: input.eventDate,
    totalBudget: input.totalBudget,
    currency: input.currency,
    guestCount: input.guestCount,
    notes: input.notes,
    status: 'approved',
    createdAt: now,
    updatedAt: now,
  };

  const plan: EventPlan = {
    eventId,
    strategySummary: mastermind.strategySummary,
    subTasks: mastermind.subTasks,
    schedule: revised.schedule,
    budgetSplit: revised.budgetSplit,
    checklist: revised.checklist,
    agentAuditLogs: revised.auditLogs,
    approvalBadgeText: revised.approvalBadgeText,
    updatedAt: now,
  };

  const initialMessages: ChatMessage[] = [
    {
      id: `msg_${crypto.randomUUID()}`,
      eventId,
      sender: 'mastermind',
      message: mastermind.strategySummary,
      timestamp: now,
    },
    {
      id: `msg_${crypto.randomUUID()}`,
      eventId,
      sender: 'devils_advocate',
      message: `I spotted ${audit.critiques.length} potential snag${audit.critiques.length === 1 ? '' : 's'} (${audit.critiques.map((c) => c.area).join(', ')}) and we smoothed them all out before finalizing.`,
      timestamp: now,
    },
    {
      id: `msg_${crypto.randomUUID()}`,
      eventId,
      sender: 'workhorse',
      message: `All set! "${draft.title}" is organized, double-checked, and saved. Tell me anytime if your guest count changes or you want to tweak the schedule or budget.`,
      timestamp: now,
    },
  ];

  store.saveNewEventWorkspace(event, plan, initialMessages);
  return { event, plan, messages: initialMessages };
}

/**
 * Applies a natural-language chat modification to an existing workspace.
 * Existing persisted state remains untouched if the AI call fails or returns invalid data.
 */
export async function applyChatModificationToWorkspace(
  eventId: string,
  userId: string,
  userMessage: string,
  deps: {
    store?: EventStoreAdapter;
    agents?: AgentRunnerAdapter;
  } = {},
): Promise<EventWorkspaceData> {
  const store = deps.store ?? defaultStore;
  const agents = deps.agents ?? defaultAgents;

  const workspace = store.getEventWorkspace(eventId, userId);
  if (!workspace) {
    throw new NotFoundError('Event workspace not found.');
  }

  const result = await agents.runDynamicChatModification(
    workspace.event,
    workspace.plan,
    userMessage,
    workspace.messages,
  );

  const now = new Date().toISOString();
  const newMessages: ChatMessage[] = [
    {
      id: `msg_${crypto.randomUUID()}`,
      eventId,
      sender: 'user',
      message: userMessage,
      timestamp: now,
    },
    {
      id: `msg_${crypto.randomUUID()}`,
      eventId,
      sender: 'workhorse',
      message: result.workhorseReply,
      timestamp: new Date(Date.now() + 10).toISOString(),
    },
  ];

  if (result.devilsAdvocateComment && result.devilsAdvocateComment.trim().length > 0) {
    newMessages.push({
      id: `msg_${crypto.randomUUID()}`,
      eventId,
      sender: 'devils_advocate',
      message: result.devilsAdvocateComment.trim(),
      timestamp: new Date(Date.now() + 20).toISOString(),
    });
  }

  const eventPatch: Partial<EventRecord> = {};
  if (typeof result.updatedGuestCount === 'number' && result.updatedGuestCount > 0) {
    eventPatch.guestCount = Math.round(result.updatedGuestCount);
  }
  if (typeof result.updatedTotalBudget === 'number' && result.updatedTotalBudget > 0) {
    eventPatch.totalBudget = result.updatedTotalBudget;
  }
  if (typeof result.updatedEventDate === 'string' && result.updatedEventDate.trim().length >= 4) {
    eventPatch.eventDate = result.updatedEventDate.trim();
  }

  const updatedAuditLogs = [...workspace.plan.agentAuditLogs];
  if (result.newAuditEntry) {
    updatedAuditLogs.unshift({
      id: `aud_${crypto.randomUUID()}`,
      severity: result.newAuditEntry.severity,
      area: result.newAuditEntry.area,
      issueDetected: result.newAuditEntry.issueDetected,
      resolutionApplied: result.newAuditEntry.resolutionApplied,
      status: result.devilsAdvocateHasNewRisk ? 'flagged' : 'resolved',
      timestamp: now,
    });
  }

  const updatedWorkspace = store.updateEventWorkspace(eventId, userId, {
    eventPatch: Object.keys(eventPatch).length > 0 ? eventPatch : undefined,
    planPatch: {
      schedule: result.schedule,
      budgetSplit: result.budgetSplit,
      checklist: result.checklist,
      agentAuditLogs: updatedAuditLogs,
    },
    newMessages,
  });

  if (!updatedWorkspace) {
    throw new NotFoundError('Event workspace not found.');
  }

  return updatedWorkspace;
}

/**
 * Patches manual edits to event metadata, schedule, budget split, or checklist.
 */
export function patchWorkspacePlan(
  eventId: string,
  userId: string,
  patch: {
    title?: string;
    totalBudget?: number;
    guestCount?: number;
    schedule?: ScheduleItem[];
    budgetSplit?: BudgetItem[];
    checklist?: ChecklistItem[];
  },
  store: EventStoreAdapter = defaultStore,
): EventWorkspaceData {
  const eventPatch: Partial<EventRecord> = {};
  if (patch.title !== undefined) eventPatch.title = patch.title;
  if (patch.totalBudget !== undefined) eventPatch.totalBudget = patch.totalBudget;
  if (patch.guestCount !== undefined) eventPatch.guestCount = patch.guestCount;

  const planPatch: Partial<EventPlan> = {};
  if (patch.schedule !== undefined) planPatch.schedule = patch.schedule;
  if (patch.budgetSplit !== undefined) planPatch.budgetSplit = patch.budgetSplit;
  if (patch.checklist !== undefined) planPatch.checklist = patch.checklist;

  const updated = store.updateEventWorkspace(eventId, userId, {
    eventPatch: Object.keys(eventPatch).length > 0 ? eventPatch : undefined,
    planPatch: Object.keys(planPatch).length > 0 ? planPatch : undefined,
  });

  if (!updated) {
    throw new NotFoundError('Event workspace not found.');
  }
  return updated;
}

/**
 * Sanitizes, normalizes, and persists an imported JSON plan bundle under the caller's userId
 * with newly generated IDs so duplicate imports never collide.
 */
export function importEventFromPayload(
  userId: string,
  rawBody: unknown,
  store: EventStoreAdapter = defaultStore,
): EventWorkspaceData {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    throw new ValidationError('Please provide a valid JSON plan object to import.');
  }

  const body = rawBody as Record<string, unknown>;
  const rawEvent =
    body.event && typeof body.event === 'object' && !Array.isArray(body.event)
      ? (body.event as Record<string, unknown>)
      : body;
  const rawPlan =
    body.plan && typeof body.plan === 'object' && !Array.isArray(body.plan)
      ? (body.plan as Record<string, unknown>)
      : body;

  const rawTitle = strOrDefault(rawEvent.title ?? body.title, '', VALIDATION_LIMITS.maxTitleLength);
  const rawType = strOrDefault(
    rawEvent.eventType ?? body.eventType,
    'Custom Event',
    VALIDATION_LIMITS.maxEventTypeLength,
  );
  const rawDate = strOrDefault(
    rawEvent.eventDate ?? body.eventDate,
    new Date().toISOString().slice(0, 10),
    VALIDATION_LIMITS.maxDateLength,
  );
  const rawBudget = Number(rawEvent.totalBudget ?? body.totalBudget);
  const rawGuests = Number(rawEvent.guestCount ?? body.guestCount);
  const rawCurrency = String(rawEvent.currency ?? body.currency ?? 'USD').toUpperCase() as CurrencyCode;

  const hasPlanArrays =
    Array.isArray(rawPlan.schedule) ||
    Array.isArray(rawPlan.budgetSplit) ||
    Array.isArray(rawPlan.checklist);

  if (!rawTitle && !hasPlanArrays) {
    throw new ValidationError(
      'That file does not look like a PlanAura event plan. Make sure it includes an event title, schedule, budget, or checklist.',
    );
  }

  const totalBudget =
    Number.isFinite(rawBudget) && rawBudget > 0 && rawBudget <= VALIDATION_LIMITS.maxBudget
      ? rawBudget
      : 5000;
  const guestCount =
    Number.isInteger(rawGuests) && rawGuests >= 1 && rawGuests <= VALIDATION_LIMITS.maxGuests
      ? rawGuests
      : Number.isFinite(rawGuests) && rawGuests >= 1
        ? Math.min(VALIDATION_LIMITS.maxGuests, Math.round(rawGuests))
        : 50;
  const currency: CurrencyCode = ALLOWED_CURRENCIES.includes(rawCurrency) ? rawCurrency : 'USD';

  const scheduleCategorySet = new Set<ScheduleItem['category']>(ALLOWED_SCHEDULE_CATEGORIES);
  const budgetCategorySet = new Set<BudgetCategory>(ALLOWED_BUDGET_CATEGORIES);
  const checklistPhaseSet = new Set<ChecklistPhase>(ALLOWED_CHECKLIST_PHASES);
  const auditAreaSet = new Set<AuditLogEntry['area']>(ALLOWED_AUDIT_AREAS);

  const schedule: ScheduleItem[] = Array.isArray(rawPlan.schedule)
    ? rawPlan.schedule.slice(0, VALIDATION_LIMITS.maxScheduleItems).map((item, idx) => {
        const s = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const cat = String(s.category ?? '') as ScheduleItem['category'];
        return {
          id: `sch_${crypto.randomUUID()}`,
          startTime: strOrDefault(s.startTime, '09:00', 16),
          endTime: strOrDefault(s.endTime, '10:00', 16),
          title: strOrDefault(s.title, `Activity ${idx + 1}`, 160),
          owner: strOrDefault(s.owner, 'Coordinator', 80),
          location: strOrDefault(s.location, 'Main Venue', 120),
          notes: typeof s.notes === 'string' ? s.notes.trim().slice(0, 500) : '',
          category: scheduleCategorySet.has(cat) ? cat : 'Program',
        };
      })
    : [];

  const budgetSplit: BudgetItem[] = Array.isArray(rawPlan.budgetSplit)
    ? rawPlan.budgetSplit.slice(0, VALIDATION_LIMITS.maxBudgetItems).map((item, idx) => {
        const b = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const cat = String(b.category ?? '') as BudgetCategory;
        const cost = Number(b.estimatedCost);
        return {
          id: `bud_${crypto.randomUUID()}`,
          category: budgetCategorySet.has(cat) ? cat : 'Contingency',
          item: strOrDefault(b.item, `Budget Item ${idx + 1}`, 160),
          estimatedCost:
            Number.isFinite(cost) && cost >= 0 && cost <= VALIDATION_LIMITS.maxBudget ? cost : 0,
          notes: typeof b.notes === 'string' ? b.notes.trim().slice(0, 500) : '',
        };
      })
    : [];

  const checklist: ChecklistItem[] = Array.isArray(rawPlan.checklist)
    ? rawPlan.checklist.slice(0, VALIDATION_LIMITS.maxChecklistItems).map((item, idx) => {
        const c = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const phase = String(c.phase ?? '') as ChecklistPhase;
        return {
          id: `chk_${crypto.randomUUID()}`,
          phase: checklistPhaseSet.has(phase) ? phase : 'Pre-event',
          task: strOrDefault(c.task, `Task ${idx + 1}`, 240),
          deadline: strOrDefault(c.deadline, rawDate, 40),
          owner: strOrDefault(c.owner, 'Organizer', 80),
          completed: Boolean(c.completed),
        };
      })
    : [];

  const now = new Date().toISOString();
  const eventId = `evt_${crypto.randomUUID()}`;
  const title = rawTitle || `${rawType} Plan`;

  const agentAuditLogs: AuditLogEntry[] = Array.isArray(rawPlan.agentAuditLogs)
    ? rawPlan.agentAuditLogs.slice(0, VALIDATION_LIMITS.maxAuditLogItems).map((item) => {
        const a = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const area = String(a.area ?? '') as AuditLogEntry['area'];
        return {
          id: `aud_${crypto.randomUUID()}`,
          severity: a.severity === 'high' ? 'high' : 'medium',
          area: auditAreaSet.has(area) ? area : 'Operations',
          issueDetected: strOrDefault(a.issueDetected, 'Imported safety check note', 400),
          resolutionApplied: strOrDefault(a.resolutionApplied, 'Reviewed on import', 400),
          status: a.status === 'flagged' ? 'flagged' : 'resolved',
          timestamp: typeof a.timestamp === 'string' ? a.timestamp : now,
        };
      })
    : [];

  const subTasks: string[] = Array.isArray(rawPlan.subTasks)
    ? rawPlan.subTasks
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .slice(0, VALIDATION_LIMITS.maxSubTasks)
        .map((t) => t.trim().slice(0, 240))
    : ['Review imported timeline, budget allocations, and checklist owners.'];

  const event: EventRecord = {
    id: eventId,
    userId,
    title,
    eventType: rawType,
    eventDate: rawDate,
    totalBudget,
    currency,
    guestCount,
    notes:
      typeof rawEvent.notes === 'string'
        ? rawEvent.notes.trim().slice(0, VALIDATION_LIMITS.maxNotesLength)
        : '',
    status: 'approved',
    createdAt: now,
    updatedAt: now,
  };

  const plan: EventPlan = {
    eventId,
    strategySummary: strOrDefault(
      rawPlan.strategySummary,
      `Imported plan for ${title} (${guestCount} guests, ${totalBudget} ${currency} budget).`,
      1200,
    ),
    subTasks,
    schedule,
    budgetSplit,
    checklist,
    agentAuditLogs,
    approvalBadgeText: 'Ready to Go!',
    updatedAt: now,
  };

  const rawMessages: unknown[] = Array.isArray(body.messages) ? body.messages : [];
  const initialMessages: ChatMessage[] =
    rawMessages.length > 0
      ? rawMessages.slice(-VALIDATION_LIMITS.maxImportedMessages).map((m: unknown, i: number) => {
          const msg = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>;
          const sender = String(msg.sender ?? '');
          const validSender: ChatMessage['sender'] =
            sender === 'user' ||
            sender === 'mastermind' ||
            sender === 'workhorse' ||
            sender === 'devils_advocate'
              ? sender
              : 'workhorse';
          return {
            id: `msg_${crypto.randomUUID()}`,
            eventId,
            sender: validSender,
            message: strOrDefault(msg.message, 'Imported update', 1000),
            timestamp: new Date(Date.now() + i * 5).toISOString(),
          };
        })
      : [
          {
            id: `msg_${crypto.randomUUID()}`,
            eventId,
            sender: 'workhorse',
            message: `I imported "${title}" with ${schedule.length} schedule blocks, ${budgetSplit.length} budget items, and ${checklist.length} to-do tasks. Ask me anytime if you'd like to adjust anything!`,
            timestamp: now,
          },
        ];

  store.saveNewEventWorkspace(event, plan, initialMessages);
  return { event, plan, messages: initialMessages };
}
