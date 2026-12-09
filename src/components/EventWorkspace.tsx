import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Download,
  MessageSquare,
  Printer,
  Upload,
  Users,
} from 'lucide-react';
import {
  exportEventWorkspaceJson,
  formatCurrency,
  patchEventPlan,
  sanitizeFriendlyError,
  sendDynamicChat,
} from '../lib/api';
import type {
  BudgetItem,
  ChecklistItem,
  EventWorkspaceData,
  ScheduleItem,
} from '../types';
import { ActionChecklistTab } from './ActionChecklistTab';
import { AgentAuditLogTab } from './AgentAuditLogTab';
import { BudgetAnalyzerTab } from './BudgetAnalyzerTab';
import { DynamicAiChat } from './DynamicAiChat';
import { PrintPlanView } from './PrintPlanView';
import { SmartScheduleTab } from './SmartScheduleTab';

type WorkspaceTab = 'schedule' | 'budget' | 'checklist' | 'audit';

interface EventWorkspaceProps {
  token: string;
  workspace: EventWorkspaceData;
  onWorkspaceUpdated: (updated: EventWorkspaceData) => void;
  onBackToEvents: () => void;
  onOpenImport?: () => void;
}

export const EventWorkspace: React.FC<EventWorkspaceProps> = ({
  token,
  workspace,
  onWorkspaceUpdated,
  onBackToEvents,
  onOpenImport,
}) => {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('schedule');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  const { event, plan, messages } = workspace;

  const summary = useMemo(() => {
    const allocated = plan.budgetSplit.reduce(
      (sum, item) => sum + Number(item.estimatedCost || 0),
      0,
    );
    const budgetLeft = event.totalBudget - allocated;
    const isOverBudget = budgetLeft < 0;

    const doneTasks = plan.checklist.filter((c) => c.completed).length;
    const totalTasks = plan.checklist.length;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(`${event.eventDate}T00:00:00`);
    const diffDays = Number.isNaN(target.getTime())
      ? null
      : Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    let daysLabel = 'Date set';
    if (diffDays !== null) {
      if (diffDays > 1) daysLabel = `${diffDays} days away`;
      else if (diffDays === 1) daysLabel = 'Tomorrow!';
      else if (diffDays === 0) daysLabel = 'Today!';
      else daysLabel = `${Math.abs(diffDays)}d ago`;
    }

    const hasFlaggedAudit = plan.agentAuditLogs.some((a) => a.status === 'flagged');
    const isHealthy = !isOverBudget && !hasFlaggedAudit;

    return {
      budgetLeft,
      isOverBudget,
      doneTasks,
      totalTasks,
      daysLabel,
      isHealthy,
    };
  }, [event.eventDate, event.totalBudget, plan.agentAuditLogs, plan.budgetSplit, plan.checklist]);

  const notifySaved = () => {
    setSaveNotice('Saved');
    window.setTimeout(() => setSaveNotice(null), 1800);
  };

  const handleSaveSchedule = async (schedule: ScheduleItem[]) => {
    const updated = await patchEventPlan(event.id, token, { schedule });
    onWorkspaceUpdated(updated);
    notifySaved();
  };

  const handleSaveBudget = async (budgetSplit: BudgetItem[]) => {
    const updated = await patchEventPlan(event.id, token, { budgetSplit });
    onWorkspaceUpdated(updated);
    notifySaved();
  };

  const handleSaveChecklist = async (checklist: ChecklistItem[]) => {
    const updated = await patchEventPlan(event.id, token, { checklist });
    onWorkspaceUpdated(updated);
    notifySaved();
  };

  const handleSendChat = async (message: string) => {
    setChatError(null);
    setLastFailedMessage(null);
    setIsSendingChat(true);
    try {
      const updated = await sendDynamicChat(event.id, token, message);
      onWorkspaceUpdated(updated);
      notifySaved();
    } catch (err) {
      setLastFailedMessage(message);
      setChatError(
        sanitizeFriendlyError(
          err,
          'Our planning team is extra busy right now due to high traffic. Please try again in a few moments.',
        ),
      );
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleRetryChat = async () => {
    if (!lastFailedMessage) return;
    await handleSendChat(lastFailedMessage);
  };

  const handleExportJson = () => {
    exportEventWorkspaceJson(workspace);
    setSaveNotice('Exported .json');
    window.setTimeout(() => setSaveNotice(null), 2000);
  };

  const handleExportPrint = () => {
    window.print();
  };

  const tabs: { id: WorkspaceTab; label: string }[] = [
    { id: 'schedule', label: 'Smart Schedule' },
    { id: 'budget', label: 'Budget Analyzer' },
    { id: 'checklist', label: 'Action Checklist' },
    { id: 'audit', label: 'Safety Checks & Fixes' },
  ];

  return (
    <>
      <PrintPlanView workspace={workspace} />

      <div className="no-print max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
        {/* Top Workspace Header */}
        <div className="rounded-2xl bg-white dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34] p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#526D60] dark:text-[#9EB8AC] mb-2">
                <button
                  type="button"
                  onClick={onBackToEvents}
                  className="inline-flex items-center gap-1 hover:text-[#1E2F26] dark:hover:text-[#EDF5F1] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Saved Events</span>
                </button>
                <span aria-hidden="true">/</span>
                <span>{event.eventType}</span>
                {saveNotice && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#154D2B] dark:text-[#7CD4B0] font-semibold">
                      {saveNotice}
                    </span>
                  </>
                )}
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1E2F26] dark:text-[#EDF5F1] [text-wrap:balance]">
                {event.title}
              </h1>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#526D60] dark:text-[#9EB8AC] font-mono tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#68B092] dark:text-[#7CD4B0]" />
                  {event.eventDate}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#68B092] dark:text-[#7CD4B0]" />
                  {event.guestCount} guests
                </span>
                <span aria-hidden="true">·</span>
                <span>Budget: {formatCurrency(event.totalBudget, event.currency)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMobileChatOpen(true)}
                className="lg:hidden inline-flex items-center gap-1.5 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-[#F4F9F5] dark:bg-[#0F1A15] px-3.5 py-2 text-xs font-semibold text-[#1E2F26] dark:text-[#EDF5F1] whitespace-nowrap cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#68B092] dark:text-[#7CD4B0]" />
                <span>Ask Your Planner</span>
              </button>
              {onOpenImport && (
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] hover:bg-[#F4F9F5] dark:hover:bg-[#263F34] px-3.5 py-2 text-xs font-semibold text-[#1E2F26] dark:text-[#EDF5F1] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[#68B092] dark:text-[#7CD4B0]" />
                  <span>Import Plan</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] hover:bg-[#F4F9F5] dark:hover:bg-[#263F34] px-3.5 py-2 text-xs font-semibold text-[#1E2F26] dark:text-[#EDF5F1] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#68B092] dark:text-[#7CD4B0]" />
                <span>Export Plan</span>
              </button>
              <button
                type="button"
                onClick={handleExportPrint}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] hover:bg-[#F4F9F5] dark:hover:bg-[#263F34] px-3.5 py-2 text-xs font-semibold text-[#1E2F26] dark:text-[#EDF5F1] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-[#526D60] dark:text-[#9EB8AC]" />
                <span>Print</span>
              </button>
            </div>
          </div>

          {/* 4 Plain-English At-a-Glance Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mt-6 pt-5 border-t border-[#D8E8DC] dark:border-[#263F34]">
            <div className="rounded-xl bg-[#F4F9F5] dark:bg-[#0F1A15] border border-[#D8E8DC] dark:border-[#263F34] p-3.5">
              <div className="text-xs text-[#526D60] dark:text-[#9EB8AC]">Total Budget Left</div>
              <div
                className={`font-mono text-lg font-bold tabular-nums mt-1 ${
                  summary.isOverBudget
                    ? 'text-[#8B261D] dark:text-[#FCA5A5]'
                    : 'text-[#1E2F26] dark:text-[#EDF5F1]'
                }`}
              >
                {summary.isOverBudget
                  ? `-${formatCurrency(Math.abs(summary.budgetLeft), event.currency)}`
                  : formatCurrency(summary.budgetLeft, event.currency)}
              </div>
              <div className="text-[11px] text-[#526D60] dark:text-[#9EB8AC] mt-0.5">
                {summary.isOverBudget ? 'Slightly over target' : 'On track with buffer'}
              </div>
            </div>

            <div className="rounded-xl bg-[#F4F9F5] dark:bg-[#0F1A15] border border-[#D8E8DC] dark:border-[#263F34] p-3.5">
              <div className="text-xs text-[#526D60] dark:text-[#9EB8AC]">Days Until Event</div>
              <div className="font-mono text-lg font-bold text-[#1E2F26] dark:text-[#EDF5F1] tabular-nums mt-1">
                {summary.daysLabel}
              </div>
              <div className="text-[11px] text-[#526D60] dark:text-[#9EB8AC] mt-0.5">
                Scheduled for {event.eventDate}
              </div>
            </div>

            <div className="rounded-xl bg-[#F4F9F5] dark:bg-[#0F1A15] border border-[#D8E8DC] dark:border-[#263F34] p-3.5">
              <div className="text-xs text-[#526D60] dark:text-[#9EB8AC]">Tasks Completed</div>
              <div className="font-mono text-lg font-bold text-[#1E2F26] dark:text-[#EDF5F1] tabular-nums mt-1">
                {summary.doneTasks} of {summary.totalTasks}
              </div>
              <div className="text-[11px] text-[#526D60] dark:text-[#9EB8AC] mt-0.5">
                {summary.totalTasks > 0
                  ? `${Math.round((summary.doneTasks / summary.totalTasks) * 100)}% checked off`
                  : 'No tasks yet'}
              </div>
            </div>

            <div
              className={`rounded-xl border p-3.5 ${
                summary.isHealthy
                  ? 'bg-[#81C995]/15 dark:bg-[#7CD4B0]/12 border-[#81C995] dark:border-[#52997B]'
                  : 'bg-[#FDD663]/20 border-[#FDD663]'
              }`}
            >
              <div className="text-xs text-[#526D60] dark:text-[#9EB8AC]">Plan Health</div>
              <div
                className={`flex items-center gap-1.5 font-display text-lg font-bold mt-1 ${
                  summary.isHealthy
                    ? 'text-[#154D2B] dark:text-[#7CD4B0]'
                    : 'text-[#6B4F00] dark:text-[#FDD663]'
                }`}
              >
                {summary.isHealthy ? (
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                ) : (
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                )}
                <span>{summary.isHealthy ? 'Ready to Go!' : 'Needs a Quick Look'}</span>
              </div>
              <div className="text-[11px] text-[#526D60] dark:text-[#9EB8AC] mt-0.5">
                {summary.isHealthy
                  ? 'All safety checks passed'
                  : 'Check budget or safety notes'}
              </div>
            </div>
          </div>
        </div>

        {/* Split-Screen Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Tabs Viewport */}
          <div className="lg:col-span-8 space-y-5 min-w-0">
            <div
              className="flex items-center gap-1 p-1 rounded-2xl bg-white dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34] overflow-x-auto"
              role="tablist"
            >
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-[#68B092] dark:bg-[#7CD4B0] text-white dark:text-[#0F1A15]'
                      : 'text-[#526D60] dark:text-[#9EB8AC] hover:text-[#1E2F26] dark:hover:text-[#EDF5F1]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'schedule' && (
              <SmartScheduleTab
                schedule={plan.schedule}
                onSaveSchedule={handleSaveSchedule}
              />
            )}

            {activeTab === 'budget' && (
              <BudgetAnalyzerTab
                totalBudget={event.totalBudget}
                guestCount={event.guestCount}
                currency={event.currency}
                budgetSplit={plan.budgetSplit}
                onSaveBudget={handleSaveBudget}
              />
            )}

            {activeTab === 'checklist' && (
              <ActionChecklistTab
                checklist={plan.checklist}
                onSaveChecklist={handleSaveChecklist}
              />
            )}

            {activeTab === 'audit' && (
              <AgentAuditLogTab
                strategySummary={plan.strategySummary}
                subTasks={plan.subTasks}
                auditLogs={plan.agentAuditLogs}
              />
            )}
          </div>

          {/* Right Split-Screen Dynamic AI Chatbox (Desktop) */}
          <div className="hidden lg:block lg:col-span-4 lg:sticky lg:top-22">
            <DynamicAiChat
              messages={messages}
              isSending={isSendingChat}
              error={chatError}
              canRetry={Boolean(lastFailedMessage)}
              onRetry={handleRetryChat}
              onSendMessage={handleSendChat}
            />
          </div>
        </div>
      </div>

      {/* Mobile Drawer for Ask Your Planner */}
      {mobileChatOpen && (
        <div
          className="no-print fixed inset-0 z-50 lg:hidden flex justify-end bg-[#1E2F26]/40 dark:bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md h-full p-3 bg-[#F4F9F5] dark:bg-[#0F1A15]">
            <DynamicAiChat
              messages={messages}
              isSending={isSendingChat}
              error={chatError}
              canRetry={Boolean(lastFailedMessage)}
              onRetry={handleRetryChat}
              onSendMessage={handleSendChat}
              onCloseMobile={() => setMobileChatOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
};
