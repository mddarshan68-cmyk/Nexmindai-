import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Award,
  Bell,
  BookOpen,
  Home,
  Loader2,
  MessageSquare,
  User as UserIcon,
} from 'lucide-react';
import {
  DAILY_MORAL_STORIES,
  type AppView,
  type ChatSession,
  type ProductId,
  type SubscriptionRequest,
  type UserProfile,
} from './types';
import {
  auth,
  ensureUserProfile,
  isBootstrappedAdmin,
  listUserChats,
  listUserSubscriptionRequests,
  logOutUser,
  updateUserPreferences,
} from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NexmindLogo } from './components/NexmindLogo';
import { HomeView } from './components/HomeView';
import { ProductWorkspace } from './components/ProductWorkspace';
import { StoriesView } from './components/StoriesView';
import { PlansView } from './components/PlansView';
import { ProfileView } from './components/ProfileView';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthView } from './components/AuthView';

function MainApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [recentChats, setRecentChats] = useState<ChatSession[]>([]);
  const [userRequests, setUserRequests] = useState<SubscriptionRequest[]>([]);
  const [providersStatus, setProvidersStatus] = useState({ gemini: true, openai: false });

  // Open on the flagship Ask (AI Assistant) or Home screen; Home stays one tap away
  const [view, setView] = useState<AppView>('product');
  const [activeProductId, setActiveProductId] = useState<ProductId>('nex2');
  const [activeChat, setActiveChat] = useState<ChatSession | null>(null);
  const [language, setLanguage] = useState('en');
  const [bellOpen, setBellOpen] = useState(false);
  const [seedPrompt, setSeedPrompt] = useState<string | undefined>(undefined);
  const [seedImage, setSeedImage] = useState<{ dataUrl: string; mimeType: string } | undefined>(
    undefined
  );

  const isAdmin = isBootstrappedAdmin(user) || profile?.role === 'admin';
  const avatarLetter = (profile?.displayName || user?.email || 'M').trim().charAt(0).toUpperCase();

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d: { providers?: { gemini?: boolean; openai?: boolean } }) => {
        if (d?.providers) {
          setProvidersStatus({
            gemini: Boolean(d.providers.gemini),
            openai: Boolean(d.providers.openai),
          });
        }
      })
      .catch(() => {
        // Keep defaults
      });
  }, []);

  const refreshUserData = useCallback(async (uid: string) => {
    try {
      const [chats, reqs] = await Promise.all([
        listUserChats(uid),
        listUserSubscriptionRequests(uid),
      ]);
      setRecentChats(chats);
      setUserRequests(reqs);
    } catch (err) {
      console.error('Unable to refresh user data:', err);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const loaded = await ensureUserProfile(currentUser);
          setProfile(loaded);
          if (loaded?.preferredLanguage) {
            setLanguage(loaded.preferredLanguage);
          }
          await refreshUserData(currentUser.uid);
        } catch (err) {
          console.error('Failed to load profile:', err);
        }
      } else {
        setProfile(null);
        setRecentChats([]);
        setUserRequests([]);
        setActiveChat(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [refreshUserData]);

  const handleOpenProduct = (
    productId: ProductId,
    prompt?: string,
    image?: { dataUrl: string; mimeType: string }
  ) => {
    setActiveProductId(productId);
    setActiveChat(null);
    setSeedPrompt(prompt);
    setSeedImage(image);
    setView('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenChat = (chat: ChatSession) => {
    setActiveProductId(chat.productId);
    setActiveChat(chat);
    setSeedPrompt(undefined);
    setSeedImage(undefined);
    setView('product');
  };

  const handleLanguageChange = async (lang: string) => {
    setLanguage(lang);
    if (profile) {
      setProfile((prev) => (prev ? { ...prev, preferredLanguage: lang } : prev));
      try {
        await updateUserPreferences(profile.uid, { preferredLanguage: lang });
      } catch {
        // Non-blocking preference save
      }
    }
  };

  const handleSignOut = async () => {
    await logOutUser();
    setView('home');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen nex-theme-bg text-[#FAF4EC] flex flex-col items-center justify-center gap-4">
        <NexmindLogo size={42} showWordmark={true} />
        <Loader2 className="w-5 h-5 animate-spin text-[#FB923C]" />
      </div>
    );
  }

  if (view === 'auth') {
    return (
      <AuthView
        onSuccess={() => setView('product')}
        onCancel={() => setView('home')}
      />
    );
  }

  return (
    <div className="min-h-screen nex-theme-bg text-[#FAF4EC] flex flex-col">
      {/* Top Bar matching Nex Theme Mockup */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#0B0603]/85 backdrop-blur-md border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setView('home')}
            className="whitespace-nowrap shrink-0 focus-visible:outline-none"
          >
            <NexmindLogo size={30} showWordmark={true} />
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#BBA895]">
            {[
              { id: 'home' as const, label: 'Home' },
              { id: 'product' as const, label: 'Ask' },
              { id: 'story' as const, label: 'Story' },
              { id: 'plans' as const, label: 'Plans' },
              { id: 'profile' as const, label: 'Profile' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#FAF4EC] ${
                  view === item.id ? 'text-[#FB923C]' : ''
                }`}
              >
                {item.label}
              </button>
            ))}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setView('admin')}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#FAF4EC] ${
                  view === 'admin' ? 'text-[#FB923C]' : ''
                }`}
              >
                Admin
              </button>
            )}
          </nav>

          <div className="flex items-center gap-3 shrink-0 relative">
            <button
              type="button"
              aria-label="Daily updates"
              onClick={() => setBellOpen((prev) => !prev)}
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#FB923C] hover:bg-[#F97316]/12 transition-colors"
            >
              <Bell className="w-[19px] h-[19px] fill-[#FB923C]/20" />
            </button>

            {bellOpen && (
              <div className="absolute right-12 top-11 w-64 rounded-2xl bg-[#160B05] border border-[#F97316]/30 shadow-2xl p-3 space-y-2 z-50">
                <p className="text-xs font-semibold text-[#FAF4EC] px-1">Today on NEXMIND AI</p>
                <button
                  type="button"
                  onClick={() => {
                    setBellOpen(false);
                    setView('story');
                  }}
                  className="w-full text-left p-2.5 rounded-xl bg-white/[0.04] hover:bg-[#F97316]/12 text-xs text-[#DECDBB]"
                >
                  <p className="font-medium text-[#FDBA74]">Daily Moral Story</p>
                  <p className="mt-0.5 line-clamp-1">{DAILY_MORAL_STORIES[0].title}</p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBellOpen(false);
                    setView('plans');
                  }}
                  className="w-full text-left p-2.5 rounded-xl bg-white/[0.04] hover:bg-[#F97316]/12 text-xs text-[#DECDBB]"
                >
                  <p className="font-medium text-[#FDBA74]">Student & Pro Plans</p>
                  <p className="mt-0.5">School & College discounts available</p>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setView(user ? 'profile' : 'auth')}
              aria-label={user ? 'Open profile' : 'Sign in'}
              className="w-10 h-10 rounded-full bg-gradient-to-br from-[#FDBA74] via-[#F97316] to-[#EA580C] text-white font-display font-semibold text-base flex items-center justify-center shadow-[0_0_16px_rgba(249,115,22,0.4)] hover:brightness-110 transition-all overflow-hidden shrink-0"
            >
              {profile?.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                avatarLetter
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-[74px] md:pb-8">
        {view === 'home' && (
          <HomeView
            profile={profile}
            isSignedIn={Boolean(user)}
            recentChats={recentChats}
            language={language}
            onOpenProduct={handleOpenProduct}
            onOpenChat={handleOpenChat}
            onOpenAuth={() => setView('auth')}
            onOpenProfile={() => setView('profile')}
            onOpenPlans={() => setView('plans')}
          />
        )}

        {view === 'product' && (
          <ProductWorkspace
            productId={activeProductId}
            user={user}
            profile={profile}
            allChats={recentChats}
            activeChat={activeChat}
            language={language}
            providersStatus={providersStatus}
            seedPrompt={seedPrompt}
            seedImage={seedImage}
            onClearSeed={() => {
              setSeedPrompt(undefined);
              setSeedImage(undefined);
            }}
            onChangeLanguage={(lang) => void handleLanguageChange(lang)}
            onSwitchProduct={(id) => {
              setActiveProductId(id);
              setActiveChat(null);
            }}
            onSelectChat={setActiveChat}
            onChatsChanged={() => {
              if (user) void refreshUserData(user.uid);
            }}
            onProfileUsageUpdated={(usage) => {
              setProfile((prev) => (prev ? { ...prev, ...usage } : prev));
            }}
            onBackHome={() => setView('home')}
            onOpenAuth={() => setView('auth')}
            onOpenPlans={() => setView('plans')}
          />
        )}

        {view === 'story' && <StoriesView onOpenProduct={handleOpenProduct} />}

        {view === 'plans' && (
          <PlansView
            user={user}
            profile={profile}
            userRequests={userRequests}
            onOpenAuth={() => setView('auth')}
            onRequestCreated={(req) => setUserRequests((prev) => [req, ...prev])}
          />
        )}

        {view === 'profile' && (
          <ProfileView
            profile={profile}
            isAdmin={isAdmin}
            recentChats={recentChats}
            language={language}
            onChangeLanguage={(lang) => void handleLanguageChange(lang)}
            onProfileNameUpdated={(name) =>
              setProfile((prev) => (prev ? { ...prev, displayName: name } : prev))
            }
            onOpenChat={handleOpenChat}
            onOpenPlans={() => setView('plans')}
            onOpenAdmin={() => setView('admin')}
            onOpenAuth={() => setView('auth')}
            onSignOut={() => void handleSignOut()}
          />
        )}

        {view === 'admin' && (
          <AdminDashboard isAdmin={isAdmin} providersStatus={providersStatus} />
        )}
      </main>

      {/* Mobile 5-Tab Bottom Bar matching Screenshot: Home | Ask | Story | Plans | Profile */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[66px] pb-safe bg-[#0D0703]/95 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-5 items-center px-1"
      >
        {[
          { id: 'home' as const, label: 'Home', icon: Home },
          { id: 'product' as const, label: 'Ask', icon: MessageSquare },
          { id: 'story' as const, label: 'Story', icon: BookOpen },
          { id: 'plans' as const, label: 'Plans', icon: Award },
          { id: 'profile' as const, label: 'Profile', icon: UserIcon },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = view === tab.id || (tab.id === 'profile' && view === 'admin');
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 transition-colors ${
                active ? 'text-[#FB923C]' : 'text-[#BBA895]'
              }`}
            >
              <span
                className={`px-3.5 py-1 rounded-full transition-colors ${
                  active ? 'bg-[#3C2211]' : 'bg-transparent'
                }`}
              >
                <Icon className="w-[19px] h-[19px]" />
              </span>
              <span className="text-[11px] font-medium tracking-tight">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
