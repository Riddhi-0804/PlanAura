import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Compass,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react';
import {
  formatCurrency,
  type PipelineCheckpoint,
  type PipelineStepName,
  sanitizeFriendlyError,
  streamGenerateEventPlan,
} from '../lib/api';
import {
  CURRENCIES,
  type AgentActivityStep,
  type CurrencyCode,
  type EventWorkspaceData,
  type UserProfile,
} from '../types';
import type { EventPreset } from './LandingPage';

const EVENT_TYPES = [
  'College Fest',
  'Birthday Party',
  'Workshop',
  'Corporate Meetup',
  'Wedding',
  'Community Summit',
];

const INITIAL_STEPS: AgentActivityStep[] = [
  {
    id: 'mastermind',
    agent: 'mastermind',
    title: 'The Planner (Mastermind)',
    status: 'pending',
  },
  {
    id: 'workhorse',
    agent: 'workhorse',
    title: 'The Organizer (Workhorse)',
    status: 'pending',
  },
  {
    id: 'devils_advocate',
    agent: 'devils_advocate',
    title: "The Safety Checker (Devil's Advocate)",
    status: 'pending',
  },
  {
    id: 'revision',
    agent: 'revision',
    title: 'Double-Checking & Polishing',
    status: 'pending',
  },
];

interface AgentWizardProps {
  user: UserProfile | null;
  token: string | null;
  initialPreset?: EventPreset | null;
  onRequireAuth: () => void;
  onEnterDemo: () => Promise<void>;
  onWorkspaceCreated: (workspace: EventWorkspaceData) => void;
  onImportPlan?: () => void;
}

