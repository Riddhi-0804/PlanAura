import React, { useState } from 'react';
import { ArrowRight, Loader2, X } from 'lucide-react';
import { loginDemoUser, loginUser, registerUser } from '../lib/api';
import type { UserProfile } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'signup';
  onClose: () => void;
  onAuthenticated: (token: string, user: UserProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  onClose,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result =
        mode === 'login'
          ? await loginUser(email, password)
          : await registerUser(name, email, password);
      onAuthenticated(result.token, result.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const result = await loginDemoUser();
      onAuthenticated(result.token, result.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open the sample workspace.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2F26]/40 dark:bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#16261F] border border-[#D8E8DC] dark:border-[#263F34] shadow-xl p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h2 id="auth-modal-title" className="text-xl font-bold text-[#1E2F26] dark:text-[#EDF5F1]">
              {mode === 'login' ? 'Welcome back to PlanAura' : 'Create your PlanAura account'}
            </h2>
            <p className="text-sm text-[#526D60] dark:text-[#9EB8AC] mt-1">
              Keep your schedules, budgets, and safety checks saved in one place.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in window"
            className="p-2 rounded-lg text-[#526D60] dark:text-[#9EB8AC] hover:bg-[#F4F9F5] dark:hover:bg-[#263F34] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F4F9F5] dark:bg-[#0F1A15] rounded-xl border border-[#D8E8DC] dark:border-[#263F34] mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-2 px-3 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'login'
                ? 'bg-white dark:bg-[#16261F] text-[#1E2F26] dark:text-[#EDF5F1] shadow-xs'
                : 'text-[#526D60] dark:text-[#9EB8AC] hover:text-[#1E2F26] dark:hover:text-[#EDF5F1]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`py-2 px-3 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'signup'
                ? 'bg-white dark:bg-[#16261F] text-[#1E2F26] dark:text-[#EDF5F1] shadow-xs'
                : 'text-[#526D60] dark:text-[#9EB8AC] hover:text-[#1E2F26] dark:hover:text-[#EDF5F1]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="block text-sm font-medium text-[#1E2F26] dark:text-[#EDF5F1] mb-1.5">
                Your Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3.5 py-2.5 text-sm text-[#1E2F26] dark:text-[#EDF5F1] placeholder:text-[#526D60]/60 dark:placeholder:text-[#9EB8AC]/50 focus:outline-none focus:ring-2 focus:ring-[#68B092] dark:focus:ring-[#7CD4B0]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-[#1E2F26] dark:text-[#EDF5F1] mb-1.5">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@example.com"
              className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3.5 py-2.5 text-sm text-[#1E2F26] dark:text-[#EDF5F1] placeholder:text-[#526D60]/60 dark:placeholder:text-[#9EB8AC]/50 focus:outline-none focus:ring-2 focus:ring-[#68B092] dark:focus:ring-[#7CD4B0]"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-sm font-medium text-[#1E2F26] dark:text-[#EDF5F1] mb-1.5">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-white dark:bg-[#0F1A15] px-3.5 py-2.5 text-sm text-[#1E2F26] dark:text-[#EDF5F1] placeholder:text-[#526D60]/60 dark:placeholder:text-[#9EB8AC]/50 focus:outline-none focus:ring-2 focus:ring-[#68B092] dark:focus:ring-[#7CD4B0]"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#F28B82] bg-[#F28B82]/15 px-3.5 py-2.5 text-sm text-[#8B261D] dark:text-[#FCA5A5]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#68B092] hover:bg-[#549B7D] dark:bg-[#7CD4B0] dark:hover:bg-[#64BF9A] disabled:opacity-60 text-white dark:text-[#0F1A15] font-semibold py-2.5 px-4 text-sm transition-colors cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#D8E8DC] dark:border-[#263F34]">
          <button
            type="button"
            disabled={loading}
            onClick={handleDemoLogin}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#D8E8DC] dark:border-[#263F34] bg-[#F4F9F5] dark:bg-[#0F1A15] hover:bg-[#A7D7C5]/30 dark:hover:bg-[#263F34] text-[#1E2F26] dark:text-[#EDF5F1] font-medium py-2.5 px-4 text-sm transition-colors cursor-pointer"
          >
            <span>Try Sample Event Workspace</span>
            <ArrowRight className="w-4 h-4 text-[#526D60] dark:text-[#9EB8AC]" />
          </button>
          <p className="text-xs text-[#526D60] dark:text-[#9EB8AC] text-center mt-2">
            Explore ready-made summit and festival plans right away.
          </p>
        </div>
      </div>
    </div>
  );
};
