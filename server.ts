import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  type DevilsAdvocateOutput,
  formatFriendlyAIError,
  type MastermindOutput,
  runDevilsAdvocateAgent,
  runDynamicChatModification,
  runMastermindAgent,
  runWorkhorseAgent,
  runWorkhorseRevisionLoop,
  type WorkhorseDraftOutput,
} from './server/agents.ts';
import {
  type AuthenticatedRequest,
  hashPassword,
  requireAuth,
  signAuthToken,
  verifyPassword,
} from './server/auth.ts';
import {
  createUser,
  deleteEventWorkspace,
  DEMO_USER_EMAIL,
  findUserByEmail,
  findUserById,
  getEventWorkspace,
  listUserEvents,
  saveNewEventWorkspace,
  toPublicUser,
  updateEventWorkspace,
} from './server/store.ts';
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
  ScheduleItem,
} from './src/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD'];

const app = express();
app.use(express.json({ limit: '2mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Auth routes
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body ?? {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    res.status(400).json({ error: 'Please enter a name between 2 and 80 characters.' });
    return;
  }
  if (
    typeof email !== 'string' ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    email.trim().length > 160
  ) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const existing = findUserByEmail(email.trim());
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const user = createUser(name.trim(), email.trim(), hashPassword(password));
  const token = signAuthToken(user.id, user.email);
  res.status(201).json({ token, user: toPublicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const user = findUserByEmail(email.trim());
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const token = signAuthToken(user.id, user.email);
  res.json({ token, user: toPublicUser(user) });
});

app.post('/api/auth/demo', (_req, res) => {
  const demoUser = findUserByEmail(DEMO_USER_EMAIL);
  if (!demoUser) {
    res.status(500).json({ error: 'Demo workspace could not be initialized.' });
    return;
  }
  const token = signAuthToken(demoUser.id, demoUser.email);
  res.json({ token, user: toPublicUser(demoUser) });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user ? findUserById(req.user.id) : undefined;
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  res.json({ user: toPublicUser(user) });
});

// Event CRUD routes
app.get('/api/events', requireAuth, (req: AuthenticatedRequest, res) => {
  const events = listUserEvents(req.user!.id);
  res.json({ events });
});

app.get('/api/events/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const eventId = String(req.params.id ?? '');
  const workspace = getEventWorkspace(eventId, req.user!.id);
  if (!workspace) {
    res.status(404).json({ error: 'Event workspace not found.' });
    return;
  }
  res.json(workspace);
});

app.delete('/api/events/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const eventId = String(req.params.id ?? '');
  const deleted = deleteEventWorkspace(eventId, req.user!.id);
  if (!deleted) {
    res.status(404).json({ error: 'Event workspace not found.' });
    return;
  }
  res.json({ ok: true });
});

app.patch('/api/events/:id/plan', requireAuth, (req: AuthenticatedRequest, res) => {
  const eventId = String(req.params.id ?? '');
  const body = req.body ?? {};

  const eventPatch: Partial<EventRecord> = {};
  if (typeof body.title === 'string' && body.title.trim().length > 0) {
    eventPatch.title = body.title.trim().slice(0, 140);
  }
  if (typeof body.totalBudget === 'number' && Number.isFinite(body.totalBudget) && body.totalBudget >= 0) {
    eventPatch.totalBudget = body.totalBudget;
  }
  if (typeof body.guestCount === 'number' && Number.isInteger(body.guestCount) && body.guestCount > 0) {
    eventPatch.guestCount = body.guestCount;
  }

  const planPatch: Partial<EventPlan> = {};
  if (Array.isArray(body.schedule)) {
    planPatch.schedule = body.schedule;
  }
  if (Array.isArray(body.budgetSplit)) {
    planPatch.budgetSplit = body.budgetSplit;
  }
  if (Array.isArray(body.checklist)) {
    planPatch.checklist = body.checklist;
  }

  const updated = updateEventWorkspace(eventId, req.user!.id, {
    eventPatch: Object.keys(eventPatch).length > 0 ? eventPatch : undefined,
    planPatch: Object.keys(planPatch).length > 0 ? planPatch : undefined,
  });

  if (!updated) {
    res.status(404).json({ error: 'Event workspace not found.' });
    return;
  }

  res.json(updated);
});

const ALLOWED_SCHEDULE_CATEGORIES = new Set<ScheduleItem['category']>([
  'Logistics',
  'Program',
  'Catering',
  'Networking',
  'Buffer',
]);
const ALLOWED_BUDGET_CATEGORIES = new Set<BudgetCategory>([
  'Venue',
  'Food',
  'Decor',
  'Tech/AV',
  'Contingency',
  'Program',
]);
const ALLOWED_CHECKLIST_PHASES = new Set<ChecklistPhase>(['Pre-event', 'Day-of', 'Post-event']);

function strOrDefault(val: unknown, fallback: string, maxLen: number): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : fallback;
}

