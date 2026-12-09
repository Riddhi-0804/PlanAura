import React, { useCallback, useEffect, useState } from 'react';
import { AgentWizard } from './components/AgentWizard';
import { AuthModal } from './components/AuthModal';
import { EventWorkspace } from './components/EventWorkspace';
import { Header, type AppView } from './components/Header';
import { ImportPlanModal } from './components/ImportPlanModal';
import { LandingPage, type EventPreset } from './components/LandingPage';
import { SavedEventsView } from './components/SavedEventsView';
import {
  deleteEvent,
  fetchEventWorkspace,
  fetchUserEvents,
  loginDemoUser,
} from './lib/api';
import type { EventRecord, EventWorkspaceData, UserProfile } from './types';

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem('planaura_theme');
  if (stored === 'dark' || stored === 'light') return stored;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const [activeView, setActiveView] = useState<AppView>('home');
  const [wizardPreset, setWizardPreset] = useState<EventPreset | null>(null);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [activeWorkspace, setActiveWorkspace] = useState<EventWorkspaceData | null>(null);
  const [appError, setAppError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem('planaura_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const loadEvents = useCallback(async (authToken: string) => {
    setEventsLoading(true);
    try {
      const list = await fetchUserEvents(authToken);
      setEvents(list);
    } catch (err) {
      setAppError(err instanceof Error ? err.message : 'Unable to load your saved events.');
    } finally {
      setEventsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      loadEvents(token);
    } else {
      setEvents([]);
      setActiveWorkspace(null);
    }
  }, [token, loadEvents]);

  const handleAuthenticated = async (newToken: string, profile: UserProfile) => {
    setToken(newToken);
    setUser(profile);
    setAppError(null);
    if (profile.isDemo) {
      try {
        const list = await fetchUserEvents(newToken);
        setEvents(list);
        if (list.length > 0) {
          const ws = await fetchEventWorkspace(list[0].id, newToken);
          setActiveWorkspace(ws);
          setActiveView('workspace');
          return;
        }
      } catch {
        // Fallback to events view
      }
    }
    setActiveView('events');
  };

  const handleEnterDemo = async () => {
    setAppError(null);
    try {
      const result = await loginDemoUser();
      await handleAuthenticated(result.token, result.user);
    } catch (err) {
      setAppError(err instanceof Error ? err.message : 'Could not open sample workspace.');
    }
  };

  const handleStartPlanning = (preset?: EventPreset) => {
    setWizardPreset(preset ?? null);
    setActiveView('wizard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = () => {
    setToken(null);
    setUser(null);
    setActiveWorkspace(null);
    setEvents([]);
    setActiveView('home');
  };

  const handleOpenEvent = async (eventId: string) => {
    if (!token) {
      setAuthModalOpen(true);
      return;
    }
    setAppError(null);
    try {
      const ws = await fetchEventWorkspace(eventId, token);
      setActiveWorkspace(ws);
      setActiveView('workspace');
    } catch (err) {
      setAppError(err instanceof Error ? err.message : 'Could not open that event.');
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (!token) return;
    try {
      await deleteEvent(eventId, token);
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
      if (activeWorkspace?.event.id === eventId) {
        setActiveWorkspace(null);
        setActiveView('events');
      }
    } catch (err) {
      setAppError(err instanceof Error ? err.message : 'Could not delete event.');
    }
  };

  const handleWorkspaceCreated = (workspace: EventWorkspaceData) => {
    setActiveWorkspace(workspace);
    setEvents((prev) => [workspace.event, ...prev.filter((e) => e.id !== workspace.event.id)]);
    setActiveView('workspace');
  };

  const handleWorkspaceUpdated = (updated: EventWorkspaceData) => {
    setActiveWorkspace(updated);
    setEvents((prev) =>
      prev.map((e) => (e.id === updated.event.id ? updated.event : e)),
    );
  };

  const handleNavigate = (view: AppView) => {
    if (view === 'events' && !user) {
      setAuthModalOpen(true);
      return;
    }
    if (view === 'workspace' && !activeWorkspace) {
      setActiveView('wizard');
      return;
    }
    setActiveView(view);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F9F5] dark:bg-[#0F1A15] text-[#1E2F26] dark:text-[#EDF5F1] transition-colors">
      <Header
        user={user}
        activeView={activeView}
        hasActiveWorkspace={Boolean(activeWorkspace)}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={handleNavigate}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
      />

      {appError && (
        <div className="no-print max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="rounded-xl border border-[#F28B82] bg-[#F28B82]/15 px-4 py-3 text-sm text-[#8B261D] dark:text-[#FCA5A5] flex items-center justify-between gap-4">
            <span>{appError}</span>
            <button
              type="button"
              onClick={() => setAppError(null)}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeView === 'home' && (
          <LandingPage
            onStartPlanning={handleStartPlanning}
            onExploreDemo={handleEnterDemo}
          />
        )}

        {activeView === 'wizard' && (
          <AgentWizard
            user={user}
            token={token}
            initialPreset={wizardPreset}
            onRequireAuth={() => setAuthModalOpen(true)}
            onEnterDemo={handleEnterDemo}
            onWorkspaceCreated={handleWorkspaceCreated}
            onImportPlan={() => setImportModalOpen(true)}
          />
        )}

        {activeView === 'events' && (
          <SavedEventsView
            events={events}
            loading={eventsLoading}
            onOpenEvent={handleOpenEvent}
            onDeleteEvent={handleDeleteEvent}
            onCreateNew={() => handleStartPlanning()}
            onImportPlan={() => setImportModalOpen(true)}
          />
        )}

        {activeView === 'workspace' && activeWorkspace && token && (
          <EventWorkspace
            token={token}
            workspace={activeWorkspace}
            onWorkspaceUpdated={handleWorkspaceUpdated}
            onBackToEvents={() => setActiveView('events')}
            onOpenImport={() => setImportModalOpen(true)}
          />
        )}
      </main>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <ImportPlanModal
        isOpen={importModalOpen}
        token={token}
        onClose={() => setImportModalOpen(false)}
        onRequireAuth={() => setAuthModalOpen(true)}
        onImported={handleWorkspaceCreated}
      />
    </div>
  );
}
