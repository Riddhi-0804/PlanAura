import { z } from 'zod';
import {
  ALLOWED_AUDIT_AREAS,
  ALLOWED_BUDGET_CATEGORIES,
  ALLOWED_CHECKLIST_PHASES,
  ALLOWED_CURRENCIES,
  ALLOWED_SCHEDULE_CATEGORIES,
  AUTH_CONFIG,
  VALIDATION_LIMITS,
} from './config.ts';
import { ValidationError } from './errors.ts';
import type { CurrencyCode } from '../src/types.ts';

const ScheduleCategorySchema = z.enum(ALLOWED_SCHEDULE_CATEGORIES);
const BudgetCategorySchema = z.enum(ALLOWED_BUDGET_CATEGORIES);
const ChecklistPhaseSchema = z.enum(ALLOWED_CHECKLIST_PHASES);
const AuditAreaSchema = z.enum(ALLOWED_AUDIT_AREAS);

export const ScheduleItemSchema = z.object({
  id: z.string().min(1),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
  title: z.string().min(1),
  owner: z.string().min(1),
  location: z.string().min(1),
  notes: z.string(),
  category: ScheduleCategorySchema,
});

export const BudgetItemSchema = z.object({
  id: z.string().min(1),
  category: BudgetCategorySchema,
  item: z.string().min(1),
  estimatedCost: z.number().finite().min(0),
  notes: z.string(),
});

export const ChecklistItemSchema = z.object({
  id: z.string().min(1),
  phase: ChecklistPhaseSchema,
  task: z.string().min(1),
  deadline: z.string().min(1),
  owner: z.string().min(1),
  completed: z.boolean(),
});

export const AuditLogDraftSchema = z.object({
  id: z.string().min(1),
  severity: z.enum(['high', 'medium']),
  area: AuditAreaSchema,
  issueDetected: z.string().min(1),
  resolutionApplied: z.string().min(1),
});

// ============================================================================
// Incoming API Request Schemas
// ============================================================================

export const RegisterRequestSchema = z.object({
  name: z
    .string({ message: 'Please enter a name between 2 and 80 characters.' })
    .trim()
    .min(VALIDATION_LIMITS.minNameLength, 'Please enter a name between 2 and 80 characters.')
    .max(VALIDATION_LIMITS.maxNameLength, 'Please enter a name between 2 and 80 characters.'),
  email: z
    .string({ message: 'Please enter a valid email address.' })
    .trim()
    .max(VALIDATION_LIMITS.maxEmailLength, 'Please enter a valid email address.')
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address.'),
  password: z
    .string({ message: `Password must be at least ${AUTH_CONFIG.minPasswordLength} characters long.` })
    .min(
      AUTH_CONFIG.minPasswordLength,
      `Password must be at least ${AUTH_CONFIG.minPasswordLength} characters long.`,
    )
    .max(
      AUTH_CONFIG.maxPasswordLength,
      `Password must be at most ${AUTH_CONFIG.maxPasswordLength} characters long.`,
    ),
});

export const LoginRequestSchema = z.object({
  email: z.string({ message: 'Email and password are required.' }).trim().min(1, 'Email and password are required.'),
  password: z.string({ message: 'Email and password are required.' }).min(1, 'Email and password are required.'),
});

function isValidEventDateString(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < VALIDATION_LIMITS.minDateLength || trimmed.length > VALIDATION_LIMITS.maxDateLength) {
    return false;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(trimmed);
  }
  const fallbackParsed = new Date(trimmed);
  return !Number.isNaN(fallbackParsed.getTime());
}

export const GenerateEventRequestSchema = z.object({
  eventType: z
    .string({ message: 'Please select or enter a valid event type.' })
    .trim()
    .min(VALIDATION_LIMITS.minEventTypeLength, 'Please select or enter a valid event type.')
    .max(VALIDATION_LIMITS.maxEventTypeLength, 'Please select or enter a valid event type.'),
  eventDate: z
    .string({ message: 'Please provide a valid event date.' })
    .trim()
    .refine(isValidEventDateString, 'Please provide a valid event date.'),
  totalBudget: z.coerce
    .number({ message: 'Total budget must be a positive number.' })
    .refine(
      (n) => Number.isFinite(n) && n > 0 && n <= VALIDATION_LIMITS.maxBudget,
      'Total budget must be a positive number.',
    ),
  currency: z
    .unknown()
    .optional()
    .transform((val): CurrencyCode =>
      typeof val === 'string' && ALLOWED_CURRENCIES.includes(val as CurrencyCode)
        ? (val as CurrencyCode)
        : 'USD',
    ),
  guestCount: z.coerce
    .number({ message: 'Guest count must be a whole number of at least 1.' })
    .refine(
      (n) => Number.isInteger(n) && n >= 1 && n <= VALIDATION_LIMITS.maxGuests,
      'Guest count must be a whole number of at least 1.',
    ),
  notes: z
    .unknown()
    .optional()
    .transform((val) =>
      typeof val === 'string' ? val.trim().slice(0, VALIDATION_LIMITS.maxNotesLength) : '',
    ),
  resumeFrom: z.enum(['mastermind', 'workhorse', 'devils_advocate', 'revision']).optional(),
  checkpoint: z
    .object({
      mastermind: z.unknown().optional(),
      draft: z.unknown().optional(),
      audit: z.unknown().optional(),
    })
    .optional(),
});