export const AgentWizard: React.FC<AgentWizardProps> = ({
  user,
  token,
  initialPreset,
  onRequireAuth,
  onEnterDemo,
  onWorkspaceCreated,
  onImportPlan,
}) => {
  const [eventType, setEventType] = useState(initialPreset?.eventType ?? 'Corporate Meetup');
  const [customEventType, setCustomEventType] = useState('');
  const [eventDate, setEventDate] = useState('2026-11-14');
  const [currency, setCurrency] = useState<CurrencyCode>(
    initialPreset?.currency ?? user?.preferences.defaultCurrency ?? 'USD',
  );
  const [totalBudget, setTotalBudget] = useState<number>(initialPreset?.totalBudget ?? 12000);
  const [guestCount, setGuestCount] = useState<number>(initialPreset?.guestCount ?? 100);
  const [notes, setNotes] = useState(initialPreset?.notes ?? '');
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedStep, setFailedStep] = useState<PipelineStepName | null>(null);
  const [steps, setSteps] = useState<AgentActivityStep[]>(INITIAL_STEPS);

  const checkpointRef = useRef<PipelineCheckpoint>({});

  useEffect(() => {
    if (!initialPreset) return;
    if (EVENT_TYPES.includes(initialPreset.eventType)) {
      setEventType(initialPreset.eventType);
      setCustomEventType('');
    } else {
      setEventType('Custom');
      setCustomEventType(initialPreset.eventType);
    }
    setGuestCount(initialPreset.guestCount);
    setTotalBudget(initialPreset.totalBudget);
    setCurrency(initialPreset.currency);
    setNotes(initialPreset.notes);
  }, [initialPreset]);

  const effectiveEventType =
    eventType === 'Custom' ? customEventType.trim() || 'Custom Event' : eventType;

  const perGuestBudget = useMemo(() => {
    if (!guestCount || guestCount <= 0 || !totalBudget) return 0;
    return totalBudget / guestCount;
  }, [totalBudget, guestCount]);

  const runPipeline = async (resumeFrom?: PipelineStepName) => {
    if (!token || !user) {
      onRequireAuth();
      return;
    }

    setError(null);
    setFailedStep(null);

    if (!resumeFrom) {
      checkpointRef.current = {};
      setSteps(INITIAL_STEPS);
    }

    setIsRunning(true);

    try {
      await streamGenerateEventPlan(
        token,
        {
          eventType: effectiveEventType,
          eventDate,
          totalBudget: Number(totalBudget),
          currency,
          guestCount: Number(guestCount),
          notes,
          resumeFrom,
          checkpoint: resumeFrom ? checkpointRef.current : undefined,
        },
        {
          onStep: (payload) => {
            if (payload.checkpoint) {
              checkpointRef.current = {
                ...checkpointRef.current,
                ...payload.checkpoint,
              };
            }
            setSteps((prev) =>
              prev.map((step) => {
                if (step.agent !== payload.agent) return step;
                return {
                  ...step,
                  status: payload.status,
                  summary: payload.summary ?? payload.message ?? step.summary,
                  details: payload.details ?? step.details,
                  critiques: payload.critiques ?? step.critiques,
                };
              }),
            );
          },
          onComplete: (workspace) => {
            setIsRunning(false);
            setFailedStep(null);
            checkpointRef.current = {};
            onWorkspaceCreated(workspace);
          },
          onError: (errMsg, stepThatFailed) => {
            setIsRunning(false);
            setError(errMsg);
            setFailedStep(stepThatFailed ?? 'mastermind');
            setSteps((prev) =>
              prev.map((step) => {
                if (step.agent !== (stepThatFailed ?? 'mastermind')) return step;
                return {
                  ...step,
                  status: 'pending',
                  summary: 'Paused due to high demand — ready to retry this step.',
                };
              }),
            );
          },
        },
      );
    } catch (err) {
      setIsRunning(false);
      setError(
        sanitizeFriendlyError(
          err,
          'Our planning team is extra busy right now due to high traffic. Please try again in a few moments.',
        ),
      );
      setFailedStep(resumeFrom ?? 'mastermind');
    }
  };

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runPipeline();
  };

  const handleRetryFailedStep = async () => {
    await runPipeline(failedStep ?? 'mastermind');
  };

  const renderAgentIcon = (agent: AgentActivityStep['agent']) => {
    switch (agent) {
      case 'mastermind':
        return <Compass className="w-5 h-5 text-[#68B092] dark:text-[#7CD4B0]" />;
      case 'workhorse':
        return <CalendarCheck className="w-5 h-5 text-[#68B092] dark:text-[#7CD4B0]" />;
      case 'devils_advocate':
        return <ShieldCheck className="w-5 h-5 text-[#B44339] dark:text-[#F28B82]" />;
      case 'revision':
        return <RefreshCw className="w-5 h-5 text-[#154D2B] dark:text-[#7CD4B0]" />;
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      <div className="max-w-3xl mb-8">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1E2F26] dark:text-[#EDF5F1] [text-wrap:balance]">
          Tell us about your event
        </h1>
        <p className="text-base text-[#526D60] dark:text-[#9EB8AC] mt-2.5 leading-relaxed max-w-2xl">
          Share your occasion, date, budget, and guest count. Your 3-part AI planning team will put together a clear schedule, budget split, and safety-checked to-do list in seconds.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {!user && (
            <>
              <button
                type="button"
                onClick={onEnterDemo}
                className="rounded-xl bg-[#68B092] hover:bg-[#549B7D] dark:bg-[#7CD4B0] dark:hover:bg-[#64BF9A] text-white dark:text-[#0F1A15] font-semibold px-4 py-2.5 text-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                Try Sample Event Workspace
              </button>
              <button
                type="button"
                onClick={onRequireAuth}
                className="rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] hover:bg-[#A7D7C5]/20 dark:hover:bg-[#263F34] text-[#1E2F26] dark:text-[#EDF5F1] font-medium px-4 py-2.5 text-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                Sign In or Create Account
              </button>
            </>
          )}
          {onImportPlan && (
            <button
              type="button"
              onClick={onImportPlan}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] hover:bg-[#A7D7C5]/20 dark:hover:bg-[#263F34] text-[#1E2F26] dark:text-[#EDF5F1] font-medium px-4 py-2.5 text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#68B092] dark:text-[#7CD4B0]" />
              <span>Import Existing Plan</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Friendly Event Details Form */}
        <form
          onSubmit={handleLaunch}
          className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34] shadow-xs p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#D8E8DC] dark:border-[#263F34]">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
                Event Details
              </h2>
              <p className="text-xs text-[#526D60] dark:text-[#9EB8AC] mt-0.5">
                We&apos;ll tailor your schedule and budget around how much you have per guest.
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-[#526D60] dark:text-[#9EB8AC]">Budget Per Guest</div>
              <div className="font-mono text-base font-semibold text-[#1E2F26] dark:text-[#7CD4B0] tabular-nums">
                {formatCurrency(perGuestBudget, currency)} / guest
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E2F26] dark:text-[#EDF5F1] mb-2">
              What kind of event are you planning?
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[...EVENT_TYPES, 'Custom'].map((typeOption) => (
                <button
                  key={typeOption}
                  type="button"
                  disabled={isRunning}
                  onClick={() => setEventType(typeOption)}
                  className={`py-2.5 px-3 rounded-xl text-sm font-medium border transition-colors text-left truncate cursor-pointer ${
                    eventType === typeOption
                      ? 'bg-[#68B092]/15 dark:bg-[#7CD4B0]/15 border-[#68B092] dark:border-[#7CD4B0] text-[#1E2F26] dark:text-[#EDF5F1]'
                      : 'bg-[#F4F9F5] dark:bg-[#0F1A15] border-[#D8E8DC] dark:border-[#263F34] text-[#526D60] dark:text-[#9EB8AC] hover:text-[#1E2F26] dark:hover:text-[#EDF5F1]'
                  }`}
                >
                  {typeOption}
                </button>
              ))}
            </div>
            {eventType === 'Custom' && (
              <input
                type="text"
                required
                disabled={isRunning}
                value={customEventType}
                onChange={(e) => setCustomEventType(e.target.value)}
                placeholder="e.g., Charity Gala, Family Reunion, Hackathon"
                className="mt-3 w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3.5 py-2.5 text-sm text-[#1E2F26] dark:text-[#EDF5F1] focus:outline-none focus:ring-2 focus:ring-[#68B092] dark:focus:ring-[#7CD4B0]"
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="wizard-date" className="block text-sm font-medium text-[#1E2F26] dark:text-[#EDF5F1] mb-1.5">
                Event Date
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-[#526D60] dark:text-[#9EB8AC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="wizard-date"
                  type="date"
                  required
                  disabled={isRunning}
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] pl-10 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-[#1E2F26] dark:text-[#EDF5F1] focus:outline-none focus:ring-2 focus:ring-[#68B092] dark:focus:ring-[#7CD4B0]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="wizard-guests" className="block text-sm font-medium text-[#1E2F26] dark:text-[#EDF5F1] mb-1.5">
                Guest Count
              </label>
              <div className="relative">
                <Users className="w-4 h-4 text-[#526D60] dark:text-[#9EB8AC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="wizard-guests"
                  type="number"
                  min={1}
                  max={100000}
                  required
                  disabled={isRunning}
                  value={guestCount}
                  onChange={(e) => setGuestCount(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] pl-10 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-[#1E2F26] dark:text-[#EDF5F1] focus:outline-none focus:ring-2 focus:ring-[#68B092] dark:focus:ring-[#7CD4B0]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="wizard-currency" className="block text-sm font-medium text-[#1E2F26] dark:text-[#EDF5F1] mb-1.5">
                Currency
              </label>
              <select
                id="wizard-currency"
                disabled={isRunning}
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3.5 py-2.5 text-sm text-[#1E2F26] dark:text-[#EDF5F1] focus:outline-none focus:ring-2 focus:ring-[#68B092] dark:focus:ring-[#7CD4B0]"
              >
                {Object.values(CURRENCIES).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="wizard-budget" className="block text-sm font-medium text-[#1E2F26] dark:text-[#EDF5F1] mb-1.5">
                Total Budget
              </label>
              <input
                id="wizard-budget"
                type="number"
                min={50}
                step={50}
                required
                disabled={isRunning}
                value={totalBudget}
                onChange={(e) => setTotalBudget(Math.max(0, Number(e.target.value) || 0))}
                className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#1E2F26] dark:text-[#EDF5F1] focus:outline-none focus:ring-2 focus:ring-[#68B092] dark:focus:ring-[#7CD4B0]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="wizard-notes" className="block text-sm font-medium text-[#1E2F26] dark:text-[#EDF5F1] mb-1.5">
              Special Wishes or Must-Haves (Optional)
            </label>
            <textarea
              id="wizard-notes"
              rows={3}
              disabled={isRunning}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Outdoor courtyard if weather permits, vegetarian food options, acoustic band, evening string lights..."
              className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3.5 py-2.5 text-sm text-[#1E2F26] dark:text-[#EDF5F1] placeholder:text-[#526D60]/60 dark:placeholder:text-[#9EB8AC]/50 focus:outline-none focus:ring-2 focus:ring-[#68B092] dark:focus:ring-[#7CD4B0]"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#F28B82] bg-[#F28B82]/15 p-4 text-sm text-[#8B261D] dark:text-[#FCA5A5] space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-xs opacity-90">
                  Your event details and completed steps are saved.
                </span>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={handleRetryFailedStep}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#16261F] border border-[#F28B82] px-3 py-1.5 text-xs font-semibold text-[#8B261D] dark:text-[#FCA5A5] hover:bg-[#F28B82]/10 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Try Again</span>
                </button>
              </div>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
            <span className="text-xs text-[#526D60] dark:text-[#9EB8AC]">
              {user
                ? 'Your finished plan saves straight to your Saved Events.'
                : 'Sign in or try the sample workspace to create a live plan.'}
            </span>
            <button
              type="submit"
              disabled={isRunning}
              className="inline-flex items-center gap-2 rounded-xl bg-[#68B092] hover:bg-[#549B7D] dark:bg-[#7CD4B0] dark:hover:bg-[#64BF9A] disabled:opacity-60 text-white dark:text-[#0F1A15] font-semibold px-6 py-3 text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              {isRunning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Building Your Plan...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>Create My Event Plan</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Right: Friendly Planning Team Feed */}
        <section
          aria-label="Your Planning Team at Work"
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34] shadow-xs p-6 space-y-5"
        >
          <div className="pb-4 border-b border-[#D8E8DC] dark:border-[#263F34]">
            <h2 className="font-display text-lg font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
              Your Planning Team at Work
            </h2>
            <p className="text-xs text-[#526D60] dark:text-[#9EB8AC] mt-0.5">
              Watch each teammate plan, organize, and double-check your event step by step.
            </p>
          </div>

          <div className="space-y-4">
            {steps.map((step, idx) => {
              const isActive = step.status === 'running';
              const isWarning = step.status === 'warning';
              const isDone = step.status === 'completed';
              const isFailedHere = !isRunning && failedStep === step.agent;

              const displayTitle =
                step.agent === 'revision' && isActive
                  ? 'Double-Checking & Polishing...'
                  : step.title;

              return (
                <motion.div
                  key={step.id}
                  initial={{ opacity: 0.8, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: idx * 0.04 }}
                  className={`rounded-xl border p-4 transition-colors ${
                    isActive
                      ? 'border-[#68B092] dark:border-[#7CD4B0] bg-[#F4F9F5] dark:bg-[#0F1A15]'
                      : isFailedHere
                        ? 'border-[#F28B82] bg-[#F28B82]/10'
                        : isWarning
                          ? 'border-[#F28B82] bg-[#F28B82]/10'
                          : isDone
                            ? 'border-[#81C995] dark:border-[#52997B] bg-[#81C995]/10 dark:bg-[#7CD4B0]/10'
                            : 'border-[#D8E8DC] dark:border-[#263F34] bg-[#F4F9F5]/60 dark:bg-[#0F1A15]/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34] flex items-center justify-center shrink-0">
                        {renderAgentIcon(step.agent)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#1E2F26] dark:text-[#EDF5F1] truncate">
                          {displayTitle}
                        </div>
                        <div className="text-xs text-[#526D60] dark:text-[#9EB8AC]">
                          {isFailedHere && 'Needs another try'}
                          {!isFailedHere && step.status === 'pending' && 'Ready when you are'}
                          {!isFailedHere && step.status === 'running' && 'Working on this now...'}
                          {!isFailedHere && step.status === 'completed' && 'Done'}
                          {!isFailedHere && step.status === 'warning' && 'Spotted a few things to polish'}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 pt-0.5">
                      {isActive && <Loader2 className="w-4 h-4 animate-spin text-[#68B092] dark:text-[#7CD4B0]" />}
                      {isDone && <CheckCircle2 className="w-4 h-4 text-[#154D2B] dark:text-[#7CD4B0]" />}
                      {(isWarning || isFailedHere) && (
                        <AlertTriangle className="w-4 h-4 text-[#8B261D] dark:text-[#FCA5A5]" />
                      )}
                    </div>
                  </div>

                  {step.summary && (
                    <p className="text-xs text-[#1E2F26] dark:text-[#EDF5F1] mt-3 leading-relaxed">
                      {step.summary}
                    </p>
                  )}

                  {isFailedHere && (
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={handleRetryFailedStep}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#16261F] border border-[#F28B82] px-3 py-1.5 text-xs font-semibold text-[#8B261D] dark:text-[#FCA5A5] hover:bg-[#F28B82]/10 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Try Again From Here</span>
                    </button>
                  )}

                  {step.details && step.details.length > 0 && (
                    <ul className="mt-2.5 space-y-1 text-xs text-[#526D60] dark:text-[#9EB8AC]">
                      {step.details.map((d, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span aria-hidden="true" className="text-[#68B092] dark:text-[#7CD4B0]">
                            •
                          </span>
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {step.critiques && step.critiques.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {step.critiques.map((c, ci) => (
                        <div
                          key={ci}
                          className="rounded-lg border border-[#F28B82]/70 bg-white dark:bg-[#16261F] p-2.5 text-xs"
                        >
                          <div className="font-semibold text-[#8B261D] dark:text-[#FCA5A5]">
                            Heads-Up · {c.area}
                          </div>
                          <p className="text-[#1E2F26] dark:text-[#EDF5F1] mt-1">{c.issue}</p>
                          <p className="text-[#526D60] dark:text-[#9EB8AC] mt-1">
                            Fix: {c.recommendation}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
