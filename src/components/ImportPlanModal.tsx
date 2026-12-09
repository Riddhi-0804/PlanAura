import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  FileJson,
  Loader2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { formatCurrency, importEventWorkspace, sanitizeFriendlyError } from '../lib/api';
import type { CurrencyCode, EventWorkspaceData } from '../types';

interface ImportPlanModalProps {
  isOpen: boolean;
  token: string | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onImported: (workspace: EventWorkspaceData) => void;
}

interface ParsedPreview {
  payload: Record<string, unknown>;
  title: string;
  eventType: string;
  eventDate: string;
  guestCount: number;
  totalBudget: number;
  currency: CurrencyCode;
  scheduleCount: number;
  budgetCount: number;
  checklistCount: number;
}

const VALID_CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD'];

function parsePlanJson(raw: string): { preview?: ParsedPreview; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return {};

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      error: 'That does not look like valid JSON. Please check the file or pasted text and try again.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      error: 'Please select a PlanAura JSON plan file (an object with event and plan details).',
    };
  }

  const root = parsed as Record<string, unknown>;
  const evt =
    root.event && typeof root.event === 'object' && !Array.isArray(root.event)
      ? (root.event as Record<string, unknown>)
      : root;
  const pln =
    root.plan && typeof root.plan === 'object' && !Array.isArray(root.plan)
      ? (root.plan as Record<string, unknown>)
      : root;

  const scheduleCount = Array.isArray(pln.schedule) ? pln.schedule.length : 0;
  const budgetCount = Array.isArray(pln.budgetSplit) ? pln.budgetSplit.length : 0;
  const checklistCount = Array.isArray(pln.checklist) ? pln.checklist.length : 0;
  const rawTitle = typeof evt.title === 'string' ? evt.title.trim() : '';

  if (!rawTitle && scheduleCount === 0 && budgetCount === 0 && checklistCount === 0) {
    return {
      error:
        'We could not find an event title, schedule, budget, or checklist in that file.',
    };
  }

  const rawCurrency = String(evt.currency ?? 'USD').toUpperCase() as CurrencyCode;
  const currency: CurrencyCode = VALID_CURRENCIES.includes(rawCurrency) ? rawCurrency : 'USD';
  const rawType = typeof evt.eventType === 'string' && evt.eventType.trim() ? evt.eventType.trim() : 'Custom Event';
  const rawDate =
    typeof evt.eventDate === 'string' && evt.eventDate.trim()
      ? evt.eventDate.trim()
      : new Date().toISOString().slice(0, 10);
  const rawGuests = Number(evt.guestCount);
  const rawBudget = Number(evt.totalBudget);

  return {
    preview: {
      payload: root,
      title: rawTitle || `${rawType} Plan`,
      eventType: rawType,
      eventDate: rawDate,
      guestCount: Number.isFinite(rawGuests) && rawGuests > 0 ? Math.round(rawGuests) : 50,
      totalBudget: Number.isFinite(rawBudget) && rawBudget > 0 ? rawBudget : 5000,
      currency,
      scheduleCount,
      budgetCount,
      checklistCount,
    },
  };
}