export const PatchEventPlanRequestSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1)
    .max(VALIDATION_LIMITS.maxTitleLength)
    .optional(),
  totalBudget: z.number().finite().min(0).max(VALIDATION_LIMITS.maxBudget).optional(),
  guestCount: z.number().int().min(1).max(VALIDATION_LIMITS.maxGuests).optional(),
  schedule: z.array(ScheduleItemSchema).max(VALIDATION_LIMITS.maxScheduleItems).optional(),
  budgetSplit: z.array(BudgetItemSchema).max(VALIDATION_LIMITS.maxBudgetItems).optional(),
  checklist: z.array(ChecklistItemSchema).max(VALIDATION_LIMITS.maxChecklistItems).optional(),
});

export const ChatRequestSchema = z.object({
  message: z
    .string({ message: 'Please enter a valid instruction (2–1000 characters).' })
    .trim()
    .min(
      VALIDATION_LIMITS.minChatMessageLength,
      'Please enter a valid instruction (2–1000 characters).',
    )
    .max(
      VALIDATION_LIMITS.maxChatMessageLength,
      'Please enter a valid instruction (2–1000 characters).',
    ),
});

// ============================================================================
// Structured AI Output Schemas
// ============================================================================

export const MastermindOutputSchema = z.object({
  strategySummary: z.string().min(1),
  subTasks: z.array(z.string().min(1)).min(1),
  budgetGuidance: z.string().min(1),
  primaryRisks: z.array(z.string().min(1)).min(1),
});

export const WorkhorseDraftOutputSchema = z.object({
  title: z.string().min(1),
  schedule: z.array(ScheduleItemSchema),
  budgetSplit: z.array(BudgetItemSchema),
  checklist: z.array(ChecklistItemSchema),
});

export const DevilsAdvocateCritiqueSchema = z.object({
  id: z.string().min(1),
  severity: z.enum(['high', 'medium']),
  area: AuditAreaSchema,
  issue: z.string().min(1),
  recommendation: z.string().min(1),
});

export const DevilsAdvocateOutputSchema = z.object({
  critiques: z.array(DevilsAdvocateCritiqueSchema),
  overallAssessment: z.string().min(1),
});

export const RevisionOutputSchema = z.object({
  schedule: z.array(ScheduleItemSchema),
  budgetSplit: z.array(BudgetItemSchema),
  checklist: z.array(ChecklistItemSchema),
  auditLogs: z.array(AuditLogDraftSchema),
  approvalBadgeText: z.string().min(1),
});

export const ChatModificationResultSchema = z.object({
  workhorseReply: z.string().min(1),
  updatedGuestCount: z.number().int().positive().nullish(),
  updatedTotalBudget: z.number().finite().positive().nullish(),
  updatedEventDate: z.string().nullish(),
  schedule: z.array(ScheduleItemSchema),
  budgetSplit: z.array(BudgetItemSchema),
  checklist: z.array(ChecklistItemSchema),
  devilsAdvocateHasNewRisk: z.boolean(),
  devilsAdvocateComment: z.string(),
  newAuditEntry: z
    .object({
      severity: z.enum(['high', 'medium']),
      area: AuditAreaSchema,
      issueDetected: z.string().min(1),
      resolutionApplied: z.string().min(1),
    })
    .nullish(),
});

/**
 * Validates an incoming Express request payload against a Zod schema,
 * throwing a clean ValidationError with the first human-readable error message.
 */
export function validateRequestPayload<T>(schema: z.ZodType<T>, rawBody: unknown): T {
  const result = schema.safeParse(rawBody ?? {});
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    throw new ValidationError(firstIssue?.message || 'Invalid request input.');
  }
  return result.data;
}

/**
 * Parses and schema-validates JSON returned by a Gemini model stage.
 * Throws a descriptive non-transient error if output is empty, malformed JSON,
 * or fails structural validation so corrupt data never reaches the database.
 */
export function parseAndValidateAiJson<T>(
  text: string | undefined,
  schema: z.ZodType<T>,
  stageName: string,
): T {
  if (!text || !text.trim()) {
    throw new Error(`${stageName} returned an empty response from the model.`);
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(text.trim());
  } catch {
    throw new Error(`${stageName} returned malformed JSON output.`);
  }

  const validated = schema.safeParse(parsedJson);
  if (!validated.success) {
    const issueSummary = validated.error.issues
      .slice(0, 3)
      .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
      .join('; ');
    throw new Error(`${stageName} returned invalid structured data (${issueSummary}).`);
  }

  return validated.data;
}
