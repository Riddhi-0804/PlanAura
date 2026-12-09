import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Clock, MapPin, Pencil, Plus, Trash2, User, X } from 'lucide-react';
import type { ScheduleItem } from '../types';

const CATEGORIES: ScheduleItem['category'][] = [
  'Logistics',
  'Program',
  'Catering',
  'Networking',
  'Buffer',
];

interface SmartScheduleTabProps {
  schedule: ScheduleItem[];
  onSaveSchedule: (updated: ScheduleItem[]) => Promise<void>;
}

export const SmartScheduleTab: React.FC<SmartScheduleTabProps> = ({
  schedule,
  onSaveSchedule,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<ScheduleItem | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [newSlot, setNewSlot] = useState<Omit<ScheduleItem, 'id'>>({
    startTime: '18:00',
    endTime: '18:45',
    title: '',
    owner: 'Event Host',
    location: 'Main Room',
    notes: '',
    category: 'Program',
  });

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= schedule.length) return;
    const copy = [...schedule];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);
    await onSaveSchedule(copy);
  };

  const handleDelete = async (id: string) => {
    await onSaveSchedule(schedule.filter((s) => s.id !== id));
  };

  const startEdit = (item: ScheduleItem) => {
    setEditingId(item.id);
    setEditDraft({ ...item });
  };

  const commitEdit = async () => {
    if (!editDraft || !editDraft.title.trim()) return;
    await onSaveSchedule(
      schedule.map((s) => (s.id === editDraft.id ? editDraft : s)),
    );
    setEditingId(null);
    setEditDraft(null);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSlot.title.trim()) return;
    const created: ScheduleItem = {
      ...newSlot,
      id: `sch_${Date.now()}`,
      title: newSlot.title.trim(),
      owner: newSlot.owner.trim() || 'Coordinator',
      location: newSlot.location.trim() || 'TBD',
      notes: newSlot.notes.trim(),
    };
    await onSaveSchedule([...schedule, created]);
    setIsAdding(false);
    setNewSlot({
      startTime: '18:00',
      endTime: '18:45',
      title: '',
      owner: 'Event Host',
      location: 'Main Room',
      notes: '',
      category: 'Program',
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
            Event Timeline
          </h2>
          <p className="text-xs text-[#526D60] dark:text-[#9EB8AC] mt-0.5">
            Your hour-by-hour timeline. Click the pencil to edit times, use arrows to reorder, or add a new activity.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsAdding((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#68B092] hover:bg-[#549B7D] dark:bg-[#7CD4B0] dark:hover:bg-[#64BF9A] text-white dark:text-[#0F1A15] font-semibold px-3.5 py-2 text-xs transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Time Slot</span>
        </button>
      </div>

      {isAdding && (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-2xl border border-[#68B092] dark:border-[#7CD4B0] bg-[#F4F9F5] dark:bg-[#16261F] p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1E2F26] dark:text-[#EDF5F1] mb-1">Start</label>
              <input
                type="time"
                required
                value={newSlot.startTime}
                onChange={(e) => setNewSlot({ ...newSlot, startTime: e.target.value })}
                className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3 py-2 text-sm font-mono tabular-nums text-[#1E2F26] dark:text-[#EDF5F1]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E2F26] dark:text-[#EDF5F1] mb-1">End</label>
              <input
                type="time"
                required
                value={newSlot.endTime}
                onChange={(e) => setNewSlot({ ...newSlot, endTime: e.target.value })}
                className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3 py-2 text-sm font-mono tabular-nums text-[#1E2F26] dark:text-[#EDF5F1]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#1E2F26] dark:text-[#EDF5F1] mb-1">Type</label>
              <select
                value={newSlot.category}
                onChange={(e) =>
                  setNewSlot({ ...newSlot, category: e.target.value as ScheduleItem['category'] })
                }
                className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label className="block text-xs font-medium text-[#1E2F26] dark:text-[#EDF5F1] mb-1">Activity</label>
              <input
                type="text"
                required
                value={newSlot.title}
                onChange={(e) => setNewSlot({ ...newSlot, title: e.target.value })}
                placeholder="e.g., Welcome Toast"
                className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E2F26] dark:text-[#EDF5F1] mb-1">Who&apos;s in Charge</label>
              <input
                type="text"
                value={newSlot.owner}
                onChange={(e) => setNewSlot({ ...newSlot, owner: e.target.value })}
                className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E2F26] dark:text-[#EDF5F1] mb-1">Where</label>
              <input
                type="text"
                value={newSlot.location}
                onChange={(e) => setNewSlot({ ...newSlot, location: e.target.value })}
                className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1E2F26] dark:text-[#EDF5F1] mb-1">Helpful Notes</label>
            <input
              type="text"
              value={newSlot.notes}
              onChange={(e) => setNewSlot({ ...newSlot, notes: e.target.value })}
              placeholder="Setup cues, reminders, or extra details"
              className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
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
              Save Time Slot
            </button>
          </div>
        </form>
      )}

      {schedule.length === 0 ? (
        <div className="rounded-2xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] p-8 text-center">
          <p className="text-sm text-[#526D60] dark:text-[#9EB8AC]">No schedule slots added yet.</p>
        </div>
      ) : (
        <div className="divide-y divide-[#D8E8DC] dark:divide-[#263F34] rounded-2xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] overflow-hidden">
          {schedule.map((slot, index) => {
            const isEditing = editingId === slot.id && editDraft;

            if (isEditing && editDraft) {
              return (
                <div key={slot.id} className="p-5 bg-[#F4F9F5] dark:bg-[#0F1A15] space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <input
                      type="text"
                      value={editDraft.startTime}
                      onChange={(e) => setEditDraft({ ...editDraft, startTime: e.target.value })}
                      className="rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] px-3 py-2 text-sm font-mono tabular-nums text-[#1E2F26] dark:text-[#EDF5F1]"
                      aria-label="Start time"
                    />
                    <input
                      type="text"
                      value={editDraft.endTime}
                      onChange={(e) => setEditDraft({ ...editDraft, endTime: e.target.value })}
                      className="rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] px-3 py-2 text-sm font-mono tabular-nums text-[#1E2F26] dark:text-[#EDF5F1]"
                      aria-label="End time"
                    />
                    <select
                      value={editDraft.category}
                      onChange={(e) =>
                        setEditDraft({
                          ...editDraft,
                          category: e.target.value as ScheduleItem['category'],
                        })
                      }
                      className="sm:col-span-2 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={editDraft.title}
                      onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                      className="rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] px-3 py-2 text-sm font-medium text-[#1E2F26] dark:text-[#EDF5F1]"
                      placeholder="Activity title"
                    />
                    <input
                      type="text"
                      value={editDraft.owner}
                      onChange={(e) => setEditDraft({ ...editDraft, owner: e.target.value })}
                      className="rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
                      placeholder="Who's in charge"
                    />
                    <input
                      type="text"
                      value={editDraft.location}
                      onChange={(e) => setEditDraft({ ...editDraft, location: e.target.value })}
                      className="rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
                      placeholder="Location"
                    />
                  </div>
                  <input
                    type="text"
                    value={editDraft.notes}
                    onChange={(e) => setEditDraft({ ...editDraft, notes: e.target.value })}
                    className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] px-3 py-2 text-sm text-[#1E2F26] dark:text-[#EDF5F1]"
                    placeholder="Notes"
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
                key={slot.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-[#F4F9F5]/60 dark:hover:bg-[#0F1A15]/60 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-start gap-4 min-w-0">
                  <div className="shrink-0 sm:w-32">
                    <div className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-[#1E2F26] dark:text-[#EDF5F1] tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-[#68B092] dark:text-[#7CD4B0]" />
                      <span>
                        {slot.startTime}–{slot.endTime}
                      </span>
                    </div>
                    <div className="text-xs text-[#526D60] dark:text-[#9EB8AC] mt-1">{slot.category}</div>
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-semibold text-[#1E2F26] dark:text-[#EDF5F1]">
                      {slot.title}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#526D60] dark:text-[#9EB8AC]">
                      <span className="inline-flex items-center gap-1">
                        <User className="w-3.5 h-3.5" />
                        {slot.owner}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {slot.location}
                      </span>
                    </div>
                    {slot.notes && (
                      <p className="text-xs text-[#526D60] dark:text-[#9EB8AC] mt-2 leading-relaxed">
                        {slot.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 self-end sm:self-start">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => handleMove(index, -1)}
                    aria-label="Move earlier"
                    className="p-2 rounded-lg text-[#526D60] dark:text-[#9EB8AC] hover:bg-[#F4F9F5] dark:hover:bg-[#0F1A15] hover:text-[#1E2F26] dark:hover:text-[#EDF5F1] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={index === schedule.length - 1}
                    onClick={() => handleMove(index, 1)}
                    aria-label="Move later"
                    className="p-2 rounded-lg text-[#526D60] dark:text-[#9EB8AC] hover:bg-[#F4F9F5] dark:hover:bg-[#0F1A15] hover:text-[#1E2F26] dark:hover:text-[#EDF5F1] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(slot)}
                    aria-label="Edit activity"
                    className="p-2 rounded-lg text-[#526D60] dark:text-[#9EB8AC] hover:bg-[#F4F9F5] dark:hover:bg-[#0F1A15] hover:text-[#1E2F26] dark:hover:text-[#EDF5F1] cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(slot.id)}
                    aria-label="Remove activity"
                    className="p-2 rounded-lg text-[#526D60] dark:text-[#9EB8AC] hover:bg-[#F28B82]/15 hover:text-[#8B261D] dark:hover:text-[#FCA5A5] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
