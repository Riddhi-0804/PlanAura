import {
  CURRENCIES,
  type BudgetItem,
  type ChecklistItem,
  type CurrencyCode,
  type EventRecord,
  type EventWorkspaceData,
  type ScheduleItem,
  type UserProfile,
} from '../types';

export type PipelineStepName = 'mastermind' | 'workhorse' | 'devils_advocate' | 'revision';

export interface PipelineCheckpoint {
  mastermind?: unknown;
  draft?: unknown;
  audit?: unknown;
}

export function sanitizeFriendlyError(raw: unknown, fallback: string): string {
  const text = raw instanceof Error ? raw.message : typeof raw === 'string' ? raw : '';
  const trimmed = text.trim();
  if (!trimmed) return fallback;

  const lower = trimmed.toLowerCase();
  if (
    trimmed.startsWith('{') ||
    trimmed.startsWith('[') ||
    lower.includes('"code":503') ||
    lower.includes('"code": 503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('resource_exhausted')
  ) {
    return 'Our planning team is extra busy right now due to high traffic. Please try again in a few moments.';
  }

  return trimmed;
}

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const cfg = CURRENCIES[currency] ?? CURRENCIES.USD;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: cfg.code,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${cfg.symbol}${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  }
}

async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(url, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const fallback =
      response.status === 503 || response.status === 429
        ? 'Our planning team is extra busy right now due to high traffic. Please try again in a few moments.'
        : `Something went wrong (${response.status}). Please try again.`;
    throw new Error(sanitizeFriendlyError(data?.error, fallback));
  }
  return data as T;
}

export async function registerUser(
  name: string,
  email: string,
  password: string,
): Promise<{ token: string; user: UserProfile }> {
  return apiFetch('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

export async function loginUser(
  email: string,
  password: string,
): Promise<{ token: string; user: UserProfile }> {
  return apiFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function loginDemoUser(): Promise<{ token: string; user: UserProfile }> {
  return apiFetch('/api/auth/demo', { method: 'POST' });
}

export async function fetchUserEvents(token: string): Promise<EventRecord[]> {
  const data = await apiFetch<{ events: EventRecord[] }>('/api/events', {}, token);
  return data.events;
}

export async function fetchEventWorkspace(
  eventId: string,
  token: string,
): Promise<EventWorkspaceData> {
  return apiFetch<EventWorkspaceData>(`/api/events/${encodeURIComponent(eventId)}`, {}, token);
}

export async function deleteEvent(eventId: string, token: string): Promise<void> {
  await apiFetch(`/api/events/${encodeURIComponent(eventId)}`, { method: 'DELETE' }, token);
}

export async function importEventWorkspace(
  token: string,
  payload: unknown,
): Promise<EventWorkspaceData> {
  return apiFetch<EventWorkspaceData>(
    '/api/events/import',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  );
}

export function exportEventWorkspaceJson(workspace: EventWorkspaceData): void {
  const bundle = {
    version: 1,
    app: 'PlanAura',
    exportedAt: new Date().toISOString(),
    event: workspace.event,
    plan: workspace.plan,
    messages: workspace.messages,
  };
  const json = JSON.stringify(bundle, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const slug = workspace.event.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 48);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `planaura-${slug || 'event-plan'}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function patchEventPlan(
  eventId: string,
  token: string,
  patch: {
    title?: string;
    totalBudget?: number;
    guestCount?: number;
    schedule?: ScheduleItem[];
    budgetSplit?: BudgetItem[];
    checklist?: ChecklistItem[];
  },
): Promise<EventWorkspaceData> {
  return apiFetch<EventWorkspaceData>(
    `/api/events/${encodeURIComponent(eventId)}/plan`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    },
    token,
  );
}

export async function sendDynamicChat(
  eventId: string,
  token: string,
  message: string,
): Promise<EventWorkspaceData> {
  return apiFetch<EventWorkspaceData>(
    `/api/events/${encodeURIComponent(eventId)}/chat`,
    {
      method: 'POST',
      body: JSON.stringify({ message }),
    },
    token,
  );
}

export interface AgentStreamCallbacks {
  onStep: (payload: {
    agent: PipelineStepName;
    status: 'running' | 'completed' | 'warning';
    message?: string;
    summary?: string;
    details?: string[];
    checkpoint?: PipelineCheckpoint;
    critiques?: {
      id: string;
      severity: 'high' | 'medium';
      area: string;
      issue: string;
      recommendation: string;
    }[];
  }) => void;
  onComplete: (workspace: EventWorkspaceData) => void;
  onError: (errorMessage: string, failedStep?: PipelineStepName) => void;
}

export async function streamGenerateEventPlan(
  token: string,
  input: {
    eventType: string;
    eventDate: string;
    totalBudget: number;
    currency: CurrencyCode;
    guestCount: number;
    notes: string;
    resumeFrom?: PipelineStepName;
    checkpoint?: PipelineCheckpoint;
  },
  callbacks: AgentStreamCallbacks,
): Promise<void> {
  const response = await fetch('/api/events/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(
      sanitizeFriendlyError(
        errData?.error,
        'Our planning team is extra busy right now due to high traffic. Please try again in a few moments.',
      ),
    );
  }

  if (!response.body) {
    throw new Error('Could not connect to the planning stream. Please try again.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const frames = buffer.split('\n\n');
    buffer = frames.pop() ?? '';

    for (const frame of frames) {
      const lines = frame.split('\n');
      let eventType = 'message';
      let dataLine = '';
      for (const line of lines) {
        if (line.startsWith('event:')) {
          eventType = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLine += line.slice(5).trim();
        }
      }
      if (!dataLine) continue;
      const parsed = JSON.parse(dataLine);
      if (eventType === 'agent_step') {
        callbacks.onStep(parsed);
      } else if (eventType === 'complete') {
        callbacks.onComplete(parsed as EventWorkspaceData);
      } else if (eventType === 'pipeline_error') {
        callbacks.onError(
          sanitizeFriendlyError(
            parsed.error,
            'Our planning team is extra busy right now due to high traffic. Please try again in a few moments.',
          ),
          parsed.failedStep,
        );
      }
    }
  }
}
