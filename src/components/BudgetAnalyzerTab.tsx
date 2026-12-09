import React, { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { AlertTriangle, Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { formatCurrency } from '../lib/api';
import type { BudgetCategory, BudgetItem, CurrencyCode } from '../types';

const BUDGET_CATEGORIES: BudgetCategory[] = [
  'Venue',
  'Food',
  'Decor',
  'Tech/AV',
  'Program',
  'Contingency',
];

const CATEGORY_COLORS: Record<BudgetCategory, string> = {
  Venue: '#549B7D',
  Food: '#68B092',
  Decor: '#A7D7C5',
  'Tech/AV': '#3B7A62',
  Program: '#7CD4B0',
  Contingency: '#FDD663',
};

interface BudgetAnalyzerTabProps {
  totalBudget: number;
  guestCount: number;
  currency: CurrencyCode;
  budgetSplit: BudgetItem[];
  onSaveBudget: (updated: BudgetItem[]) => Promise<void>;
}

export const BudgetAnalyzerTab: React.FC<BudgetAnalyzerTabProps> = ({
  totalBudget,
  guestCount,
  currency,
  budgetSplit,
  onSaveBudget,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<BudgetItem | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [newItem, setNewItem] = useState<Omit<BudgetItem, 'id'>>({
    category: 'Food',
    item: '',
    estimatedCost: 500,
    notes: '',
  });

  const allocatedTotal = useMemo(
    () => budgetSplit.reduce((sum, item) => sum + Number(item.estimatedCost || 0), 0),
    [budgetSplit],
  );
  const remaining = totalBudget - allocatedTotal;
  const isOverBudget = remaining < 0;
  const perGuest = allocatedTotal / Math.max(1, guestCount);

  const chartData = useMemo(() => {
    const grouped = new Map<BudgetCategory, number>();
    for (const item of budgetSplit) {
      grouped.set(
        item.category,
        (grouped.get(item.category) ?? 0) + Number(item.estimatedCost || 0),
      );
    }
    return Array.from(grouped.entries())
      .filter(([, value]) => value > 0)
      .map(([name, value]) => ({
        name,
        value,
        color: CATEGORY_COLORS[name] ?? '#68B092',
      }));
  }, [budgetSplit]);

  const handleDelete = async (id: string) => {
    await onSaveBudget(budgetSplit.filter((b) => b.id !== id));
  };

  const commitEdit = async () => {
    if (!editDraft || !editDraft.item.trim()) return;
    await onSaveBudget(
      budgetSplit.map((b) =>
        b.id === editDraft.id
          ? { ...editDraft, estimatedCost: Math.max(0, Number(editDraft.estimatedCost) || 0) }
          : b,
      ),
    );
    setEditingId(null);
    setEditDraft(null);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItem.item.trim()) return;
    const created: BudgetItem = {
      ...newItem,
      id: `bud_${Date.now()}`,
      item: newItem.item.trim(),
      estimatedCost: Math.max(0, Number(newItem.estimatedCost) || 0),
      notes: newItem.notes.trim(),
    };
    await onSaveBudget([...budgetSplit, created]);
    setIsAdding(false);
    setNewItem({ category: 'Food', item: '', estimatedCost: 500, notes: '' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
          Budget Breakdown
        </h2>
        <p className="text-xs text-[#526D60] dark:text-[#9EB8AC] mt-0.5">
          See how your money is split across categories. Edit any cost below and your remaining budget updates automatically.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] p-4">
          <div className="text-xs text-[#526D60] dark:text-[#9EB8AC]">Total Budget</div>
          <div className="font-mono text-lg font-semibold text-[#1E2F26] dark:text-[#EDF5F1] tabular-nums mt-1">
            {formatCurrency(totalBudget, currency)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] p-4">
          <div className="text-xs text-[#526D60] dark:text-[#9EB8AC]">Planned Spending</div>
          <div className="font-mono text-lg font-semibold text-[#1E2F26] dark:text-[#EDF5F1] tabular-nums mt-1">
            {formatCurrency(allocatedTotal, currency)}
          </div>
        </div>
        <div
          className={`rounded-2xl border p-4 ${
            isOverBudget
              ? 'border-[#F28B82] bg-[#F28B82]/12'
              : 'border-[#81C995] dark:border-[#52997B] bg-[#81C995]/12 dark:bg-[#7CD4B0]/10'
          }`}
        >
          <div className="text-xs text-[#526D60] dark:text-[#9EB8AC]">
            {isOverBudget ? 'Over Budget By' : 'Budget Left'}
          </div>
          <div
            className={`font-mono text-lg font-semibold tabular-nums mt-1 ${
              isOverBudget
                ? 'text-[#8B261D] dark:text-[#FCA5A5]'
                : 'text-[#154D2B] dark:text-[#7CD4B0]'
            }`}
          >
            {isOverBudget
              ? `-${formatCurrency(Math.abs(remaining), currency)}`
              : formatCurrency(remaining, currency)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] p-4">
          <div className="text-xs text-[#526D60] dark:text-[#9EB8AC]">Cost Per Guest</div>
          <div className="font-mono text-lg font-semibold text-[#1E2F26] dark:text-[#EDF5F1] tabular-nums mt-1">
            {formatCurrency(perGuest, currency)}
          </div>
        </div>
      </div>

      {isOverBudget && (
        <div className="rounded-2xl border border-[#F28B82] bg-[#F28B82]/15 p-4 flex items-start gap-3 text-sm text-[#8B261D] dark:text-[#FCA5A5]">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Heads-up, you&apos;re slightly over budget: </span>
            <span>
              Your planned items total{' '}
              <span className="font-mono font-semibold tabular-nums">
                {formatCurrency(Math.abs(remaining), currency)}
              </span>{' '}
              more than your target. Trim an amount below or use Ask Your Planner to rebalance things.
            </span>
          </div>
        </div>
      )}

      {/* Donut Chart + Category Summary */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 rounded-2xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] p-5">
        <div className="md:col-span-5 h-60 flex items-center justify-center">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={86}
                  paddingAngle={2}
                >
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} stroke="transparent" />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0), currency)}
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#D8E8DC',
                    backgroundColor: '#16261F',
                    color: '#EDF5F1',
                    fontSize: '12px',
                  }}
                  itemStyle={{ color: '#EDF5F1' }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <span className="text-xs text-[#526D60] dark:text-[#9EB8AC]">No budget items yet</span>
          )}
        </div>

        <div className="md:col-span-7 flex flex-col justify-center space-y-2.5">
          <h3 className="font-display text-sm font-bold text-[#1E2F26] dark:text-[#EDF5F1] mb-1">
            Where Your Budget Goes
          </h3>
          {chartData.map((entry) => {
            const pct = allocatedTotal > 0 ? ((entry.value / allocatedTotal) * 100).toFixed(1) : '0';
            return (
              <div
                key={entry.name}
                className="flex items-center justify-between gap-3 text-sm py-1.5 border-b border-[#D8E8DC]/60 dark:border-[#263F34] last:border-b-0"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: entry.color }}
                    aria-hidden="true"
                  />
                  <span className="text-[#1E2F26] dark:text-[#EDF5F1] font-medium truncate">
                    {entry.name}
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono text-xs sm:text-sm tabular-nums shrink-0">
                  <span className="text-[#526D60] dark:text-[#9EB8AC]">{pct}%</span>
                  <span className="font-semibold text-[#1E2F26] dark:text-[#EDF5F1]">
                    {formatCurrency(entry.value, currency)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Line Items Header + Add Form */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
            Expense Items
          </h3>
          <p className="text-xs text-[#526D60] dark:text-[#9EB8AC]">
            Click the pencil icon next to any item to change its cost.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsAdding((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#68B092] hover:bg-[#549B7D] dark:bg-[#7CD4B0] dark:hover:bg-[#64BF9A] text-white dark:text-[#0F1A15] font-semibold px-3.5 py-2 text-xs transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Expense</span>
        </button>
      </div>

      {isAdding && (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-2xl border border-[#68B092] dark:border-[#7CD4B0] bg-[#F4F9F5] dark:bg-[#16261F] p-5 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={newItem.category}
              onChange={(e) =>
                setNewItem({ ...newItem, category: e.target.value as BudgetCategory })
              }
              className="rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
            >
              {BUDGET_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={newItem.item}
              onChange={(e) => setNewItem({ ...newItem, item: e.target.value })}
              placeholder="What is this expense for?"
              className="sm:col-span-2 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
            />
            <input
              type="number"
              min={0}
              step={10}
              required
              value={newItem.estimatedCost}
              onChange={(e) => setNewItem({ ...newItem, estimatedCost: Number(e.target.value) })}
              className="rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3 py-2 text-sm font-mono tabular-nums text-[#1E2F26] dark:text-[#EDF5F1]"
            />
          </div>
          <input
            type="text"
            value={newItem.notes}
            onChange={(e) => setNewItem({ ...newItem, notes: e.target.value })}
            placeholder="Vendor or helpful notes"
            className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3.5 py-2 text-xs font-medium text-[#526D60] dark:text-[#9EB8AC] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#68B092] hover:bg-[#549B7D] dark:bg-[#7CD4B0] dark:hover:bg-[#64BF9A] px-4 py-2 text-xs font-semibold text-white dark:text-[#0F1A15] cursor-pointer"
            >
              Save Expense
            </button>
          </div>
        </form>
      )}

      <div className="divide-y divide-[#D8E8DC] dark:divide-[#263F34] rounded-2xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] overflow-hidden">
        {budgetSplit.map((row) => {
          const isEditing = editingId === row.id && editDraft;
          if (isEditing && editDraft) {
            return (
              <div key={row.id} className="p-4 bg-[#F4F9F5] dark:bg-[#0F1A15] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <select
                    value={editDraft.category}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, category: e.target.value as BudgetCategory })
                    }
                    className="rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
                  >
                    {BUDGET_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={editDraft.item}
                    onChange={(e) => setEditDraft({ ...editDraft, item: e.target.value })}
                    className="sm:col-span-2 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] px-3 py-2 text-sm font-medium text-[#1E2F26] dark:text-[#EDF5F1]"
                  />
                  <input
                    type="number"
                    min={0}
                    step={10}
                    value={editDraft.estimatedCost}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, estimatedCost: Number(e.target.value) })
                    }
                    className="rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] px-3 py-2 text-sm font-mono tabular-nums text-[#1E2F26] dark:text-[#EDF5F1]"
                  />
                </div>
                <input
                  type="text"
                  value={editDraft.notes}
                  onChange={(e) => setEditDraft({ ...editDraft, notes: e.target.value })}
                  className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setEditDraft(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] px-3 py-1.5 text-xs font-medium text-[#526D60] dark:text-[#9EB8AC] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="button"
                    onClick={commitEdit}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#68B092] hover:bg-[#549B7D] dark:bg-[#7CD4B0] dark:hover:bg-[#64BF9A] px-3 py-1.5 text-xs font-semibold text-white dark:text-[#0F1A15] cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                </div>
              </div>
            );
          }

          return (
            <div
              key={row.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F4F9F5]/60 dark:hover:bg-[#0F1A15]/60 transition-colors"
            >
              <div className="min-w-0">
                <div className="text-xs text-[#526D60] dark:text-[#9EB8AC]">{row.category}</div>
                <div className="text-sm font-semibold text-[#1E2F26] dark:text-[#EDF5F1] mt-0.5">
                  {row.item}
                </div>
                {row.notes && (
                  <div className="text-xs text-[#526D60] dark:text-[#9EB8AC] mt-1">{row.notes}</div>
                )}
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                <span className="font-mono text-sm font-semibold text-[#1E2F26] dark:text-[#EDF5F1] tabular-nums">
                  {formatCurrency(row.estimatedCost, currency)}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(row.id);
                      setEditDraft({ ...row });
                    }}
                    aria-label={`Edit ${row.item}`}
                    className="p-2 rounded-lg text-[#526D60] dark:text-[#9EB8AC] hover:bg-[#F4F9F5] dark:hover:bg-[#0F1A15] hover:text-[#1E2F26] dark:hover:text-[#EDF5F1] cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(row.id)}
                    aria-label={`Delete ${row.item}`}
                    className="p-2 rounded-lg text-[#526D60] dark:text-[#9EB8AC] hover:bg-[#F28B82]/15 hover:text-[#8B261D] dark:hover:text-[#FCA5A5] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
