import React from 'react';
import { ArrowRight, Calendar, Plus, Trash2, Upload, Users } from 'lucide-react';
import { formatCurrency } from '../lib/api';
import type { EventRecord } from '../types';

interface SavedEventsViewProps {
  events: EventRecord[];
  loading: boolean;
  onOpenEvent: (eventId: string) => void;
  onDeleteEvent: (eventId: string) => void;
  onCreateNew: () => void;
  onImportPlan: () => void;
}

export const SavedEventsView: React.FC<SavedEventsViewProps> = ({
  events,
  loading,
  onOpenEvent,
  onDeleteEvent,
  onCreateNew,
  onImportPlan,
}) => {
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
            Your Saved Events
          </h1>
          <p className="text-sm text-[#526D60] dark:text-[#9EB8AC] mt-1">
            Open any event below to adjust the schedule, tweak your budget, or check off tasks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onImportPlan}
            className="inline-flex items-center gap-2 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] hover:bg-[#F4F9F5] dark:hover:bg-[#263F34] text-[#1E2F26] dark:text-[#EDF5F1] font-semibold px-4 py-2.5 text-sm transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-4 h-4 text-[#68B092] dark:text-[#7CD4B0]" />
            <span>Import Plan</span>
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-2 rounded-xl bg-[#68B092] hover:bg-[#549B7D] dark:bg-[#7CD4B0] dark:hover:bg-[#64BF9A] text-white dark:text-[#0F1A15] font-semibold px-4 py-2.5 text-sm transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Plan Another Event</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-48 rounded-2xl bg-white dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34] p-6 animate-pulse"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34] p-10 text-center max-w-xl mx-auto">
          <h2 className="font-display text-lg font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
            No events planned yet
          </h2>
          <p className="text-sm text-[#526D60] dark:text-[#9EB8AC] mt-2">
            Tell us your event date, guest count, and budget to get a personalized, stress-free plan in seconds.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onCreateNew}
              className="inline-flex items-center gap-2 rounded-xl bg-[#68B092] hover:bg-[#549B7D] dark:bg-[#7CD4B0] dark:hover:bg-[#64BF9A] text-white dark:text-[#0F1A15] font-semibold px-5 py-2.5 text-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Start Planning Your Event</span>
            </button>
            <button
              type="button"
              onClick={onImportPlan}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-[#F4F9F5] dark:bg-[#0F1A15] hover:bg-[#A7D7C5]/20 dark:hover:bg-[#263F34] text-[#1E2F26] dark:text-[#EDF5F1] font-semibold px-5 py-2.5 text-sm transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#68B092] dark:text-[#7CD4B0]" />
              <span>Import Plan</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {events.map((evt) => (
            <article
              key={evt.id}
              className="rounded-2xl bg-white dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34] p-6 flex flex-col justify-between hover:border-[#68B092] dark:hover:border-[#7CD4B0] transition-colors"
            >
              <div>
                <div className="text-xs text-[#526D60] dark:text-[#9EB8AC] flex items-center gap-2">
                  <span>{evt.eventType}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#154D2B] dark:text-[#7CD4B0] font-medium">
                    Ready to Go!
                  </span>
                </div>
                <h2 className="font-display text-lg font-bold text-[#1E2F26] dark:text-[#EDF5F1] mt-2 line-clamp-2">
                  {evt.title}
                </h2>

                <div className="mt-4 pt-4 border-t border-[#D8E8DC] dark:border-[#263F34] grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-[#526D60] dark:text-[#9EB8AC] flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Date</span>
                    </div>
                    <div className="font-mono font-medium text-[#1E2F26] dark:text-[#EDF5F1] tabular-nums mt-0.5">
                      {evt.eventDate}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#526D60] dark:text-[#9EB8AC] flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      <span>Guests</span>
                    </div>
                    <div className="font-mono font-medium text-[#1E2F26] dark:text-[#EDF5F1] tabular-nums mt-0.5">
                      {evt.guestCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#526D60] dark:text-[#9EB8AC]">Budget</div>
                    <div className="font-mono font-medium text-[#1E2F26] dark:text-[#EDF5F1] tabular-nums mt-0.5">
                      {formatCurrency(evt.totalBudget, evt.currency)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onOpenEvent(evt.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#68B092] hover:bg-[#549B7D] dark:bg-[#7CD4B0] dark:hover:bg-[#64BF9A] text-white dark:text-[#0F1A15] font-semibold px-4 py-2 text-xs transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Open Event</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteEvent(evt.id)}
                  aria-label={`Delete ${evt.title}`}
                  className="p-2 rounded-xl text-[#526D60] dark:text-[#9EB8AC] hover:text-[#8B261D] dark:hover:text-[#FCA5A5] hover:bg-[#F28B82]/15 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
