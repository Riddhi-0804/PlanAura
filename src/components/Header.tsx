import React from 'react';
import { LogOut, Moon, Sun, User } from 'lucide-react';
import type { UserProfile } from '../types';

export type AppView = 'home' | 'wizard' | 'events' | 'workspace';

interface HeaderProps {
  user: UserProfile | null;
  activeView: AppView;
  hasActiveWorkspace: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNavigate: (view: AppView) => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  activeView,
  hasActiveWorkspace,
  theme,
  onToggleTheme,
  onNavigate,
  onOpenAuth,
  onSignOut,
}) => {
  return (
    <header className="no-print sticky top-0 z-40 w-full bg-white/85 dark:bg-[#0F1A15]/85 backdrop-blur-md border-b border-[#D8E8DC] dark:border-[#263F34] transition-colors">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#1E2F26] dark:text-[#EDF5F1] whitespace-nowrap shrink-0 cursor-pointer"
        >
          PlanAura
        </button>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#526D60] dark:text-[#9EB8AC]">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
              activeView === 'home'
                ? 'text-[#1E2F26] dark:text-[#EDF5F1] underline underline-offset-8 decoration-[#68B092] dark:decoration-[#7CD4B0] decoration-2'
                : 'hover:text-[#1E2F26] dark:hover:text-[#EDF5F1]'
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => onNavigate('wizard')}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
              activeView === 'wizard'
                ? 'text-[#1E2F26] dark:text-[#EDF5F1] underline underline-offset-8 decoration-[#68B092] dark:decoration-[#7CD4B0] decoration-2'
                : 'hover:text-[#1E2F26] dark:hover:text-[#EDF5F1]'
            }`}
          >
            Plan an Event
          </button>
          <button
            type="button"
            onClick={() => onNavigate('events')}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
              activeView === 'events'
                ? 'text-[#1E2F26] dark:text-[#EDF5F1] underline underline-offset-8 decoration-[#68B092] dark:decoration-[#7CD4B0] decoration-2'
                : 'hover:text-[#1E2F26] dark:hover:text-[#EDF5F1]'
            }`}
          >
            Saved Events
          </button>
          {hasActiveWorkspace && (
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                activeView === 'workspace'
                  ? 'text-[#1E2F26] dark:text-[#EDF5F1] underline underline-offset-8 decoration-[#68B092] dark:decoration-[#7CD4B0] decoration-2'
                  : 'hover:text-[#1E2F26] dark:hover:text-[#EDF5F1]'
              }`}
            >
              My Event
            </button>
          )}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="p-2.5 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-[#F4F9F5] dark:bg-[#16261F] text-[#526D60] dark:text-[#9EB8AC] hover:text-[#1E2F26] dark:hover:text-[#EDF5F1] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {user ? (
            <div className="flex items-center gap-2.5">
              <span className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-[#526D60] dark:text-[#9EB8AC] max-w-[160px] truncate">
                <User className="w-4 h-4 shrink-0 text-[#68B092] dark:text-[#7CD4B0]" />
                <span className="truncate">{user.name}</span>
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#16261F] hover:bg-[#F4F9F5] dark:hover:bg-[#263F34] px-3.5 py-2 text-xs font-medium text-[#1E2F26] dark:text-[#EDF5F1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-xl bg-[#68B092] hover:bg-[#549B7D] dark:bg-[#7CD4B0] dark:hover:bg-[#64BF9A] px-4 py-2 text-sm font-semibold text-white dark:text-[#0F1A15] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
