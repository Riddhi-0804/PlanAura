import React, { useMemo, useState } from 'react';
import { CheckSquare, Plus, Square, Trash2 } from 'lucide-react';
import type { ChecklistItem, ChecklistPhase } from '../types';

const PHASES: ChecklistPhase[] = ['Pre-event', 'Day-of', 'Post-event'];

interface ActionChecklistTabProps {
  checklist: ChecklistItem[];
  onSaveChecklist: (updated: ChecklistItem[]) => Promise<void>;
}

export const ActionChecklistTab: React.FC<ActionChecklistTabProps> = ({
  checklist,
  onSaveChecklist,
}) => {
  const [phaseFilter, setPhaseFilter] = useState<'All' | ChecklistPhase>('All');
  const [isAdding, setIsAdding] = useState(false);
  const [newTask, setNewTask] = useState('');
  const [newPhase, setNewPhase] = useState<ChecklistPhase>('Pre-event');
  const [newDeadline, setNewDeadline] = useState('');
  const [newOwner, setNewOwner] = useState('Event Host');

  const completedCount = useMemo(
    () => checklist.filter((item) => item.completed).length,
    [checklist],
  );
  const completionPct =
    checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;

  const filteredItems = useMemo(() => {
    if (phaseFilter === 'All') return checklist;
    return checklist.filter((item) => item.phase === phaseFilter);
  }, [checklist, phaseFilter]);

  const toggleItem = async (id: string) => {
    await onSaveChecklist(
      checklist.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item,
      ),
    );
  };

  const deleteItem = async (id: string) => {
    await onSaveChecklist(checklist.filter((item) => item.id !== id));
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    const item: ChecklistItem = {
      id: `chk_${Date.now()}`,
      phase: newPhase,
      task: newTask.trim(),
      deadline: newDeadline.trim() || 'TBD',
      owner: newOwner.trim() || 'Event Host',
      completed: false,
    };
    await onSaveChecklist([...checklist, item]);
    setNewTask('');
    setNewDeadline('');
    setIsAdding(false);
  };

  return (
    <div className="space-y-5">
      {/* Progress Card */}
      <div className="rounded-2xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
              To-Do Checklist
            </h2>
            <p className="text-xs text-[#526D60] dark:text-[#9EB8AC] mt-0.5">
              Your step-by-step tasks before, during, and after the event. Check items off as you finish them.
            </p>
          </div>
          <div className="font-mono text-sm font-semibold text-[#1E2F26] dark:text-[#7CD4B0] tabular-nums">
            {completedCount} of {checklist.length} done ({completionPct}%)
          </div>
        </div>
        <div
          className="w-full h-2.5 rounded-full bg-[#F4F9F5] dark:bg-[#0F1A15] border border-[#D8E8DC] dark:border-[#263F34] overflow-hidden"
          role="progressbar"
          aria-valuenow={completionPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-[#68B092] dark:bg-[#7CD4B0] transition-all duration-300"
            style={{ width: `${completionPct}%` }}
          />
        </div>
      </div>

      {/* Filter Tabs + Add Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34]">
          {(['All', ...PHASES] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setPhaseFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                phaseFilter === tab
                  ? 'bg-[#68B092] dark:bg-[#7CD4B0] text-white dark:text-[#0F1A15]'
                  : 'text-[#526D60] dark:text-[#9EB8AC] hover:text-[#1E2F26] dark:hover:text-[#EDF5F1]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setIsAdding((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#68B092] hover:bg-[#549B7D] dark:bg-[#7CD4B0] dark:hover:bg-[#64BF9A] text-white dark:text-[#0F1A15] font-semibold px-3.5 py-2 text-xs transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Task</span>
        </button>
      </div>

      {isAdding && (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-2xl border border-[#68B092] dark:border-[#7CD4B0] bg-[#F4F9F5] dark:bg-[#16261F] p-5 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={newPhase}
              onChange={(e) => setNewPhase(e.target.value as ChecklistPhase)}
              className="rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
            >
              {PHASES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              placeholder="What needs to get done?"
              className="sm:col-span-3 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={newDeadline}
              onChange={(e) => setNewDeadline(e.target.value)}
              placeholder="Due by (e.g., 2026-10-10 or Day-of 09:00)"
              className="rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
            />
            <input
              type="text"
              value={newOwner}
              onChange={(e) => setNewOwner(e.target.value)}
              placeholder="Who's doing this?"
              className="rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
            />
          </div>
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
              Save Task
            </button>
          </div>
        </form>
      )}

      <div className="divide-y divide-[#D8E8DC] dark:divide-[#263F34] rounded-2xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] overflow-hidden">
        {filteredItems.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#526D60] dark:text-[#9EB8AC]">
            No tasks in this stage yet.
          </div>
        ) : (
          filteredItems.map((item) => (
            <div
              key={item.id}
              className="p-4 flex items-start justify-between gap-4 hover:bg-[#F4F9F5]/60 dark:hover:bg-[#0F1A15]/60 transition-colors"
            >
              <button
                type="button"
                onClick={() => toggleItem(item.id)}
                className="flex items-start gap-3 text-left min-w-0 flex-1 cursor-pointer"
              >
                {item.completed ? (
                  <CheckSquare className="w-5 h-5 text-[#68B092] dark:text-[#7CD4B0] shrink-0 mt-0.5" />
                ) : (
                  <Square className="w-5 h-5 text-[#526D60] dark:text-[#9EB8AC] shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div
                    className={`text-sm font-medium ${
                      item.completed
                        ? 'line-through text-[#526D60] dark:text-[#9EB8AC]'
                        : 'text-[#1E2F26] dark:text-[#EDF5F1]'
                    }`}
                  >
                    {item.task}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#526D60] dark:text-[#9EB8AC]">
                    <span>{item.phase}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{item.deadline}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.owner}</span>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => deleteItem(item.id)}
                aria-label={`Remove task ${item.task}`}
                className="p-2 rounded-lg text-[#526D60] dark:text-[#9EB8AC] hover:bg-[#F28B82]/15 hover:text-[#8B261D] dark:hover:text-[#FCA5A5] shrink-0 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
