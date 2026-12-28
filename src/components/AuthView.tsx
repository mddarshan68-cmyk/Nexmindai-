import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, Loader2, Mail } from 'lucide-react';
import {
  formatAuthError,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../lib/firebase';
import { NexmindLogo } from './NexmindLogo';

interface AuthViewProps {
  onSuccess: () => void;
  onCancel?: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onSuccess, onCancel }) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busyProvider, setBusyProvider] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runAuth = async (providerKey: string, label: string, fn: () => Promise<unknown>) => {
    setError(null);
    setBusyProvider(providerKey);
    try {
      await fn();
      onSuccess();
    } catch (err) {
      setError(formatAuthError(err, label));
    } finally {
      setBusyProvider(null);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }
    if (mode === 'signup' && !name.trim()) {
      setError('Please enter your name to create an account.');
      return;
    }
    await runAuth('email', 'Email/Password', () =>
      mode === 'signup'
        ? signUpWithEmail(name, email, password)
        : signInWithEmail(email, password)
    );
  };

  return (
    <div className="min-h-screen bg-[#050506] text-[#F6F1E7] relative overflow-hidden flex flex-col justify-center px-4 py-10">
      <div className="absolute inset-0 pointer-events-none">
        <img
          src="/src/assets/images/hero_obsidian_gold_1798456754685.jpg"
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050506] via-[#050506]/85 to-[#050506]/70" />
      </div>

      <div className="relative z-10 w-full max-w-md mx-auto animate-rise-in">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="mb-6 inline-flex items-center gap-2 text-sm text-[#B8AD99] hover:text-[#F6F1E7] transition-colors min-h-[44px]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </button>
        )}

        <div className="bg-[#0C0C0E]/92 backdrop-blur-xl border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl">
          <div className="flex flex-col items-center text-center mb-7">
            <NexmindLogo size={40} showWordmark={true} />
            <h1 className="font-display text-2xl font-semibold mt-5 tracking-tight">
              Think Smarter. Explore Further.
            </h1>
            <p className="text-sm text-[#B8AD99] mt-1.5">
              Sign in to sync your chats, credits, and subscription across devices.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs text-amber-200 leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busyProvider !== null}
              onClick={() => runAuth('google', 'Google', signInWithGoogle)}
              className="w-full h-12 rounded-xl bg-[#F6F1E7] text-[#0B0B0D] font-semibold text-sm flex items-center justify-center gap-3 hover:bg-white transition-colors disabled:opacity-60 active:scale-[0.99]"
            >
              {busyProvider === 'google' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.11A12 12 0 0 0 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.59H1.27a12 12 0 0 0 0 10.82l4.01-3.11z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.59l4.01 3.11C6.23 6.86 8.88 4.75 12 4.75z"
                  />
                </svg>
              )}
              <span>Continue with Google</span>
            </button>
          </div>

          <div className="my-6 flex items-center gap-3 text-xs text-[#8D8474]">
            <div className="h-px flex-1 bg-white/10" />
            <span>or with email</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#141418] mb-4">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
              }}
              className={`h-9 rounded-lg text-xs font-medium transition-colors ${
                mode === 'signin'
                  ? 'bg-[#222228] text-[#F6F1E7]'
                  : 'text-[#B8AD99] hover:text-[#F6F1E7]'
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
              className={`h-9 rounded-lg text-xs font-medium transition-colors ${
                mode === 'signup'
                  ? 'bg-[#222228] text-[#F6F1E7]'
                  : 'text-[#B8AD99] hover:text-[#F6F1E7]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-3">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs text-[#B8AD99] mb-1.5" htmlFor="auth-name">
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full h-11 rounded-xl bg-[#141418] border border-white/10 px-3.5 text-sm text-[#F6F1E7] placeholder:text-[#6F685B] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-[#B8AD99] mb-1.5" htmlFor="auth-email">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 rounded-xl bg-[#141418] border border-white/10 px-3.5 text-sm text-[#F6F1E7] placeholder:text-[#6F685B] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#B8AD99] mb-1.5" htmlFor="auth-password">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 rounded-xl bg-[#141418] border border-white/10 px-3.5 text-sm text-[#F6F1E7] placeholder:text-[#6F685B] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <button
              type="submit"
              disabled={busyProvider !== null}
              className="gold-metallic-btn w-full h-12 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.99] disabled:opacity-60 mt-1"
            >
              {busyProvider === 'email' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Mail className="w-4 h-4" />
              )}
              <span>{mode === 'signup' ? 'Create Account' : 'Sign In with Email'}</span>
            </button>
          </form>

          <p className="mt-5 text-[11px] text-center text-[#8D8474] leading-relaxed">
            Sign in securely with Google or your Email account. Email sign-in can be enabled in your Firebase Console authentication settings.
          </p>
        </div>
      </div>
    </div>
  );
};
