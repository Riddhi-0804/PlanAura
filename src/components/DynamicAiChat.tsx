import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  Compass,
  Loader2,
  RotateCcw,
  Send,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import type { ChatMessage, ChatSender } from '../types';

const QUICK_PROMPTS = [
  'We gained 30 extra guests—adjust food budget and seating',
  'Make the schedule start 1 hour later',
  'Move 15% of decor budget into our backup fund',
];

interface DynamicAiChatProps {
  messages: ChatMessage[];
  isSending: boolean;
  error: string | null;
  canRetry?: boolean;
  onRetry?: () => Promise<void>;
  onSendMessage: (message: string) => Promise<void>;
  onCloseMobile?: () => void;
}

export const DynamicAiChat: React.FC<DynamicAiChatProps> = ({
  messages,
  isSending,
  error,
  canRetry,
  onRetry,
  onSendMessage,
  onCloseMobile,
}) => {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isSending, error]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  const handleQuickPrompt = async (prompt: string) => {
    if (isSending) return;
    await onSendMessage(prompt);
  };

  const senderMeta = (sender: ChatSender) => {
    switch (sender) {
      case 'mastermind':
        return {
          label: 'The Planner',
          icon: <Compass className="w-3.5 h-3.5 text-[#68B092] dark:text-[#7CD4B0]" />,
          container:
            'bg-[#F4F9F5] dark:bg-[#0F1A15] border-[#D8E8DC] dark:border-[#263F34]',
          labelClass: 'text-[#1E2F26] dark:text-[#EDF5F1]',
        };
      case 'workhorse':
        return {
          label: 'The Organizer',
          icon: <CalendarCheck className="w-3.5 h-3.5 text-[#68B092] dark:text-[#7CD4B0]" />,
          container:
            'bg-[#81C995]/12 dark:bg-[#7CD4B0]/10 border-[#81C995] dark:border-[#52997B]',
          labelClass: 'text-[#154D2B] dark:text-[#7CD4B0]',
        };
      case 'devils_advocate':
        return {
          label: 'The Safety Checker',
          icon: <ShieldCheck className="w-3.5 h-3.5 text-[#8B261D] dark:text-[#FCA5A5]" />,
          container: 'bg-[#F28B82]/12 border-[#F28B82]',
          labelClass: 'text-[#8B261D] dark:text-[#FCA5A5]',
        };
      default:
        return {
          label: 'You',
          icon: <User className="w-3.5 h-3.5 text-[#526D60] dark:text-[#9EB8AC]" />,
          container:
            'bg-white dark:bg-[#16261F] border-[#68B092] dark:border-[#7CD4B0]',
          labelClass: 'text-[#1E2F26] dark:text-[#EDF5F1]',
        };
    }
  };

  return (
    <aside className="flex flex-col h-full bg-white dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34] rounded-2xl overflow-hidden shadow-xs">
      <div className="px-5 py-4 border-b border-[#D8E8DC] dark:border-[#263F34] flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
            Ask Your Planner
          </h2>
          <p className="text-xs text-[#526D60] dark:text-[#9EB8AC] mt-0.5">
            Tell us what changed and we&apos;ll update your schedule, budget, and to-do list.
          </p>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close planner chat"
            className="lg:hidden p-2 rounded-lg text-[#526D60] dark:text-[#9EB8AC] hover:bg-[#F4F9F5] dark:hover:bg-[#0F1A15] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Messages Feed */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[280px] max-h-[540px] lg:max-h-[calc(100vh-310px)] bg-[#F4F9F5]/50 dark:bg-[#0F1A15]/60"
      >
        {messages.map((msg) => {
          const meta = senderMeta(msg.sender);
          return (
            <div key={msg.id} className={`rounded-xl border p-3.5 ${meta.container}`}>
              <div className={`flex items-center gap-1.5 text-xs font-semibold ${meta.labelClass}`}>
                {meta.icon}
                <span>{meta.label}</span>
              </div>
              <p className="text-xs sm:text-sm text-[#1E2F26] dark:text-[#EDF5F1] mt-1.5 leading-relaxed">
                {msg.message}
              </p>
            </div>
          );
        })}

        {isSending && (
          <div className="rounded-xl border border-[#68B092] dark:border-[#7CD4B0] bg-[#F4F9F5] dark:bg-[#0F1A15] p-3.5 flex items-center gap-2.5 text-xs text-[#1E2F26] dark:text-[#EDF5F1]">
            <Loader2 className="w-4 h-4 animate-spin text-[#68B092] dark:text-[#7CD4B0] shrink-0" />
            <span>Updating your schedule, budget, and safety checks...</span>
          </div>
        )}
      </div>

      {/* Quick Suggestions */}
      <div className="px-4 py-2.5 border-t border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] space-y-1.5">
        <div className="text-xs font-medium text-[#526D60] dark:text-[#9EB8AC]">Try asking</div>
        <div className="flex flex-col gap-1.5">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isSending}
              onClick={() => handleQuickPrompt(prompt)}
              className="text-left text-xs text-[#1E2F26] dark:text-[#EDF5F1] bg-[#F4F9F5] dark:bg-[#0F1A15] hover:bg-[#A7D7C5]/30 dark:hover:bg-[#263F34] border border-[#D8E8DC] dark:border-[#263F34] rounded-lg px-2.5 py-1.5 transition-colors truncate disabled:opacity-50 cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mx-4 mb-2 rounded-xl border border-[#F28B82] bg-[#F28B82]/15 px-3 py-2.5 text-xs text-[#8B261D] dark:text-[#FCA5A5] space-y-2">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          {canRetry && onRetry && (
            <button
              type="button"
              disabled={isSending}
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#16261F] border border-[#F28B82] px-2.5 py-1 text-xs font-semibold text-[#8B261D] dark:text-[#FCA5A5] hover:bg-[#F28B82]/10 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Try Again</span>
            </button>
          )}
        </div>
      )}

      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="p-4 border-t border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] flex gap-2"
      >
        <input
          type="text"
          value={input}
          disabled={isSending}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask your planner to change anything..."
          className="flex-1 min-w-0 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-[#F4F9F5] dark:bg-[#0F1A15] px-3.5 py-2.5 text-sm text-[#1E2F26] dark:text-[#EDF5F1] placeholder:text-[#526D60]/70 dark:placeholder:text-[#9EB8AC]/60 focus:outline-none focus:ring-2 focus:ring-[#68B092] dark:focus:ring-[#7CD4B0]"
        />
        <button
          type="submit"
          disabled={isSending || !input.trim()}
          aria-label="Send message to planner"
          className="rounded-xl bg-[#68B092] hover:bg-[#549B7D] dark:bg-[#7CD4B0] dark:hover:bg-[#64BF9A] disabled:opacity-50 text-white dark:text-[#0F1A15] px-3.5 py-2.5 transition-colors shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
};
