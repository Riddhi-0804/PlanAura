import React from 'react';
import { formatCurrency } from '../lib/api';
import type { EventWorkspaceData } from '../types';

interface PrintPlanViewProps {
  workspace: EventWorkspaceData;
}

export const PrintPlanView: React.FC<PrintPlanViewProps> = ({ workspace }) => {
  const { event, plan } = workspace;
  const allocated = plan.budgetSplit.reduce((sum, b) => sum + Number(b.estimatedCost || 0), 0);

  return (
    <div className="hidden print:block p-6 text-[#1E2F26] bg-white space-y-6">
      <div className="border-b border-[#D8E8DC] pb-4">
        <div className="text-xs text-[#526D60]">
          PlanAura Event Plan · {event.eventType} · {plan.approvalBadgeText}
        </div>
        <h1 className="font-display text-2xl font-bold mt-1">{event.title}</h1>
        <div className="text-sm text-[#526D60] mt-2 flex gap-4 font-mono tabular-nums">
          <span>Date: {event.eventDate}</span>
          <span>Guests: {event.guestCount}</span>
          <span>Total Budget: {formatCurrency(event.totalBudget, event.currency)}</span>
          <span>Planned Spend: {formatCurrency(allocated, event.currency)}</span>
        </div>
      </div>

      <section>
        <h2 className="font-display text-base font-bold mb-2">Overview</h2>
        <p className="text-sm text-[#1E2F26]">{plan.strategySummary}</p>
      </section>

      <section>
        <h2 className="font-display text-base font-bold mb-2">Timeline</h2>
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#D8E8DC] text-[#526D60]">
              <th className="py-1.5 pr-3">Time</th>
              <th className="py-1.5 pr-3">Activity</th>
              <th className="py-1.5 pr-3">Owner</th>
              <th className="py-1.5">Location</th>
            </tr>
          </thead>
          <tbody>
            {plan.schedule.map((slot) => (
              <tr key={slot.id} className="border-b border-[#D8E8DC]/60">
                <td className="py-1.5 pr-3 font-mono tabular-nums">
                  {slot.startTime}–{slot.endTime}
                </td>
                <td className="py-1.5 pr-3 font-medium">{slot.title}</td>
                <td className="py-1.5 pr-3">{slot.owner}</td>
                <td className="py-1.5">{slot.location}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="font-display text-base font-bold mb-2">Budget Split</h2>
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#D8E8DC] text-[#526D60]">
              <th className="py-1.5 pr-3">Category</th>
              <th className="py-1.5 pr-3">Item</th>
              <th className="py-1.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {plan.budgetSplit.map((b) => (
              <tr key={b.id} className="border-b border-[#D8E8DC]/60">
                <td className="py-1.5 pr-3">{b.category}</td>
                <td className="py-1.5 pr-3">{b.item}</td>
                <td className="py-1.5 text-right font-mono tabular-nums">
                  {formatCurrency(b.estimatedCost, event.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="font-display text-base font-bold mb-2">To-Do Checklist</h2>
        <ul className="space-y-1 text-xs">
          {plan.checklist.map((c) => (
            <li key={c.id}>
              [{c.completed ? 'x' : ' '}] ({c.phase}) {c.task} — {c.owner} ({c.deadline})
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