app.post('/api/events/import', requireAuth, (req: AuthenticatedRequest, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ error: 'Please provide a valid JSON plan object to import.' });
    return;
  }

  const rawEvent =
    body.event && typeof body.event === 'object' && !Array.isArray(body.event)
      ? (body.event as Record<string, unknown>)
      : (body as Record<string, unknown>);
  const rawPlan =
    body.plan && typeof body.plan === 'object' && !Array.isArray(body.plan)
      ? (body.plan as Record<string, unknown>)
      : (body as Record<string, unknown>);

  const rawTitle = strOrDefault(rawEvent.title ?? body.title, '', 140);
  const rawType = strOrDefault(rawEvent.eventType ?? body.eventType, 'Custom Event', 80);
  const rawDate = strOrDefault(
    rawEvent.eventDate ?? body.eventDate,
    new Date().toISOString().slice(0, 10),
    40,
  );
  const rawBudget = Number(rawEvent.totalBudget ?? body.totalBudget);
  const rawGuests = Number(rawEvent.guestCount ?? body.guestCount);
  const rawCurrency = String(rawEvent.currency ?? body.currency ?? 'USD').toUpperCase() as CurrencyCode;

  const hasPlanArrays =
    Array.isArray(rawPlan.schedule) ||
    Array.isArray(rawPlan.budgetSplit) ||
    Array.isArray(rawPlan.checklist);

  if (!rawTitle && !hasPlanArrays) {
    res.status(400).json({
      error:
        'That file does not look like a PlanAura event plan. Make sure it includes an event title, schedule, budget, or checklist.',
    });
    return;
  }

  const totalBudget =
    Number.isFinite(rawBudget) && rawBudget > 0 && rawBudget <= 100_000_000 ? rawBudget : 5000;
  const guestCount =
    Number.isInteger(rawGuests) && rawGuests >= 1 && rawGuests <= 100_000
      ? rawGuests
      : Number.isFinite(rawGuests) && rawGuests >= 1
        ? Math.min(100_000, Math.round(rawGuests))
        : 50;
  const currency: CurrencyCode = ALLOWED_CURRENCIES.includes(rawCurrency) ? rawCurrency : 'USD';

  const schedule: ScheduleItem[] = Array.isArray(rawPlan.schedule)
    ? rawPlan.schedule.slice(0, 100).map((item, idx) => {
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
          category: ALLOWED_SCHEDULE_CATEGORIES.has(cat) ? cat : 'Program',
        };
      })
    : [];

  const budgetSplit: BudgetItem[] = Array.isArray(rawPlan.budgetSplit)
    ? rawPlan.budgetSplit.slice(0, 100).map((item, idx) => {
        const b = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const cat = String(b.category ?? '') as BudgetCategory;
        const cost = Number(b.estimatedCost);
        return {
          id: `bud_${crypto.randomUUID()}`,
          category: ALLOWED_BUDGET_CATEGORIES.has(cat) ? cat : 'Contingency',
          item: strOrDefault(b.item, `Budget Item ${idx + 1}`, 160),
          estimatedCost: Number.isFinite(cost) && cost >= 0 && cost <= 100_000_000 ? cost : 0,
          notes: typeof b.notes === 'string' ? b.notes.trim().slice(0, 500) : '',
        };
      })
    : [];

  const checklist: ChecklistItem[] = Array.isArray(rawPlan.checklist)
    ? rawPlan.checklist.slice(0, 150).map((item, idx) => {
        const c = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const phase = String(c.phase ?? '') as ChecklistPhase;
        return {
          id: `chk_${crypto.randomUUID()}`,
          phase: ALLOWED_CHECKLIST_PHASES.has(phase) ? phase : 'Pre-event',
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
    ? rawPlan.agentAuditLogs.slice(0, 50).map((item) => {
        const a = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const area = String(a.area ?? '') as AuditLogEntry['area'];
        return {
          id: `aud_${crypto.randomUUID()}`,
          severity: a.severity === 'high' ? 'high' : 'medium',
          area:
            area === 'Schedule' || area === 'Budget' || area === 'Checklist' || area === 'Operations'
              ? area
              : 'Operations',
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
        .slice(0, 20)
        .map((t) => t.trim().slice(0, 240))
    : ['Review imported timeline, budget allocations, and checklist owners.'];

  const event: EventRecord = {
    id: eventId,
    userId: req.user!.id,
    title,
    eventType: rawType,
    eventDate: rawDate,
    totalBudget,
    currency,
    guestCount,
    notes: typeof rawEvent.notes === 'string' ? rawEvent.notes.trim().slice(0, 1200) : '',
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
      ? rawMessages.slice(-20).map((m: unknown, i: number) => {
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

  saveNewEventWorkspace(event, plan, initialMessages);
  res.status(201).json({ event, plan, messages: initialMessages });
});

// Multi-Agent Pipeline (SSE stream with checkpoint resume)
app.post('/api/events/generate', requireAuth, async (req: AuthenticatedRequest, res) => {
  const {
    eventType,
    eventDate,
    totalBudget,
    currency,
    guestCount,
    notes,
    resumeFrom,
    checkpoint,
  } = req.body ?? {};

  if (typeof eventType !== 'string' || eventType.trim().length < 2 || eventType.trim().length > 80) {
    res.status(400).json({ error: 'Please select or enter a valid event type.' });
    return;
  }
  if (typeof eventDate !== 'string' || eventDate.trim().length < 4 || eventDate.trim().length > 40) {
    res.status(400).json({ error: 'Please provide a valid event date.' });
    return;
  }
  const parsedBudget = Number(totalBudget);
  if (!Number.isFinite(parsedBudget) || parsedBudget <= 0 || parsedBudget > 100_000_000) {
    res.status(400).json({ error: 'Total budget must be a positive number.' });
    return;
  }
  const parsedGuests = Number(guestCount);
  if (!Number.isInteger(parsedGuests) || parsedGuests < 1 || parsedGuests > 100_000) {
    res.status(400).json({ error: 'Guest count must be a whole number of at least 1.' });
    return;
  }
  const safeCurrency: CurrencyCode = ALLOWED_CURRENCIES.includes(currency) ? currency : 'USD';
  const safeNotes = typeof notes === 'string' ? notes.trim().slice(0, 1200) : '';

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (type: string, payload: unknown) => {
    res.write(`event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  const input = {
    eventType: eventType.trim(),
    eventDate: eventDate.trim(),
    totalBudget: parsedBudget,
    currency: safeCurrency,
    guestCount: parsedGuests,
    notes: safeNotes,
  };

  type PipelineStep = 'mastermind' | 'workhorse' | 'devils_advocate' | 'revision';
  let currentStage: PipelineStep = 'mastermind';

  try {
    let mastermind: MastermindOutput | undefined = checkpoint?.mastermind;
    let draft: WorkhorseDraftOutput | undefined = checkpoint?.draft;
    let audit: DevilsAdvocateOutput | undefined = checkpoint?.audit;

    // 1. The Planner (Mastermind)
    if (!mastermind || resumeFrom === 'mastermind' || !resumeFrom) {
      currentStage = 'mastermind';
      sendEvent('agent_step', {
        agent: 'mastermind',
        status: 'running',
        message: 'Looking at your guest count, budget per person, and overall event flow...',
      });
      mastermind = await runMastermindAgent(input);
      sendEvent('agent_step', {
        agent: 'mastermind',
        status: 'completed',
        summary: mastermind.strategySummary,
        details: mastermind.subTasks,
        checkpoint: { mastermind },
      });
    }

    // 2. The Organizer (Workhorse)
    if (
      !draft ||
      resumeFrom === 'mastermind' ||
      resumeFrom === 'workhorse' ||
      !resumeFrom
    ) {
      currentStage = 'workhorse';
      sendEvent('agent_step', {
        agent: 'workhorse',
        status: 'running',
        message: 'Putting together your hour-by-hour schedule, budget split, and to-do list...',
      });
      draft = await runWorkhorseAgent(input, mastermind);
      sendEvent('agent_step', {
        agent: 'workhorse',
        status: 'completed',
        summary: `Put together "${draft.title}" with ${draft.schedule.length} schedule blocks, ${draft.budgetSplit.length} budget items, and ${draft.checklist.length} to-do tasks.`,
        checkpoint: { draft },
      });
    }

    // 3. The Safety Checker (Devil's Advocate)
    if (
      !audit ||
      resumeFrom === 'mastermind' ||
      resumeFrom === 'workhorse' ||
      resumeFrom === 'devils_advocate' ||
      !resumeFrom
    ) {
      currentStage = 'devils_advocate';
      sendEvent('agent_step', {
        agent: 'devils_advocate',
        status: 'running',
        message: 'Double-checking timing buffers, hidden costs, and easy-to-miss essentials...',
      });
      audit = await runDevilsAdvocateAgent(input, draft);
      sendEvent('agent_step', {
        agent: 'devils_advocate',
        status: 'warning',
        summary: audit.overallAssessment,
        critiques: audit.critiques,
        checkpoint: { audit },
      });
    }

    // 4. Double-Checking & Polishing
    currentStage = 'revision';
    sendEvent('agent_step', {
      agent: 'revision',
      status: 'running',
      message: `Fixing ${audit.critiques.length} potential snag${audit.critiques.length === 1 ? '' : 's'} and polishing the final plan...`,
    });
    const revised = await runWorkhorseRevisionLoop(input, draft, audit);
    sendEvent('agent_step', {
      agent: 'revision',
      status: 'completed',
      summary: `All ${revised.auditLogs.length} safety checks resolved. Your plan is ready to go!`,
    });

    const now = new Date().toISOString();
    const eventId = `evt_${crypto.randomUUID()}`;

    const event: EventRecord = {
      id: eventId,
      userId: req.user!.id,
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

    saveNewEventWorkspace(event, plan, initialMessages);

    sendEvent('complete', {
      event,
      plan,
      messages: initialMessages,
    });
    res.end();
  } catch (err) {
    const friendly = formatFriendlyAIError(err);
    sendEvent('pipeline_error', {
      error: friendly.message,
      failedStep: currentStage,
      statusCode: friendly.statusCode,
    });
    res.end();
  }
});

// Dynamic AI Chat Modification
app.post('/api/events/:id/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
  const eventId = String(req.params.id ?? '');
  const { message } = req.body ?? {};
  if (typeof message !== 'string' || message.trim().length < 2 || message.trim().length > 1000) {
    res.status(400).json({ error: 'Please enter a valid instruction (2–1000 characters).' });
    return;
  }

  const workspace = getEventWorkspace(eventId, req.user!.id);
  if (!workspace) {
    res.status(404).json({ error: 'Event workspace not found.' });
    return;
  }

  try {
    const result = await runDynamicChatModification(
      workspace.event,
      workspace.plan,
      message.trim(),
      workspace.messages,
    );

    const now = new Date().toISOString();
    const newMessages: ChatMessage[] = [
      {
        id: `msg_${crypto.randomUUID()}`,
        eventId,
        sender: 'user',
        message: message.trim(),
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

    const updatedWorkspace = updateEventWorkspace(eventId, req.user!.id, {
      eventPatch: Object.keys(eventPatch).length > 0 ? eventPatch : undefined,
      planPatch: {
        schedule: result.schedule,
        budgetSplit: result.budgetSplit,
        checklist: result.checklist,
        agentAuditLogs: updatedAuditLogs,
      },
      newMessages,
    });

    res.json(updatedWorkspace);
  } catch (err) {
    const friendly = formatFriendlyAIError(err);
    res.status(friendly.statusCode).json({ error: friendly.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: hmrDisabled ? false : undefined,
      },
      appType: 'spa',
    });

    if (hmrDisabled) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed?.code) {
            next();
            return;
          }
          const patchedCode = transformed.code.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket connection disabled when DISABLE_HMR=true */',
          );
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.send(patchedCode);
        } catch {
          next();
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PlanAura server listening on http://localhost:${PORT}`);
  });
}

startServer();