export const ImportPlanModal: React.FC<ImportPlanModalProps> = ({
  isOpen,
  token,
  onClose,
  onRequireAuth,
  onImported,
}) => {
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { preview, error: parseError } = useMemo(() => parsePlanJson(rawText), [rawText]);

  if (!isOpen) return null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setSubmitError(null);
    setFileName(file.name);
    try {
      const text = await file.text();
      setRawText(text);
    } catch {
      setSubmitError('Could not read that file. Please try another .json file.');
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    await handleFile(file);
  };

  const handleImport = async () => {
    if (!preview) return;
    if (!token) {
      onClose();
      onRequireAuth();
      return;
    }

    setSubmitError(null);
    setIsImporting(true);
    try {
      const workspace = await importEventWorkspace(token, preview.payload);
      setRawText('');
      setFileName(null);
      onImported(workspace);
      onClose();
    } catch (err) {
      setSubmitError(
        sanitizeFriendlyError(err, 'Could not import that plan. Please try again.'),
      );
    } finally {
      setIsImporting(false);
    }
  };

  const handleClose = () => {
    if (isImporting) return;
    setSubmitError(null);
    onClose();
  };

  const activeError = submitError || parseError;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E2F26]/45 dark:bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-plan-title"
    >
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34] shadow-xl p-6 sm:p-7 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="import-plan-title"
              className="font-display text-xl font-bold text-[#1E2F26] dark:text-[#EDF5F1]"
            >
              Import an Event Plan
            </h2>
            <p className="text-xs sm:text-sm text-[#526D60] dark:text-[#9EB8AC] mt-1">
              Upload a saved PlanAura `.json` file or paste plan JSON below to open it in your workspace.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close import modal"
            className="p-2 rounded-xl text-[#526D60] dark:text-[#9EB8AC] hover:bg-[#F4F9F5] dark:hover:bg-[#263F34] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drag & Drop File Upload */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
            isDragging
              ? 'border-[#68B092] dark:border-[#7CD4B0] bg-[#68B092]/10'
              : 'border-[#D8E8DC] dark:border-[#263F34] bg-[#F4F9F5] dark:bg-[#0F1A15]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <FileJson className="w-7 h-7 mx-auto text-[#68B092] dark:text-[#7CD4B0]" />
          <div className="mt-2 text-sm font-medium text-[#1E2F26] dark:text-[#EDF5F1]">
            {fileName ? `Loaded: ${fileName}` : 'Drop a PlanAura .json file here'}
          </div>
          <p className="text-xs text-[#526D60] dark:text-[#9EB8AC] mt-1">
            Exported from any PlanAura workspace using “Export Plan (.json)”
          </p>
          <button
            type="button"
            disabled={isImporting}
            onClick={() => fileInputRef.current?.click()}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] hover:bg-[#A7D7C5]/20 dark:hover:bg-[#263F34] px-3.5 py-2 text-xs font-semibold text-[#1E2F26] dark:text-[#EDF5F1] transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#68B092] dark:text-[#7CD4B0]" />
            <span>Choose .json File</span>
          </button>
        </div>

        {/* Paste JSON Fallback */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="import-plan-json"
              className="text-xs font-semibold text-[#1E2F26] dark:text-[#EDF5F1]"
            >
              Or paste plan JSON
            </label>
            {rawText && (
              <button
                type="button"
                onClick={() => {
                  setRawText('');
                  setFileName(null);
                  setSubmitError(null);
                }}
                className="text-xs text-[#526D60] dark:text-[#9EB8AC] hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          <textarea
            id="import-plan-json"
            rows={4}
            disabled={isImporting}
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              setSubmitError(null);
            }}
            placeholder='{"event": {"title": "Summer Workshop", ...}, "plan": {...}}'
            className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3.5 py-2.5 text-xs font-mono text-[#1E2F26] dark:text-[#EDF5F1] placeholder:text-[#526D60]/50 dark:placeholder:text-[#9EB8AC]/40 focus:outline-none focus:ring-2 focus:ring-[#68B092] dark:focus:ring-[#7CD4B0]"
          />
        </div>

        {/* Validation Error */}
        {activeError && (
          <div className="rounded-xl border border-[#F28B82] bg-[#F28B82]/15 px-3.5 py-3 text-xs text-[#8B261D] dark:text-[#FCA5A5] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{activeError}</span>
          </div>
        )}

        {/* Parsed Preview */}
        {preview && !parseError && (
          <div className="rounded-xl border border-[#81C995] dark:border-[#52997B] bg-[#81C995]/10 dark:bg-[#7CD4B0]/10 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#154D2B] dark:text-[#7CD4B0]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Ready to import · {preview.eventType}</span>
            </div>
            <div className="font-display text-base font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
              {preview.title}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#526D60] dark:text-[#9EB8AC] font-mono tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#68B092] dark:text-[#7CD4B0]" />
                {preview.eventDate}
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-[#68B092] dark:text-[#7CD4B0]" />
                {preview.guestCount} guests
              </span>
              <span>{formatCurrency(preview.totalBudget, preview.currency)}</span>
            </div>
            <div className="text-xs text-[#526D60] dark:text-[#9EB8AC] pt-1">
              Includes {preview.scheduleCount} schedule blocks · {preview.budgetCount} budget items · {preview.checklistCount} checklist tasks
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            disabled={isImporting}
            onClick={handleClose}
            className="rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] hover:bg-[#F4F9F5] dark:hover:bg-[#263F34] px-4 py-2.5 text-xs font-semibold text-[#1E2F26] dark:text-[#EDF5F1] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!preview || Boolean(parseError) || isImporting}
            onClick={handleImport}
            className="inline-flex items-center gap-2 rounded-xl bg-[#68B092] hover:bg-[#549B7D] dark:bg-[#7CD4B0] dark:hover:bg-[#64BF9A] disabled:opacity-50 text-white dark:text-[#0F1A15] font-semibold px-5 py-2.5 text-xs transition-colors cursor-pointer"
          >
            {isImporting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Importing...</span>
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5" />
                <span>{token ? 'Import & Open Plan' : 'Sign In to Import'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
