import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  BookOpen,
  Camera,
  ChevronRight,
  Clock,
  Mic,
  MicOff,
  MonitorSmartphone,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  AI_PRODUCTS,
  DAILY_MORAL_STORIES,
  FREE_DAILY_CREDITS,
  PRODUCT_MAP,
  formatPlanName,
  isProPlan,
  type ChatSession,
  type MoralStory,
  type ProductId,
  type UserProfile,
} from '../types';
import { NexmindLogo } from './NexmindLogo';
import { ProductIcon } from './ProductIcon';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function checkMobileLiveScreenSupport(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const canCapture = typeof navigator.mediaDevices?.getDisplayMedia === 'function';
  return isMobileUA && canCapture;
}

interface HomeViewProps {
  profile: UserProfile | null;
  isSignedIn: boolean;
  recentChats: ChatSession[];
  language: string;
  onOpenProduct: (productId: ProductId, seedPrompt?: string, seedImage?: { dataUrl: string; mimeType: string }) => void;
  onOpenChat: (chat: ChatSession) => void;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  onOpenPlans: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  profile,
  isSignedIn,
  recentChats,
  language,
  onOpenProduct,
  onOpenChat,
  onOpenAuth,
  onOpenProfile,
  onOpenPlans,
}) => {
  const [searchPrompt, setSearchPrompt] = useState('');
  const [activeStory, setActiveStory] = useState<MoralStory | null>(null);
  const [listening, setListening] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [canMobileScreenShare, setCanMobileScreenShare] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    setCanMobileScreenShare(checkMobileLiveScreenSupport());
  }, []);

  const handleUniversalSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = searchPrompt.trim();
    if (!clean) {
      onOpenProduct('nex2');
      return;
    }
    setSearchPrompt('');
    onOpenProduct('nex2', clean);
  };

  const toggleVoice = () => {
    setMediaNotice(null);
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) {
      setMediaNotice('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    const rec = new Ctor();
    rec.lang = language === 'en' ? 'en-IN' : language;
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join(' ')
        .trim();
      if (transcript) {
        setSearchPrompt((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => {
      setMediaNotice('Could not capture voice audio. Check microphone permissions.');
      setListening(false);
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleCameraFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMediaNotice(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setMediaNotice('Please select a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMediaNotice('Image must be under 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      onOpenProduct(
        'nex2',
        searchPrompt.trim() || 'Analyze this image and explain the key details.',
        { dataUrl, mimeType: file.type }
      );
      setSearchPrompt('');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleMobileLiveScreenCapture = async () => {
    setMediaNotice(null);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(video.videoWidth || 1280, 1280);
      canvas.height = Math.round(canvas.width * ((video.videoHeight || 720) / (video.videoWidth || 1280)));
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
      stream.getTracks().forEach((t) => t.stop());
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      onOpenProduct(
        'nex2',
        searchPrompt.trim() || 'Help me understand what is currently on my screen.',
        { dataUrl, mimeType: 'image/jpeg' }
      );
    } catch {
      setMediaNotice('Live screen capture was cancelled or is unavailable on this device.');
    }
  };

  const usedCredits = profile?.creditsUsedToday ?? 0;
  const isPro = profile ? isProPlan(profile.planTier) : false;
  const limitCredits = profile?.creditsLimitDaily ?? FREE_DAILY_CREDITS;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-10 animate-rise-in">
      {/* Daily Moral Stories at Top */}
      <section aria-labelledby="stories-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-4 h-4 text-[#E8C967] shrink-0" />
            <h2 id="stories-heading" className="font-display text-base sm:text-lg font-semibold text-[#F6F1E7] truncate">
              Daily Moral Stories
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenProduct('creators', 'Write a short, inspiring original moral story about curiosity and kindness in 180 words.')}
            className="text-xs font-medium text-[#E8C967] hover:text-[#F5E1A4] transition-colors whitespace-nowrap shrink-0 min-h-[36px] flex items-center gap-1"
          >
            New AI story
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {DAILY_MORAL_STORIES.map((story) => (
            <button
              key={story.id}
              type="button"
              onClick={() => setActiveStory(story)}
              className="group relative rounded-2xl overflow-hidden text-left h-44 sm:h-48 bg-[#0C0C0E] border border-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] transition-transform duration-200 hover:-translate-y-0.5"
            >
              <img
                src={story.imageUrl}
                alt={story.title}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/15" />
              <div className="relative z-10 h-full p-4 flex flex-col justify-end">
                <div className="flex items-center gap-1.5 text-[11px] text-[#E8C967] mb-1">
                  <span>{story.theme}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#D4CBB8]">{story.readTime}</span>
                </div>
                <h3 className="font-display text-base font-semibold text-[#FAF6EE] leading-snug">
                  {story.title}
                </h3>
                <p className="text-xs text-[#D4CBB8] mt-1 line-clamp-1">{story.moral}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Hero + Universal AI Search Box */}
      <section className="relative rounded-3xl overflow-hidden bg-[#0C0C0E] border border-white/10">
        <img
          src="/src/assets/images/hero_obsidian_gold_1798456754685.jpg"
          alt="Obsidian and metallic gold architectural texture"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#050506]/95 via-[#050506]/78 to-[#050506]/45" />

        <div className="relative z-10 p-6 sm:p-8 lg:p-10 max-w-3xl space-y-6">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <NexmindLogo size={38} showWordmark={false} />
              <span className="text-xs font-medium tracking-[0.14em] text-[#E8C967]">
                NEXMIND AI
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold tracking-tight leading-[1.12] [text-wrap:balance]">
              Think Smarter. <span className="gold-gradient-text">Explore Further.</span>
            </h1>
            <p className="text-sm sm:text-base text-[#C7BFA9] max-w-xl leading-relaxed">
              Seven specialized AI assistants powered by real multimodal intelligence — ready for coding, reasoning, visual creation, maths, study notes, and writing.
            </p>
          </div>

          <form
            onSubmit={handleUniversalSubmit}
            className="bg-[#0B0B0D]/90 backdrop-blur-md border border-white/12 rounded-2xl p-2 focus-within:border-[#D4AF37]/70 transition-colors"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={searchPrompt}
                onChange={(e) => setSearchPrompt(e.target.value)}
                placeholder="Ask NEXMIND AI anything..."
                className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-sm sm:text-base text-[#F6F1E7] placeholder:text-[#7E7666] focus:outline-none"
                aria-label="Universal AI search prompt"
              />
              <button
                type="submit"
                aria-label="Send prompt"
                className="gold-metallic-btn h-11 w-11 rounded-xl flex items-center justify-center shrink-0 transition-transform active:scale-95"
              >
                <ArrowUp className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-1.5 pt-2 border-t border-white/8 flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={toggleVoice}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    listening
                      ? 'bg-orange-500/20 text-orange-300'
                      : 'text-[#C7BFA9] hover:text-[#F6F1E7] hover:bg-white/5'
                  }`}
                >
                  {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  <span>{listening ? 'Stop' : 'Voice'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[40px] px-3 rounded-lg text-xs font-medium text-[#C7BFA9] hover:text-[#F6F1E7] hover:bg-white/5 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Camera</span>
                </button>
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  capture="environment"
                  className="hidden"
                  onChange={handleCameraFile}
                />

                {canMobileScreenShare && (
                  <button
                    type="button"
                    onClick={handleMobileLiveScreenCapture}
                    className="min-h-[40px] px-3 rounded-lg text-xs font-medium text-[#E8C967] hover:text-[#F5E1A4] hover:bg-[#D4AF37]/10 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <MonitorSmartphone className="w-3.5 h-3.5" />
                    <span>Live Screen</span>
                  </button>
                )}
              </div>

              <span className="text-[11px] text-[#8D8474] px-2">
                Routes to NEX2
              </span>
            </div>
          </form>

          {mediaNotice && (
            <p className="text-xs text-amber-300">{mediaNotice}</p>
          )}
        </div>
      </section>

      {/* Seven AI Product Cards */}
      <section aria-labelledby="products-heading" className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 id="products-heading" className="font-display text-xl sm:text-2xl font-semibold text-[#F6F1E7]">
              Seven AI Products
            </h2>
            <p className="text-sm text-[#B8AD99] mt-1">
              Each workspace is tuned for a distinct task with its own tools and history.
            </p>
          </div>
          <span className="hidden sm:inline text-xs text-[#8D8474] tabular-nums whitespace-nowrap">
            7 specialized workspaces
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {AI_PRODUCTS.map((product) => (
            <button
              key={product.id}
              type="button"
              onClick={() => onOpenProduct(product.id)}
              className="group text-left rounded-2xl p-5 bg-[#0C0C0E] border border-white/8 hover:border-[#D4AF37]/45 transition-all duration-200 flex flex-col justify-between min-h-[168px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <span
                    className="w-11 h-11 rounded-xl flex items-center justify-center border border-white/10"
                    style={{ backgroundColor: product.glow, color: product.accent }}
                  >
                    <ProductIcon productId={product.id} className="w-5 h-5" />
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#6F685B] group-hover:text-[#E8C967] group-hover:translate-x-0.5 transition-all" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#F6F1E7] leading-tight">
                    {product.name}
                  </h3>
                  <p className="text-xs text-[#E8C967]/90 mt-1">{product.subtitle}</p>
                </div>
                <p className="text-xs text-[#A89E8B] leading-relaxed line-clamp-2">
                  {product.description}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Chats & Account Overview */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <div className="lg:col-span-2 rounded-2xl bg-[#0C0C0E] border border-white/8 p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#E8C967]" />
              <h2 className="font-display text-lg font-semibold">Recent Chats</h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenProduct('nex2')}
              className="text-xs font-medium text-[#E8C967] hover:text-[#F5E1A4] whitespace-nowrap min-h-[36px]"
            >
              Start new chat
            </button>
          </div>

          {!isSignedIn ? (
            <div className="flex-1 flex flex-col items-start justify-center py-6 space-y-3">
              <p className="text-sm text-[#B8AD99] max-w-md leading-relaxed">
                Sign in to save your conversations across all seven AI assistants and pick up right where you left off.
              </p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="gold-metallic-btn px-5 py-2.5 rounded-xl text-sm font-semibold transition-transform active:scale-[0.98]"
              >
                Sign In to Sync History
              </button>
            </div>
          ) : recentChats.length === 0 ? (
            <div className="flex-1 flex flex-col items-start justify-center py-6 space-y-2">
              <p className="text-sm text-[#B8AD99]">No saved conversations yet.</p>
              <p className="text-xs text-[#7E7666]">
                Choose any AI product above or ask a question in the search box to begin.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/8">
              {recentChats.slice(0, 5).map((chat) => {
                const product = PRODUCT_MAP[chat.productId];
                return (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => onOpenChat(chat)}
                    className="w-full py-3.5 flex items-center gap-3.5 text-left hover:bg-white/[0.03] -mx-2 px-2 rounded-xl transition-colors"
                  >
                    <span
                      className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: product.glow, color: product.accent }}
                    >
                      <ProductIcon productId={chat.productId} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#F6F1E7] truncate">{chat.title}</p>
                      <p className="text-xs text-[#8D8474] truncate mt-0.5">
                        {product.name} · {chat.messageCount} messages
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#6F685B] shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Profile & Plan Summary Card */}
        <div className="rounded-2xl bg-[#0C0C0E] border border-white/8 p-5 sm:p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              {profile?.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover border border-[#D4AF37]/40"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-[#18181D] border border-white/10 flex items-center justify-center text-[#E8C967]">
                  <UserIcon className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold truncate">
                  {profile ? profile.displayName : 'Guest Explorer'}
                </h2>
                <p className="text-xs text-[#B8AD99] truncate">
                  {profile ? formatPlanName(profile.planTier) : 'Free access preview'}
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-white/8">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#B8AD99]">Daily usage</span>
                <span className="font-mono tabular-nums text-[#F6F1E7]">
                  {isPro ? `${usedCredits} / Unlimited*` : `${usedCredits} / ${limitCredits}`}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/8 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] to-[#EA580C] transition-all duration-300"
                  style={{
                    width: isPro
                      ? `${Math.min((usedCredits / 100) * 100, 100)}%`
                      : `${Math.min((usedCredits / limitCredits) * 100, 100)}%`,
                  }}
                />
              </div>
              <p className="text-[11px] text-[#7E7666] leading-relaxed">
                {isPro
                  ? '*Unlimited plan access across all seven products, subject to technical and AI provider limits.'
                  : 'Free users have access to all seven products with limited daily credits.'}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onOpenPlans}
              className="gold-metallic-btn w-full h-11 rounded-xl text-sm font-semibold transition-transform active:scale-[0.98]"
            >
              {isPro ? 'Manage Subscription' : 'Explore Pro Plans'}
            </button>
            <button
              type="button"
              onClick={isSignedIn ? onOpenProfile : onOpenAuth}
              className="w-full h-11 rounded-xl bg-[#141418] border border-white/10 text-sm font-medium text-[#F6F1E7] hover:bg-[#1C1C22] transition-colors"
            >
              {isSignedIn ? 'Open Profile' : 'Sign In / Create Account'}
            </button>
          </div>
        </div>
      </section>

      {/* Moral Story Reader Modal */}
      {activeStory && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="story-modal-title"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveStory(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl overflow-hidden bg-[#0C0C0E] border border-white/12 shadow-2xl animate-rise-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-48">
              <img
                src={activeStory.imageUrl}
                alt={activeStory.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0C0C0E] via-[#0C0C0E]/35 to-transparent" />
              <button
                type="button"
                aria-label="Close story"
                onClick={() => setActiveStory(null)}
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="text-xs text-[#E8C967]">
                {activeStory.theme} · {activeStory.readTime}
              </div>
              <h3 id="story-modal-title" className="font-display text-2xl font-semibold">
                {activeStory.title}
              </h3>
              <div className="space-y-3 text-sm text-[#D4CBB8] leading-relaxed">
                {activeStory.body.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
              <div className="pt-3 border-t border-white/10">
                <p className="text-xs text-[#8D8474]">Moral</p>
                <p className="text-sm font-medium text-[#E8C967] mt-1">{activeStory.moral}</p>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const topic = activeStory.theme;
                    setActiveStory(null);
                    onOpenProduct('nex2', `Help me reflect on today's moral value: ${topic}. Give me 3 practical habits for students and creators.`);
                  }}
                  className="gold-metallic-btn px-4 py-2.5 rounded-xl text-xs font-semibold"
                >
                  Discuss with NEX2
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
