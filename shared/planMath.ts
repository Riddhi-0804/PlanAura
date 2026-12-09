import type {
  AuditLogEntry,
  BudgetCategory,
  BudgetItem,
  ChecklistItem,
} from '../src/types.ts';

export interface BudgetMetrics {
  allocatedTotal: number;
  remaining: number;
  isOverBudget: boolean;
  perGuest: number;
  categoryTotals: Array<{ category: BudgetCategory; value: number }>;
}

/**
 * Computes total planned spend, remaining budget, per-guest cost, and grouped category totals.
 */
export function calculateBudgetMetrics(
  totalBudget: number,
  guestCount: number,
  budgetSplit: BudgetItem[],
): BudgetMetrics {
  const allocatedTotal = budgetSplit.reduce(
    (sum, item) => sum + Number(item.estimatedCost || 0),
    0,
  );
  const remaining = totalBudget - allocatedTotal;
  const isOverBudget = remaining < 0;
  const perGuest = allocatedTotal / Math.max(1, guestCount);

  const grouped = new Map<BudgetCategory, number>();
  for (const item of budgetSplit) {
    grouped.set(
      item.category,
      (grouped.get(item.category) ?? 0) + Number(item.estimatedCost || 0),
    );
  }

  const categoryTotals = Array.from(grouped.entries())
    .filter(([, value]) => value > 0)
    .map(([category, value]) => ({ category, value }));

  return {
    allocatedTotal,
    remaining,
    isOverBudget,
    perGuest,
    categoryTotals,
  };
}

export interface ChecklistProgress {
  completedCount: number;
  totalCount: number;
  completionPct: number;
}

/**
 * Computes checklist completion counts and rounded percentage (0-100).
 */
export function calculateChecklistProgress(checklist: ChecklistItem[]): ChecklistProgress {
  const totalCount = checklist.length;
  const completedCount = checklist.filter((item) => item.completed).length;
  const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return {
    completedCount,
    totalCount,
    completionPct,
  };
}

/**
 * Formats a human-friendly countdown string relative to a reference date (defaults to today).
 */
export function formatCountdownLabel(
  eventDate: string,
  referenceDate: Date = new Date(),
): string {
  const today = new Date(referenceDate);
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${eventDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) {
    return 'Date set';
  }
  const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays > 1) return `${diffDays} days away`;
  if (diffDays === 1) return 'Tomorrow!';
  if (diffDays === 0) return 'Today!';
  return `${Math.abs(diffDays)}d ago`;
}

/**
 * Returns true when planned spending stays within budget and no safety audit logs remain flagged.
 */
export function computeWorkspaceHealth(
  totalBudget: number,
  budgetSplit: BudgetItem[],
  auditLogs: AuditLogEntry[],
): boolean {
  const { isOverBudget } = calculateBudgetMetrics(totalBudget, 1, budgetSplit);
  const hasFlaggedAudit = auditLogs.some((entry) => entry.status === 'flagged');
  return !isOverBudget && !hasFlaggedAudit;
}
