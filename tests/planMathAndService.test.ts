import { describe, expect, it } from 'vitest';
import {
  applyChatModificationToWorkspace,
  type AgentRunnerAdapter,
  type EventStoreAdapter,
  importEventFromPayload,
  runEventGenerationPipeline,
} from '../server/services/eventService.ts';
import { ValidationError } from '../server/errors.ts';
import {
  calculateBudgetMetrics,
  calculateChecklistProgress,
  computeWorkspaceHealth,
  formatCountdownLabel,
} from '../shared/planMath.ts';
import type { EventWorkspaceData } from '../src/types.ts';

function createInMemoryStore(initial: EventWorkspaceData[] = []): {
  adapter: EventStoreAdapter;
  db: Map<string, EventWorkspaceData>;
} {
  const db = new Map<string, EventWorkspaceData>();
  for (const ws of initial) {
    db.set(ws.event.id, structuredClone(ws));
  }

  return {
    db,
    adapter: {
      getEventWorkspace(eventId, userId) {
        const ws = db.get(eventId);
        if (!ws || ws.event.userId !== userId) return null;
        return structuredClone(ws);
      },
      saveNewEventWorkspace(event, plan, initialMessages) {
        db.set(event.id, {
          event: structuredClone(event),
          plan: structuredClone(plan),
          messages: structuredClone(initialMessages),
        });
      },
      updateEventWorkspace(eventId, userId, updates) {
        const current = db.get(eventId);
        if (!current || current.event.userId !== userId) return null;
        const next: EventWorkspaceData = {
          event: { ...current.event, ...(updates.eventPatch ?? {}), id: eventId, userId },
          plan: { ...current.plan, ...(updates.planPatch ?? {}), eventId },
          messages: [...current.messages, ...(updates.newMessages ?? [])],
        };
        db.set(eventId, next);
        return structuredClone(next);
      },
    },
  };
}

describe('Shared budget, checklist, countdown, and health calculations', () => {
  it('computes budget remaining, over-budget state, per-guest cost, and category sums', () => {
    const metrics = calculateBudgetMetrics(1000, 25, [
      { id: '1', category: 'Venue', item: 'Room', estimatedCost: 600, notes: '' },
      { id: '2', category: 'Food', item: 'Lunch', estimatedCost: 350, notes: '' },
      { id: '3', category: 'Food', item: 'Drinks', estimatedCost: 150, notes: '' },
    ]);

    expect(metrics.allocatedTotal).toBe(1100);
    expect(metrics.remaining).toBe(-100);
    expect(metrics.isOverBudget).toBe(true);
    expect(metrics.perGuest).toBe(44);
    expect(metrics.categoryTotals).toEqual([
      { category: 'Venue', value: 600 },
      { category: 'Food', value: 500 },
    ]);
  });

  it('computes checklist progress, countdown label, and workspace health', () => {
    expect(
      calculateChecklistProgress([
        { id: '1', phase: 'Pre-event', task: 'Book', deadline: '2026-01-01', owner: 'Me', completed: true },
        { id: '2', phase: 'Day-of', task: 'Setup', deadline: '2026-01-02', owner: 'Me', completed: false },
        { id: '3', phase: 'Post-event', task: 'Thanks', deadline: '2026-01-03', owner: 'Me', completed: true },
      ]),
    ).toEqual({ completedCount: 2, totalCount: 3, completionPct: 67 });

    const ref = new Date('2026-06-10T10:00:00');
    expect(formatCountdownLabel('2026-06-10', ref)).toBe('Today!');
    expect(formatCountdownLabel('2026-06-11', ref)).toBe('Tomorrow!');
    expect(formatCountdownLabel('2026-06-15', ref)).toBe('5 days away');
    expect(formatCountdownLabel('2026-06-08', ref)).toBe('2d ago');

    expect(
      computeWorkspaceHealth(
        1000,
        [{ id: '1', category: 'Venue', item: 'Room', estimatedCost: 900, notes: '' }],
        [{ id: 'a', severity: 'medium', area: 'Budget', issueDetected: 'X', resolutionApplied: 'Y', status: 'flagged', timestamp: '' }],
      ),
    ).toBe(false);
  });
});

