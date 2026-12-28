import React, { useState } from 'react';
import {
  Check,
  ChevronRight,
  Globe,
  Loader2,
  LogOut,
  MonitorSmartphone,
  Shield,
  User as UserIcon,
} from 'lucide-react';
import {
  FREE_DAILY_CREDITS,
  LANGUAGES,
  PRODUCT_MAP,
  formatPlanName,
  isProPlan,
  type ChatSession,
  type UserProfile,
} from '../types';
import { updateUserPreferences } from '../lib/firebase';
import { ProductIcon } from './ProductIcon';

interface ProfileViewProps {
  profile: UserProfile | null;
  isAdmin: boolean;
  recentChats: ChatSession[];
  language: string;
  onChangeLanguage: (lang: string) => void;
  onProfileNameUpdated: (name: string) => void;
  onOpenChat: (chat: ChatSession) => void;
  onOpenPlans: () => void;
  onOpenAdmin: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  isAdmin,
  recentChats,
  language,
  onChangeLanguage,
  onProfileNameUpdated,
  onOpenChat,
  onOpenPlans,
  onOpenAdmin,
  onOpenAuth,
  onSignOut,
}) => {
  const [editingName, setEditingName] = useState(profile?.displayName || '');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  if (!profile) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-5 animate-rise-in">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#141418] border border-white/10 flex items-center justify-center text-[#E8C967]">
          <UserIcon className="w-7 h-7" />
        </div>
        <h1 className="font-display text-2xl font-semibold">Sign in to your NEXMIND AI profile</h1>
        <p className="text-sm text-[#B8AD99] leading-relaxed">
          Sync your chats across all seven AI products, track daily credits, and manage your Student or Professional subscription.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="gold-metallic-btn px-6 py-3 rounded-xl text-sm font-semibold"
        >
          Sign In / Create Account
        </button>
      </div>
    );
  }

  const isPro = isProPlan(profile.planTier);
  const limit = profile.creditsLimitDaily || FREE_DAILY_CREDITS;

  const handleSaveName = async () => {
    const clean = editingName.trim();
    if (!clean) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      await updateUserPreferences(profile.uid, { displayName: clean });
      onProfileNameUpdated(clean);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-rise-in">
      {/* Header Card */}
      <div className="rounded-3xl bg-[#0C0C0E] border border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          {profile.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-2xl object-cover border border-[#D4AF37]/40 shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-[#18181D] border border-white/10 flex items-center justify-center text-[#E8C967] shrink-0">
              <UserIcon className="w-7 h-7" />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-semibold truncate">{profile.displayName}</h1>
            <p className="text-sm text-[#B8AD99] truncate">{profile.email}</p>
            <p className="text-xs text-[#E8C967] mt-1">
              {formatPlanName(profile.planTier)}
              {isAdmin ? ' · Admin' : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="h-11 px-4 rounded-xl bg-[#141418] border border-white/10 text-sm text-[#C7BFA9] hover:text-white inline-flex items-center justify-center gap-2 shrink-0"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>

      {/* Stats + Settings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-[#0C0C0E] border border-white/8 p-5 space-y-4">
          <h2 className="font-display text-base font-semibold">Usage & Plan</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-[#8D8474]">Used today</p>
              <p className="font-display text-2xl font-semibold tabular-nums mt-0.5">
                {profile.creditsUsedToday}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#8D8474]">Total requests</p>
              <p className="font-display text-2xl font-semibold tabular-nums mt-0.5">
                {profile.totalRequests}
              </p>
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-[#B8AD99]">
              <span>Daily allowance</span>
              <span className="font-mono tabular-nums">
                {isPro ? 'Unlimited*' : `${limit} credits`}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] to-[#EA580C]"
                style={{
                  width: isPro
                    ? `${Math.min(profile.creditsUsedToday, 100)}%`
                    : `${Math.min((profile.creditsUsedToday / limit) * 100, 100)}%`,
                }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenPlans}
            className="gold-metallic-btn w-full h-11 rounded-xl text-sm font-semibold"
          >
            {isPro ? 'View Subscription' : 'Upgrade to Pro'}
          </button>
        </div>

        <div className="rounded-2xl bg-[#0C0C0E] border border-white/8 p-5 space-y-4">
          <h2 className="font-display text-base font-semibold">Preferences</h2>
          <div className="space-y-1.5">
            <label htmlFor="profile-name" className="block text-xs text-[#8D8474]">
              Display name
            </label>
            <div className="flex gap-2">
              <input
                id="profile-name"
                type="text"
                value={editingName}
                onChange={(e) => setEditingName(e.target.value)}
                className="flex-1 h-10 rounded-xl bg-[#141418] border border-white/10 px-3 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
              />
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveName}
                className="h-10 px-4 rounded-xl bg-[#1F1F25] border border-white/10 text-xs font-medium text-[#E8C967] hover:bg-[#2A2A32] inline-flex items-center gap-1.5"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : savedNotice ? <Check className="w-3.5 h-3.5" /> : null}
                {savedNotice ? 'Saved' : 'Save'}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-lang" className="flex items-center gap-1.5 text-xs text-[#8D8474]">
              <Globe className="w-3.5 h-3.5 text-[#E8C967]" />
              Preferred AI response language
            </label>
            <select
              id="profile-lang"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value)}
              className="w-full h-10 rounded-xl bg-[#141418] border border-white/10 px-3 text-sm text-[#F6F1E7] focus:outline-none focus:border-[#D4AF37]"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="bg-[#0C0C0E]">
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Platform note for live screen sharing */}
      <div className="rounded-2xl bg-[#0C0C0E] border border-white/8 p-5 flex items-start gap-3.5">
        <MonitorSmartphone className="w-5 h-5 text-[#E8C967] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h3 className="text-sm font-semibold">Mobile vs Web Capabilities</h3>
          <p className="text-xs text-[#A89E8B] leading-relaxed">
            The desktop website supports full login, text, voice, and camera/image upload without live screen sharing. Supported mobile devices can capture and share a live screen frame directly inside NEXMIND AI where native capabilities permit.
          </p>
        </div>
      </div>

      {isAdmin && (
        <button
          type="button"
          onClick={onOpenAdmin}
          className="w-full rounded-2xl bg-[#11100C] border border-[#D4AF37]/40 p-5 flex items-center justify-between gap-4 hover:bg-[#17150F] transition-colors text-left"
        >
          <div className="flex items-center gap-3.5">
            <Shield className="w-5 h-5 text-[#E8C967]" />
            <div>
              <h3 className="font-display text-base font-semibold">Open Admin Dashboard</h3>
              <p className="text-xs text-[#B8AD99]">
                Manage users, approve subscriptions, track Free vs Pro usage, and inspect AI providers.
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#E8C967]" />
        </button>
      )}

      {/* Recent Chats */}
      <div className="rounded-2xl bg-[#0C0C0E] border border-white/8 p-5 space-y-3">
        <h2 className="font-display text-base font-semibold">Saved Conversations ({recentChats.length})</h2>
        {recentChats.length === 0 ? (
          <p className="text-xs text-[#7E7666]">Your conversations across all seven products will appear here.</p>
        ) : (
          <div className="divide-y divide-white/8">
            {recentChats.slice(0, 8).map((chat) => {
              const p = PRODUCT_MAP[chat.productId];
              return (
                <button
                  key={chat.id}
                  type="button"
                  onClick={() => onOpenChat(chat)}
                  className="w-full py-3 flex items-center gap-3 text-left hover:bg-white/[0.03] -mx-2 px-2 rounded-xl transition-colors"
                >
                  <span
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: p.glow, color: p.accent }}
                  >
                    <ProductIcon productId={chat.productId} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{chat.title}</p>
                    <p className="text-xs text-[#8D8474]">
                      {p.name} · {chat.messageCount} messages
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#6F685B] shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
