export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'CAD' | 'AUD';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  USD: { code: 'USD', symbol: '$', label: 'USD ($)' },
  EUR: { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  GBP: { code: 'GBP', symbol: '£', label: 'GBP (£)' },
  INR: { code: 'INR', symbol: '₹', label: 'INR (₹)' },
  CAD: { code: 'CAD', symbol: 'CA$', label: 'CAD (CA$)' },
  AUD: { code: 'AUD', symbol: 'A$', label: 'AUD (A$)' },
};

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  isDemo?: boolean;
  preferences: {
    defaultCurrency: CurrencyCode;
  };
  createdAt: string;
}

export interface EventRecord {
  id: string;
  userId: string;
  title: string;
  eventType: string;
  eventDate: string;
  totalBudget: number;
  currency: CurrencyCode;
  guestCount: number;
  notes: string;
  status: 'approved' | 'draft';
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleItem {
  id: string;
  startTime: string;
  endTime: string;
  title: string;
  owner: string;
  location: string;
  notes: string;
  category: 'Logistics' | 'Program' | 'Catering' | 'Networking' | 'Buffer';
}

export type BudgetCategory = 'Venue' | 'Food' | 'Decor' | 'Tech/AV' | 'Contingency' | 'Program';

export interface BudgetItem {
  id: string;
  category: BudgetCategory;
  item: string;
  estimatedCost: number;
  notes: string;
}

export type ChecklistPhase = 'Pre-event' | 'Day-of' | 'Post-event';

export interface ChecklistItem {
  id: string;
  phase: ChecklistPhase;
  task: string;
  deadline: string;
  owner: string;
  completed: boolean;
}

export interface AuditLogEntry {
  id: string;
  severity: 'high' | 'medium';
  area: 'Schedule' | 'Budget' | 'Checklist' | 'Operations';
  issueDetected: string;
  resolutionApplied: string;
  status: 'resolved' | 'flagged';
  timestamp: string;
}

export interface EventPlan {
  eventId: string;
  strategySummary: string;
  subTasks: string[];
  schedule: ScheduleItem[];
  budgetSplit: BudgetItem[];
  checklist: ChecklistItem[];
  agentAuditLogs: AuditLogEntry[];
  approvalBadgeText: string;
  updatedAt: string;
}

export type ChatSender = 'user' | 'mastermind' | 'workhorse' | 'devils_advocate';

export interface ChatMessage {
  id: string;
  eventId: string;
  sender: ChatSender;
  message: string;
  timestamp: string;
}

export interface EventWorkspaceData {
  event: EventRecord;
  plan: EventPlan;
  messages: ChatMessage[];
}

export interface AgentActivityStep {
  id: string;
  agent: 'mastermind' | 'workhorse' | 'devils_advocate' | 'revision';
  title: string;
  status: 'pending' | 'running' | 'completed' | 'warning';
  summary?: string;
  details?: string[];
  critiques?: {
    severity: 'high' | 'medium';
    area: string;
    issue: string;
    recommendation: string;
  }[];
}