describe('Event service: plan import, chat updates, and pipeline checkpoint resume', () => {
  const mockAgents: AgentRunnerAdapter = {
    async runMastermindAgent() {
      return {
        strategySummary: 'Balanced approach.',
        subTasks: ['Book hall', 'Plan food'],
        budgetGuidance: '50% venue, 50% food',
        primaryRisks: ['Rain'],
      };
    },
    async runWorkhorseAgent() {
      return {
        title: 'Garden Workshop',
        schedule: [
          {
            id: 'sch_1',
            startTime: '10:00',
            endTime: '11:00',
            title: 'Opening',
            owner: 'Host',
            location: 'Hall',
            notes: '',
            category: 'Program',
          },
        ],
        budgetSplit: [
          { id: 'bud_1', category: 'Venue', item: 'Hall', estimatedCost: 500, notes: '' },
        ],
        checklist: [
          { id: 'chk_1', phase: 'Pre-event', task: 'Confirm room', deadline: '2027-01-01', owner: 'Host', completed: false },
        ],
      };
    },
    async runDevilsAdvocateAgent() {
      return {
        critiques: [
          {
            id: 'crit_1',
            severity: 'medium',
            area: 'Schedule',
            issue: 'No check-in buffer',
            recommendation: 'Add 15-minute check-in',
          },
        ],
        overallAssessment: 'Looks good with one minor buffer tweak.',
      };
    },
    async runWorkhorseRevisionLoop(_input, draft) {
      return {
        schedule: draft.schedule,
        budgetSplit: draft.budgetSplit,
        checklist: draft.checklist,
        auditLogs: [
          {
            id: 'aud_1',
            severity: 'medium',
            area: 'Schedule',
            issueDetected: 'No check-in buffer',
            resolutionApplied: 'Added buffer',
            status: 'resolved',
            timestamp: '2027-01-01T00:00:00Z',
          },
        ],
        approvalBadgeText: 'Ready to Go!',
      };
    },
    async runDynamicChatModification(_evt, plan) {
      return {
        workhorseReply: 'Updated guest count to 60 and added extra snacks.',
        updatedGuestCount: 60,
        schedule: plan.schedule,
        budgetSplit: [
          ...plan.budgetSplit,
          { id: 'bud_2', category: 'Food', item: 'Snacks', estimatedCost: 200, notes: '' },
        ],
        checklist: plan.checklist,
        devilsAdvocateHasNewRisk: true,
        devilsAdvocateComment: 'Double check seating capacity for 60 guests.',
        newAuditEntry: {
          severity: 'medium',
          area: 'Operations',
          issueDetected: 'Guest count increased to 60',
          resolutionApplied: 'Flagged seating check',
        },
      };
    },
  };

  it('imports valid exported JSON under caller userId and rejects invalid payloads', () => {
    const { adapter } = createInMemoryStore();

    expect(() => importEventFromPayload('user_1', { foo: 'bar' }, adapter)).toThrow(ValidationError);

    const imported = importEventFromPayload(
      'user_1',
      {
        event: {
          id: 'old_id',
          userId: 'other_user',
          title: 'Autumn Gala',
          eventType: 'Corporate Meetup',
          eventDate: '2027-09-12',
          totalBudget: 8000,
          currency: 'EUR',
          guestCount: 80,
        },
        plan: {
          schedule: [{ title: 'Doors Open', startTime: '18:00', endTime: '18:30', category: 'Buffer' }],
          budgetSplit: [{ category: 'Venue', item: 'Main Hall', estimatedCost: 3000 }],
          checklist: [{ phase: 'Pre-event', task: 'Send invites', completed: true }],
        },
      },
      adapter,
    );

    expect(imported.event.id).not.toBe('old_id');
    expect(imported.event.userId).toBe('user_1');
    expect(imported.event.currency).toBe('EUR');
    expect(imported.plan.schedule).toHaveLength(1);
    expect(imported.plan.checklist[0].completed).toBe(true);
  });

  it('runs generation pipeline with checkpoint resume without re-running completed stages', async () => {
    const { adapter } = createInMemoryStore();
    let mastermindCalls = 0;
    const steps: string[] = [];

    const workspace = await runEventGenerationPipeline(
      'user_1',
      {
        eventType: 'Workshop',
        eventDate: '2027-05-01',
        totalBudget: 1500,
        currency: 'USD',
        guestCount: 30,
        notes: '',
        resumeFrom: 'devils_advocate',
        checkpoint: {
          mastermind: await mockAgents.runMastermindAgent({
            eventType: 'Workshop',
            eventDate: '2027-05-01',
            totalBudget: 1500,
            currency: 'USD',
            guestCount: 30,
            notes: '',
          }),
          draft: {
            title: 'Prebuilt Draft',
            schedule: [],
            budgetSplit: [],
            checklist: [],
          },
        },
      },
      (s) => steps.push(`${s.agent}:${s.status}`),
      {
        store: adapter,
        agents: {
          ...mockAgents,
          async runMastermindAgent(i) {
            mastermindCalls += 1;
            return mockAgents.runMastermindAgent(i);
          },
        },
      },
    );

    expect(mastermindCalls).toBe(0);
    expect(workspace.event.title).toBe('Prebuilt Draft');
    expect(steps).toEqual([
      'devils_advocate:running',
      'devils_advocate:warning',
      'revision:running',
      'revision:completed',
    ]);
  });

  it('updates workspace on chat success and keeps DB untouched if AI fails', async () => {
    const { adapter, db } = createInMemoryStore();
    const seeded = importEventFromPayload(
      'user_1',
      {
        title: 'Team Offsite',
        eventType: 'Workshop',
        eventDate: '2027-08-20',
        totalBudget: 4000,
        currency: 'USD',
        guestCount: 40,
        budgetSplit: [{ category: 'Venue', item: 'Room', estimatedCost: 1200 }],
      },
      adapter,
    );

    const updated = await applyChatModificationToWorkspace(
      seeded.event.id,
      'user_1',
      'Increase guests to 60 and add snacks',
      { store: adapter, agents: mockAgents },
    );
    expect(updated.event.guestCount).toBe(60);
    expect(updated.plan.budgetSplit).toHaveLength(2);
    expect(updated.plan.agentAuditLogs[0].status).toBe('flagged');

    const snapshotBeforeFailure = structuredClone(db.get(seeded.event.id));
    await expect(
      applyChatModificationToWorkspace(seeded.event.id, 'user_1', 'Fail request', {
        store: adapter,
        agents: {
          ...mockAgents,
          async runDynamicChatModification() {
            throw new Error('Provider outage');
          },
        },
      }),
    ).rejects.toThrow('Provider outage');

    expect(db.get(seeded.event.id)).toEqual(snapshotBeforeFailure);
  });
});
