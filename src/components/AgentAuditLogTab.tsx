import React from 'react';
import { AlertTriangle, CheckCircle2, Compass, ShieldCheck } from 'lucide-react';
import type { AuditLogEntry } from '../types';

interface AgentAuditLogTabProps {
  strategySummary: string;
  subTasks: string[];
  auditLogs: AuditLogEntry[];
}

export const AgentAuditLogTab: React.FC<AgentAuditLogTabProps> = ({
  strategySummary,
  subTasks,
  auditLogs,
}) => {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
          Safety Checks &amp; Fixes
        </h2>
        <p className="text-xs text-[#526D60] dark:text-[#9EB8AC] mt-0.5">
          See every hidden snag our Safety Checker caught—like tight check-in times or missing backup plans—and how we fixed it.
        </p>
      </div>

      {/* The Planner Game Plan */}
      <section className="rounded-2xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] p-5 sm:p-6">
        <div className="flex items-center gap-2.5 mb-3">
          <Compass className="w-5 h-5 text-[#68B092] dark:text-[#7CD4B0]" />
          <h3 className="font-display text-base font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
            The Big-Picture Plan
          </h3>
        </div>
        <p className="text-sm text-[#1E2F26] dark:text-[#EDF5F1] leading-relaxed">
          {strategySummary}
        </p>
        {subTasks.length > 0 && (
          <ul className="mt-4 pt-4 border-t border-[#D8E8DC] dark:border-[#263F34] grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#526D60] dark:text-[#9EB8AC]">
            {subTasks.map((task, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="font-mono font-semibold text-[#68B092] dark:text-[#7CD4B0] tabular-nums">
                  0{idx + 1}.
                </span>
                <span>{task}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Safety Checks List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
            What Our Safety Checker Caught &amp; Fixed
          </h3>
          <span className="font-mono text-xs text-[#526D60] dark:text-[#9EB8AC] tabular-nums">
            {auditLogs.length} {auditLogs.length === 1 ? 'check' : 'checks'}
          </span>
        </div>

        {auditLogs.length === 0 ? (
          <div className="rounded-2xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] p-6 text-sm text-[#526D60] dark:text-[#9EB8AC]">
            Everything looked smooth right from the start!
          </div>
        ) : (
          <div className="space-y-3">
            {auditLogs.map((entry) => {
              const isFlagged = entry.status === 'flagged';
              return (
                <article
                  key={entry.id}
                  className="rounded-2xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      {entry.severity === 'high' ? (
                        <ShieldCheck className="w-4 h-4 text-[#8B261D] dark:text-[#FCA5A5]" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-[#6B4F00] dark:text-[#FDD663]" />
                      )}
                      <span
                        className={
                          entry.severity === 'high'
                            ? 'text-[#8B261D] dark:text-[#FCA5A5]'
                            : 'text-[#6B4F00] dark:text-[#FDD663]'
                        }
                      >
                        {entry.severity === 'high' ? 'Important Catch' : 'Helpful Tip'} ·{' '}
                        {entry.area}
                      </span>
                    </div>

                    <div
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        isFlagged
                          ? 'text-[#8B261D] dark:text-[#FCA5A5]'
                          : 'text-[#154D2B] dark:text-[#7CD4B0]'
                      }`}
                    >
                      {isFlagged ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      <span>{isFlagged ? 'Needs a Quick Look' : 'Fixed in Plan'}</span>
                    </div>
                  </div>

                  <div className="text-sm text-[#1E2F26] dark:text-[#EDF5F1]">
                    <span className="font-semibold">What we spotted: </span>
                    {entry.issueDetected}
                  </div>
                  <div className="rounded-xl bg-[#F4F9F5] dark:bg-[#0F1A15] border border-[#D8E8DC] dark:border-[#263F34] p-3 text-xs text-[#1E2F26] dark:text-[#EDF5F1]">
                    <span className="font-semibold text-[#154D2B] dark:text-[#7CD4B0]">
                      How we fixed it:{' '}
                    </span>
                    {entry.resolutionApplied}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
