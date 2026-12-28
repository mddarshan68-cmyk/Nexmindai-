import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  Camera,
  Check,
  ChevronDown,
  Copy,
  Download,
  Globe,
  History,
  Image as ImageIcon,
  Loader2,
  Mic,
  MicOff,
  MoreVertical,
  Paperclip,
  Plus,
  Radio,
  SendHorizontal,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  AI_PRODUCTS,
  FREE_DAILY_CREDITS,
  LANGUAGES,
  PRODUCT_MAP,
  isProPlan,
  type ChatMessage,
  type ChatSession,
  type ProductId,
  type ProviderId,
  type UserProfile,
} from '../types';
import {
  createChatSession,
  deleteChatSession,
  listChatMessages,
  recordAIUsage,
  saveChatExchange,
} from '../lib/firebase';
import { ProductIcon } from './ProductIcon';
import { NexOrb } from './NexOrb';
import { LiveModeModal } from './LiveModeModal';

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
  return isMobileUA && typeof navigator.mediaDevices?.getDisplayMedia === 'function';
}

const ART_STYLES = ['Cinematic Gold', 'Photorealistic', 'Minimalist', 'Editorial', 'Concept Art', 'Architecture'];
const ART_RATIOS = ['1:1', '4:3', '3:4', '16:9', '9:16'];

interface ProductWorkspaceProps {
  productId: ProductId;
  user: User | null;
  profile: UserProfile | null;
  allChats: ChatSession[];
  activeChat: ChatSession | null;
  language: string;
  providersStatus: { gemini: boolean; openai: boolean };
  seedPrompt?: string;
  seedImage?: { dataUrl: string; mimeType: string };
  onClearSeed: () => void;
  onChangeLanguage: (lang: string) => void;
  onSwitchProduct: (id: ProductId) => void;
  onSelectChat: (chat: ChatSession | null) => void;
  onChatsChanged: () => void;
  onProfileUsageUpdated: (update: { creditsUsedToday: number; totalRequests: number; lastUsageDate: string }) => void;
  onBackHome: () => void;
  onOpenAuth: () => void;
  onOpenPlans: () => void;
}

export const ProductWorkspace: React.FC<ProductWorkspaceProps> = ({
  productId,
  user,
  profile,
  allChats,
  activeChat,
  language,
  providersStatus,
  seedPrompt,
  seedImage,
  onClearSeed,
  onChangeLanguage,
  onSwitchProduct,
  onSelectChat,
  onChatsChanged,
  onProfileUsageUpdated,
  onOpenAuth,
  onOpenPlans,
}) => {
  const product = PRODUCT_MAP[productId];
  const productChats = allChats.filter((c) => c.productId === productId);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [attachedImage, setAttachedImage] = useState<{ dataUrl: string; mimeType: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [provider, setProvider] = useState<ProviderId>('gemini');
  const [listening, setListening] = useState(false);
  const [liveOpen, setLiveOpen] = useState(false);
  const [canMobileScreenShare, setCanMobileScreenShare] = useState(false);

  // Nex Art specific controls (defaults to Prompt Studio after paid key declined)
  const [artMode, setArtMode] = useState<'generate' | 'prompt'>('prompt');
  const [artRatio, setArtRatio] = useState('1:1');
  const [artStyle, setArtStyle] = useState('Cinematic Gold');
  const [generatedArt, setGeneratedArt] = useState<Array<{ url: string; prompt: string; ratio: string }>>([]);

  const attachInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const consumedSeedRef = useRef<string | null>(null);

  useEffect(() => {
    setCanMobileScreenShare(checkMobileLiveScreenSupport());
  }, []);

  useEffect(() => {
    setError(null);
    if (!activeChat) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    setLoadingHistory(true);
    listChatMessages(activeChat.id)
      .then((list) => {
        if (!cancelled) setMessages(list);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load conversation.');
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeChat?.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  useEffect(() => {
    if (seedImage) {
      setAttachedImage(seedImage);
    }
    if (!seedPrompt) {
      consumedSeedRef.current = null;
      return;
    }
    if (consumedSeedRef.current !== seedPrompt) {
      consumedSeedRef.current = seedPrompt;
      setInput(seedPrompt);
      onClearSeed();
    }
  }, [seedPrompt, seedImage, onClearSeed]);

  const checkCanSend = (): boolean => {
    if (!profile) return true;
    if (isProPlan(profile.planTier)) return true;
    const limit = profile.creditsLimitDaily || FREE_DAILY_CREDITS;
    if (profile.creditsUsedToday >= limit) {
      setError(
        `You have reached your ${limit} free daily credits across the seven AI products. Upgrade to Pro for unlimited plan access.`
      );
      return false;
    }
    return true;
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please choose a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Please select an image smaller than 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAttachedImage({ dataUrl: String(reader.result || ''), mimeType: file.type });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const toggleVoice = () => {
    setError(null);
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) {
      setError('Voice input is not supported in this browser.');
      return;
    }
    const rec = new Ctor();
    rec.lang = language === 'en' ? 'en-IN' : language;
    rec.interimResults = false;
    rec.onresult = (event) => {
      const text = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join(' ')
        .trim();
      if (text) setInput((prev) => (prev ? `${prev} ${text}` : text));
    };
    rec.onerror = () => {
      setError('Unable to access microphone. Please check permissions.');
      setListening(false);
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleLiveTrigger = () => {
    setError(null);
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
    }
    if (!checkCanSend()) return;
    setLiveOpen(true);
  };

  const handleAskLive = async (params: {
    prompt: string;
    image?: { dataUrl: string; mimeType: string };
    onDelta: (partial: string) => void;
    signal: AbortSignal;
  }): Promise<string> => {
    if (!checkCanSend()) {
      throw new Error(
        `You have reached your ${profile?.creditsLimitDaily || FREE_DAILY_CREDITS} free daily credits.`
      );
    }

    const { prompt, image, onDelta, signal } = params;
    const tempUserId = `live_u_${Date.now()}`;
    const tempAiId = `live_a_${Date.now()}`;
    const priorHistory = messages.map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [
      ...prev,
      {
        id: tempUserId,
        userId: user?.uid || 'guest',
        role: 'user',
        text: prompt,
        hasImage: Boolean(image),
        imageMimeType: image?.mimeType,
        imagePreviewUrl: image?.dataUrl,
        language,
      },
    ]);

    let finalText = '';
    let finalModel = 'gemini-helium';
    let finalProvider: ProviderId = provider;
    let addedPlaceholder = false;

    try {
      if (provider === 'gemini') {
        const resp = await fetch('/api/ai/chat/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            productId,
            message: prompt,
            history: priorHistory,
            language,
            imageBase64: image?.dataUrl,
            imageMimeType: image?.mimeType,
          }),
        });
        const contentType = resp.headers.get('content-type') || '';
        if (!resp.ok || !contentType.includes('text/event-stream') || !resp.body) {
          const errPayload = (await resp.json().catch(() => ({}))) as { error?: string };
          throw new Error(errPayload.error || 'Could not stream response from Gemini.');
        }

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';

          for (const frame of frames) {
            const line = frame.split('\n').find((l) => l.startsWith('data: '));
            if (!line) continue;
            const rawJson = line.slice(6).trim();
            if (!rawJson) continue;
            const evt = JSON.parse(rawJson) as {
              type?: 'delta' | 'done' | 'error';
              text?: string;
              error?: string;
              modelUsed?: string;
              provider?: ProviderId;
            };
            if (evt.type === 'error') {
              throw new Error(evt.error || 'Gemini encountered an error while responding.');
            }
            if (evt.type === 'delta' && evt.text) {
              finalText += evt.text;
              onDelta(finalText);
              if (!addedPlaceholder) {
                addedPlaceholder = true;
                setMessages((prev) => [
                  ...prev,
                  {
                    id: tempAiId,
                    userId: user?.uid || 'guest',
                    role: 'assistant',
                    text: finalText,
                    hasImage: false,
                    modelUsed: finalModel,
                    language,
                  },
                ]);
              } else {
                const snapshot = finalText;
                setMessages((prev) =>
                  prev.map((m) => (m.id === tempAiId ? { ...m, text: snapshot } : m))
                );
              }
            } else if (evt.type === 'done') {
              if (evt.modelUsed) finalModel = evt.modelUsed;
              if (evt.provider) finalProvider = evt.provider;
            }
          }
        }
        if (!finalText.trim()) {
          throw new Error('No response text was returned by Gemini. Please try again.');
        }
      } else {
        const resp = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            productId,
            message: prompt,
            history: priorHistory,
            language,
            provider,
            imageBase64: image?.dataUrl,
            imageMimeType: image?.mimeType,
          }),
        });
        const data = (await resp.json()) as {
          text?: string;
          modelUsed?: string;
          provider?: ProviderId;
          error?: string;
        };
        if (!resp.ok || !data.text) {
          throw new Error(data.error || 'Could not get a response from the AI service.');
        }
        finalText = data.text;
        finalModel = data.modelUsed || 'gpt-4o-mini';
        finalProvider = data.provider || provider;
        onDelta(finalText);
        setMessages((prev) => [
          ...prev,
          {
            id: tempAiId,
            userId: user?.uid || 'guest',
            role: 'assistant',
            text: finalText,
            hasImage: false,
            modelUsed: finalModel,
            language,
          },
        ]);
      }

      if (user && profile) {
        let session = activeChat;
        const isFirst = !session;
        if (!session) {
          session = await createChatSession({
            uid: user.uid,
            productId,
            title: prompt.slice(0, 64),
            language,
          });
          onSelectChat(session);
        }
        await saveChatExchange({
          chatId: session.id,
          uid: user.uid,
          currentMessageCount: session.messageCount,
          titleIfFirst: isFirst ? prompt.slice(0, 64) : undefined,
          language,
          userText: prompt,
          userHasImage: Boolean(image),
          userImageMimeType: image?.mimeType,
          assistantText: finalText,
          modelUsed: finalModel,
        });
        const usage = await recordAIUsage({
          user,
          profile,
          productId,
          provider: finalProvider,
          language,
          hasImage: Boolean(image),
        });
        onProfileUsageUpdated(usage);
        onChatsChanged();
      }

      return finalText;
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempUserId && m.id !== tempAiId));
      throw err;
    }
  };

  const handleGenerateArt = async (promptOverride?: string) => {
    const prompt = (promptOverride ?? input).trim();
    if (!prompt) {
      setError('Describe the image you want Nex Art to create.');
      return;
    }
    if (!checkCanSend()) return;
    setError(null);
    setLoading(true);
    const refImage = attachedImage;

    try {
      const resp = await fetch('/api/ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          aspectRatio: artRatio,
          style: artStyle,
          referenceImageBase64: refImage?.dataUrl,
          referenceImageMimeType: refImage?.mimeType,
        }),
      });
      const data = (await resp.json()) as {
        imageDataUrl?: string;
        caption?: string;
        modelUsed?: string;
        error?: string;
      };
      if (!resp.ok || !data.imageDataUrl) {
        throw new Error(data.error || 'Image generation failed. Please try again.');
      }

      setGeneratedArt((prev) => [{ url: data.imageDataUrl!, prompt, ratio: artRatio }, ...prev]);
      setInput('');
      setAttachedImage(null);

      if (user && profile) {
        const usage = await recordAIUsage({
          user,
          profile,
          productId: 'art',
          provider: 'gemini',
          language,
          hasImage: Boolean(refImage),
        });
        onProfileUsageUpdated(usage);

        let session = activeChat;
        const isFirst = !session;
        if (!session) {
          session = await createChatSession({
            uid: user.uid,
            productId: 'art',
            title: prompt.slice(0, 64),
            language,
          });
          onSelectChat(session);
        }
        await saveChatExchange({
          chatId: session.id,
          uid: user.uid,
          currentMessageCount: session.messageCount,
          titleIfFirst: isFirst ? prompt.slice(0, 64) : undefined,
          language,
          userText: `Generate image (${artRatio}, ${artStyle}): ${prompt}`,
          userHasImage: Boolean(refImage),
          userImageMimeType: refImage?.mimeType,
          assistantText:
            data.caption ||
            `Generated image successfully for prompt: "${prompt}" using ${data.modelUsed || 'gemini-3.1-flash-lite-image'}.`,
          modelUsed: data.modelUsed || 'gemini-3.1-flash-lite-image',
        });
        onChatsChanged();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate image.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (promptOverride?: string) => {
    const text = (promptOverride ?? input).trim();
    if (!text && !attachedImage) return;
    if (productId === 'art' && artMode === 'generate') {
      await handleGenerateArt(text);
      return;
    }
    if (!checkCanSend()) return;

    const finalPrompt = text || 'Analyze this image carefully and explain what you see.';
    const imageToSend = attachedImage;
    setError(null);
    setInput('');
    setAttachedImage(null);
    setLoading(true);

    const tempUserId = `local_u_${Date.now()}`;
    const tempAiId = `local_a_${Date.now()}`;
    const tempUserMsg: ChatMessage = {
      id: tempUserId,
      userId: user?.uid || 'guest',
      role: 'user',
      text: finalPrompt,
      hasImage: Boolean(imageToSend),
      imageMimeType: imageToSend?.mimeType,
      imagePreviewUrl: imageToSend?.dataUrl,
      language,
    };
    const priorHistory = messages.map((m) => ({ role: m.role, text: m.text }));
    setMessages((prev) => [...prev, tempUserMsg]);

    let finalText = '';
    let finalModel = 'gemini-helium';
    let finalProvider: ProviderId = provider;

    try {
      if (provider === 'gemini') {
        const resp = await fetch('/api/ai/chat/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId,
            message: finalPrompt,
            history: priorHistory,
            language,
            imageBase64: imageToSend?.dataUrl,
            imageMimeType: imageToSend?.mimeType,
          }),
        });

        const contentType = resp.headers.get('content-type') || '';
        if (!resp.ok || !contentType.includes('text/event-stream') || !resp.body) {
          const errPayload = (await resp.json().catch(() => ({}))) as { error?: string };
          throw new Error(errPayload.error || 'Could not stream response from Gemini.');
        }

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let addedPlaceholder = false;

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';

          for (const frame of frames) {
            const line = frame.split('\n').find((l) => l.startsWith('data: '));
            if (!line) continue;
            const rawJson = line.slice(6).trim();
            if (!rawJson) continue;
            const evt = JSON.parse(rawJson) as {
              type?: 'delta' | 'done' | 'error';
              text?: string;
              error?: string;
              modelUsed?: string;
              provider?: ProviderId;
            };
            if (evt.type === 'error') {
              throw new Error(evt.error || 'Gemini encountered an error while responding.');
            }
            if (evt.type === 'delta' && evt.text) {
              finalText += evt.text;
              if (!addedPlaceholder) {
                addedPlaceholder = true;
                setMessages((prev) => [
                  ...prev,
                  {
                    id: tempAiId,
                    userId: user?.uid || 'guest',
                    role: 'assistant',
                    text: finalText,
                    hasImage: false,
                    modelUsed: finalModel,
                    language,
                  },
                ]);
              } else {
                const snapshot = finalText;
                setMessages((prev) =>
                  prev.map((m) => (m.id === tempAiId ? { ...m, text: snapshot } : m))
                );
              }
            } else if (evt.type === 'done') {
              if (evt.modelUsed) finalModel = evt.modelUsed;
              if (evt.provider) finalProvider = evt.provider;
            }
          }
        }

        if (!finalText.trim()) {
          throw new Error('No response text was returned by Gemini. Please try again.');
        }
      } else {
        const resp = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId,
            message: finalPrompt,
            history: priorHistory,
            language,
            provider,
            imageBase64: imageToSend?.dataUrl,
            imageMimeType: imageToSend?.mimeType,
          }),
        });
        const data = (await resp.json()) as {
          text?: string;
          modelUsed?: string;
          provider?: ProviderId;
          error?: string;
        };
        if (!resp.ok || !data.text) {
          throw new Error(data.error || 'Could not get a response from the AI service.');
        }
        finalText = data.text;
        finalModel = data.modelUsed || 'gpt-4o-mini';
        finalProvider = data.provider || provider;
        setMessages((prev) => [
          ...prev,
          {
            id: tempAiId,
            userId: user?.uid || 'guest',
            role: 'assistant',
            text: finalText,
            hasImage: false,
            modelUsed: finalModel,
            language,
          },
        ]);
      }

      if (user && profile) {
        let session = activeChat;
        const isFirst = !session;
        if (!session) {
          session = await createChatSession({
            uid: user.uid,
            productId,
            title: finalPrompt.slice(0, 64),
            language,
          });
          onSelectChat(session);
        }
        await saveChatExchange({
          chatId: session.id,
          uid: user.uid,
          currentMessageCount: session.messageCount,
          titleIfFirst: isFirst ? finalPrompt.slice(0, 64) : undefined,
          language,
          userText: finalPrompt,
          userHasImage: Boolean(imageToSend),
          userImageMimeType: imageToSend?.mimeType,
          assistantText: finalText,
          modelUsed: finalModel,
        });
        const usage = await recordAIUsage({
          user,
          profile,
          productId,
          provider: finalProvider,
          language,
          hasImage: Boolean(imageToSend),
        });
        onProfileUsageUpdated(usage);
        onChatsChanged();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error occurred.');
      setMessages((prev) => prev.filter((m) => m.id !== tempUserId && m.id !== tempAiId));
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDeleteChat = async (chat: ChatSession) => {
    try {
      await deleteChatSession(chat.id);
      if (activeChat?.id === chat.id) {
        onSelectChat(null);
        setMessages([]);
      }
      onChatsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete chat.');
    }
  };

  const modelPillLabel = productId === 'nex2' ? 'NEX2 2.4' : product.shortName;

  const remainingLabel = !profile
    ? 'Sign in to sync chats'
    : isProPlan(profile.planTier)
    ? 'Pro · Unlimited*'
    : `${Math.max((profile.creditsLimitDaily || FREE_DAILY_CREDITS) - profile.creditsUsedToday, 0)} credits left today`;

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-[calc(100vh-124px)] md:h-[calc(100vh-68px)] flex gap-5 py-2 sm:py-4">
      {/* Desktop Left Rail: 7 Products + History */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#110904]/90 border border-[#F97316]/18 rounded-3xl overflow-hidden">
        <div className="p-3 border-b border-white/8">
          <button
            type="button"
            onClick={() => {
              onSelectChat(null);
              setMessages([]);
              setError(null);
            }}
            className="nex-orange-btn w-full h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            New {product.shortName} Chat
          </button>
        </div>

        <div className="p-2 border-b border-white/8 space-y-0.5">
          {AI_PRODUCTS.map((p) => {
            const active = p.id === productId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSwitchProduct(p.id)}
                className={`w-full px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-left text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#F97316]/18 text-[#FFEDD5]'
                    : 'text-[#BBA895] hover:text-[#FAF4EC] hover:bg-white/[0.04]'
                }`}
              >
                <span style={{ color: active ? '#FB923C' : '#9C8773' }}>
                  <ProductIcon productId={p.id} className="w-4 h-4" />
                </span>
                <span className="truncate">{p.name}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <div className="text-[11px] font-medium text-[#9C8773] px-1 mb-2">
            History ({productChats.length})
          </div>
          {!user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full text-left p-2.5 rounded-xl bg-white/[0.03] text-xs text-[#D5C0AA] hover:text-[#FAF4EC]"
            >
              Sign in to sync chat history across devices.
            </button>
          ) : productChats.length === 0 ? (
            <p className="text-xs text-[#7E6B59] px-1">No conversations yet.</p>
          ) : (
            productChats.map((chat) => (
              <div
                key={chat.id}
                className={`group flex items-center gap-1 rounded-xl px-2 py-1.5 transition-colors ${
                  activeChat?.id === chat.id
                    ? 'bg-[#F97316]/16 text-[#FAF4EC]'
                    : 'text-[#BBA895] hover:bg-white/[0.04]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectChat(chat)}
                  className="flex-1 min-w-0 text-left text-xs truncate py-1"
                >
                  {chat.title}
                </button>
                <button
                  type="button"
                  aria-label="Delete chat"
                  onClick={() => handleDeleteChat(chat)}
                  className="opacity-0 group-hover:opacity-100 p-1 text-[#9C8773] hover:text-red-400 transition-opacity"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main AI Assistant Stage */}
      <section className="flex-1 min-w-0 flex flex-col relative">
        {/* Sub-Header matching screenshot ("AI Assistant" + ⋮ menu) */}
        <div className="px-1 sm:px-2 py-2 flex items-center justify-between gap-3 shrink-0 relative z-20">
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-medium tracking-tight text-[#FAF4EC] truncate">
              {productId === 'nex2' ? 'AI Assistant' : product.name}
            </h1>
            {productId !== 'nex2' && (
              <p className="text-xs text-[#BBA895] truncate">{product.subtitle}</p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleLiveTrigger}
              aria-label="Open Live voice mode"
              className="h-9 px-3.5 rounded-full bg-[#2B1508] border border-[#FB923C]/55 text-[#FFEDD5] text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_0_16px_rgba(249,115,22,0.28)] hover:bg-[#3A1C0B] hover:border-[#FDBA74] transition-all active:scale-95 whitespace-nowrap"
            >
              <span className="w-2 h-2 rounded-full bg-[#FB923C] animate-pulse" />
              <Radio className="w-3.5 h-3.5 text-[#FB923C]" />
              <span>Live</span>
            </button>

            <label className="hidden sm:inline-flex items-center gap-1.5 bg-[#1B0F08]/80 border border-[#F97316]/25 rounded-xl px-2.5 h-9 text-xs text-[#DECDBB]">
              <Globe className="w-3.5 h-3.5 text-[#FB923C]" />
              <select
                value={language}
                onChange={(e) => onChangeLanguage(e.target.value)}
                aria-label="Response language"
                className="bg-transparent focus:outline-none text-[#FAF4EC] text-xs"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-[#110904]">
                    {l.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="relative">
              <button
                type="button"
                aria-label="Assistant options"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#FB923C] hover:bg-[#F97316]/12 transition-colors"
              >
                <MoreVertical className="w-5 h-5" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-1 w-56 rounded-2xl bg-[#160B05] border border-[#F97316]/30 shadow-2xl p-2 space-y-1 z-40">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectChat(null);
                      setMessages([]);
                      setMenuOpen(false);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl text-left text-xs text-[#FAF4EC] hover:bg-white/[0.06] flex items-center gap-2.5"
                  >
                    <Plus className="w-4 h-4 text-[#FB923C]" />
                    New conversation
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHistoryDrawerOpen(true);
                      setMenuOpen(false);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl text-left text-xs text-[#FAF4EC] hover:bg-white/[0.06] flex items-center gap-2.5"
                  >
                    <History className="w-4 h-4 text-[#FB923C]" />
                    Chat history & products
                  </button>
                  <div className="px-3 py-2 border-t border-white/8 mt-1">
                    <p className="text-[11px] text-[#9C8773] mb-1.5">AI Provider</p>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setProvider('gemini');
                          setMenuOpen(false);
                        }}
                        className={`h-8 rounded-lg text-[11px] font-medium ${
                          provider === 'gemini'
                            ? 'bg-[#F97316]/25 text-[#FDBA74]'
                            : 'bg-white/[0.04] text-[#BBA895]'
                        }`}
                      >
                        Gemini
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProvider('openai');
                          setMenuOpen(false);
                        }}
                        className={`h-8 rounded-lg text-[11px] font-medium ${
                          provider === 'openai'
                            ? 'bg-[#F97316]/25 text-[#FDBA74]'
                            : 'bg-white/[0.04] text-[#BBA895]'
                        }`}
                        title={providersStatus.openai ? 'OpenAI ready' : 'Add OPENAI_API_KEY'}
                      >
                        OpenAI
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Nex Art Mode Bar */}
        {productId === 'art' && (
          <div className="mx-1 mb-2 px-3 py-2 rounded-2xl border border-[#F97316]/20 bg-[#140A04]/90 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[#0D0603]">
              <button
                type="button"
                onClick={() => setArtMode('prompt')}
                className={`px-3 h-8 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                  artMode === 'prompt' ? 'bg-[#F97316]/25 text-[#FDBA74]' : 'text-[#BBA895]'
                }`}
              >
                <Wand2 className="w-3 h-3" />
                Prompt Studio
              </button>
              <button
                type="button"
                onClick={() => setArtMode('generate')}
                className={`px-3 h-8 rounded-lg text-xs font-medium transition-colors ${
                  artMode === 'generate' ? 'bg-[#F97316]/25 text-[#FDBA74]' : 'text-[#BBA895]'
                }`}
              >
                Generate Image
              </button>
            </div>

            {artMode === 'generate' && (
              <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
                <select
                  value={artStyle}
                  onChange={(e) => setArtStyle(e.target.value)}
                  aria-label="Artwork style"
                  className="h-8 rounded-lg bg-[#0D0603] border border-[#F97316]/25 px-2.5 text-xs text-[#FAF4EC] focus:outline-none"
                >
                  {ART_STYLES.map((s) => (
                    <option key={s} value={s} className="bg-[#110904]">
                      {s}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1">
                  {ART_RATIOS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setArtRatio(r)}
                      className={`px-2 h-8 rounded-lg text-[11px] font-mono transition-colors ${
                        artRatio === r
                          ? 'bg-[#F97316]/25 text-[#FDBA74] border border-[#FB923C]/50'
                          : 'bg-[#0D0603] text-[#BBA895] border border-white/8'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Center Canvas / Messages */}
        <div
          className="flex-1 overflow-y-auto px-2 sm:px-4 py-3 space-y-5"
          onClick={() => {
            if (menuOpen) setMenuOpen(false);
            if (modelPickerOpen) setModelPickerOpen(false);
          }}
        >
          {error && (
            <div
              role="alert"
              className="max-w-2xl mx-auto rounded-2xl bg-[#2A1205] border border-[#F97316]/40 p-3.5 text-xs text-[#FED7AA] flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#FB923C]" />
                <span className="leading-relaxed">{error}</span>
              </div>
              <button type="button" onClick={() => setError(null)} aria-label="Dismiss error">
                <X className="w-4 h-4 text-[#FDBA74]" />
              </button>
            </div>
          )}

          {loadingHistory ? (
            <div className="h-full flex items-center justify-center text-[#BBA895] gap-2 text-sm">
              <Loader2 className="w-4 h-4 animate-spin text-[#FB923C]" />
              Loading conversation...
            </div>
          ) : productId === 'art' && artMode === 'generate' ? (
            <div className="space-y-6 max-w-4xl mx-auto py-4">
              {generatedArt.length === 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                  <div className="rounded-3xl overflow-hidden border border-[#F97316]/25 bg-[#0D0603] aspect-[4/3]">
                    <img
                      src="/src/assets/images/nex_art_pavilion_1798456757579.jpg"
                      alt="Architectural golden light gallery showcase"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="space-y-4">
                    <h2 className="font-display text-2xl font-semibold text-[#FAF4EC]">
                      Nex Art Studio
                    </h2>
                    <p className="text-sm text-[#BBA895] leading-relaxed">
                      Generate or remix images using Gemini once a billing-enabled API key is attached in Settings → Secrets. Switch to Prompt Studio anytime to craft prompts with Gemini.
                    </p>
                    <div className="space-y-2">
                      {product.starterPrompts.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setInput(p)}
                          className="w-full text-left px-3.5 py-2.5 rounded-2xl bg-[#160B05] border border-[#F97316]/20 hover:border-[#FB923C]/50 text-xs text-[#DECDBB] transition-colors"
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {generatedArt.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-3xl overflow-hidden bg-[#160B05] border border-[#F97316]/25 flex flex-col"
                    >
                      <img src={item.url} alt={item.prompt} className="w-full h-auto object-cover" />
                      <div className="p-3.5 flex items-center justify-between gap-3">
                        <p className="text-xs text-[#DECDBB] line-clamp-2">{item.prompt}</p>
                        <a
                          href={item.url}
                          download={`nexmind-art-${idx + 1}.png`}
                          className="shrink-0 w-9 h-9 rounded-xl bg-[#F97316]/20 text-[#FDBA74] flex items-center justify-center hover:bg-[#F97316]/30"
                          aria-label="Download generated image"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {loading && (
                <div className="rounded-3xl bg-[#160B05] border border-[#F97316]/25 p-8 flex flex-col items-center justify-center gap-3 text-sm text-[#DECDBB]">
                  <Loader2 className="w-6 h-6 animate-spin text-[#FB923C]" />
                  <span>Rendering artwork with Nex Art...</span>
                </div>
              )}
            </div>
          ) : messages.length === 0 ? (
            /* Signature Orb Empty State matching user's screenshot */
            <div className="h-full min-h-[310px] flex flex-col items-center justify-center text-center px-3 py-4">
              <NexOrb size={208} active={listening || loading || liveOpen} />
              <h2 className="font-display text-[1.85rem] sm:text-4xl font-semibold tracking-tight text-[#FAF4EC] mt-4 [text-wrap:balance]">
                {listening
                  ? 'Listening...'
                  : productId === 'nex2'
                  ? 'Hi, how can I assist you?'
                  : `Ask ${product.name} anything`}
              </h2>
              {productId !== 'nex2' && (
                <p className="text-sm text-[#BBA895] max-w-md mt-2 leading-relaxed">
                  {product.description}
                </p>
              )}
              <button
                type="button"
                onClick={handleLiveTrigger}
                className="nex-orange-btn mt-5 h-11 px-6 rounded-full font-semibold text-sm inline-flex items-center gap-2 shadow-[0_0_24px_rgba(249,115,22,0.42)] hover:brightness-110 transition-transform active:scale-95"
              >
                <Radio className="w-4 h-4" />
                <span>Go Live</span>
              </button>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'user' ? (
                    <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#2A1407] border border-[#F97316]/35 px-4 py-3 text-sm text-[#FFF7ED] space-y-2">
                      {msg.imagePreviewUrl && (
                        <img
                          src={msg.imagePreviewUrl}
                          alt="Attached input"
                          className="max-h-48 rounded-lg border border-white/10"
                        />
                      )}
                      {msg.hasImage && !msg.imagePreviewUrl && (
                        <p className="text-[11px] text-[#FDBA74]">Image attached</p>
                      )}
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                    </div>
                  ) : (
                    <div className="max-w-[92%] space-y-2">
                      <div className="flex items-center gap-2 text-xs text-[#FB923C]">
                        <ProductIcon productId={productId} className="w-3.5 h-3.5" />
                        <span className="font-medium">{product.name}</span>
                        {msg.modelUsed && (
                          <span className="text-[#9C8773] font-mono text-[10px]">
                            · {msg.modelUsed}
                          </span>
                        )}
                      </div>
                      <div className="markdown-prose text-sm text-[#F3E6D8] bg-[#140A04] border border-[#F97316]/18 rounded-2xl rounded-tl-md px-4 py-3.5 overflow-x-auto">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.text}</ReactMarkdown>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.text)}
                        className="inline-flex items-center gap-1.5 text-[11px] text-[#9C8773] hover:text-[#FB923C] px-1"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-3.5 h-3.5" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> Copy
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div className="flex items-center gap-2.5 text-sm text-[#BBA895]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#FB923C]" />
                  <span>{product.name} is thinking...</span>
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}
        </div>

        {/* Signature Rounded Floating Composer Card matching screenshot */}
        <footer className="pt-2 pb-1 shrink-0 relative z-20">
          <div className="max-w-3xl mx-auto space-y-2">
            {attachedImage && (
              <div className="inline-flex items-center gap-2.5 rounded-2xl bg-[#1A0E06] border border-[#F97316]/35 p-1.5 pr-3">
                <img
                  src={attachedImage.dataUrl}
                  alt="Preview attachment"
                  className="w-10 h-10 rounded-xl object-cover"
                />
                <span className="text-xs text-[#DECDBB]">Image ready</span>
                <button
                  type="button"
                  onClick={() => setAttachedImage(null)}
                  aria-label="Remove image"
                  className="text-[#9C8773] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendMessage();
              }}
              className="nex-composer-shell rounded-[28px] px-4 pt-3.5 pb-3 space-y-3"
            >
              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                placeholder="Search or ask anything"
                className="w-full max-h-28 resize-none bg-transparent text-base sm:text-[17px] text-[#FAF4EC] placeholder:text-[#A8927E] focus:outline-none leading-snug"
              />

              <div className="flex items-center justify-between gap-2">
                {/* Model / Product Selector Pill */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setModelPickerOpen((prev) => !prev)}
                    className="h-10 px-3.5 rounded-full bg-[#2B180C] border border-[#F97316]/25 text-xs sm:text-sm font-semibold text-[#FAF4EC] inline-flex items-center gap-1.5 hover:bg-[#382010] transition-colors whitespace-nowrap"
                  >
                    <span>{modelPillLabel}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#FDBA74]" />
                  </button>

                  {modelPickerOpen && (
                    <div className="absolute left-0 bottom-12 w-60 rounded-2xl bg-[#160B05] border border-[#F97316]/35 shadow-2xl p-2 space-y-0.5 z-50">
                      {AI_PRODUCTS.map((p) => {
                        const isActive = p.id === productId;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              onSwitchProduct(p.id);
                              setModelPickerOpen(false);
                            }}
                            className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center gap-2.5 text-xs transition-colors ${
                              isActive
                                ? 'bg-[#F97316]/22 text-[#FFEDD5]'
                                : 'text-[#DECDBB] hover:bg-white/[0.06]'
                            }`}
                          >
                            <span className="text-[#FB923C]">
                              <ProductIcon productId={p.id} className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold truncate">{p.name}</p>
                              <p className="text-[10px] text-[#9C8773] truncate">{p.subtitle}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Action Icons + Glowing Orange Send Button */}
                <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => attachInputRef.current?.click()}
                    aria-label="Attach file"
                    className="min-w-[36px] min-h-[36px] sm:min-w-[38px] sm:min-h-[38px] rounded-full flex items-center justify-center text-[#F97316] hover:bg-[#F97316]/12 transition-colors"
                  >
                    <Paperclip className="w-[18px] h-[18px]" />
                  </button>
                  <input
                    ref={attachInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handleFileSelected}
                  />

                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    aria-label="Camera assistance"
                    className="min-w-[36px] min-h-[36px] sm:min-w-[38px] sm:min-h-[38px] rounded-full flex items-center justify-center text-[#F97316] hover:bg-[#F97316]/12 transition-colors"
                  >
                    <Camera className="w-[18px] h-[18px]" />
                  </button>
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    capture="environment"
                    className="hidden"
                    onChange={handleFileSelected}
                  />

                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    aria-label="Upload image"
                    className="min-w-[36px] min-h-[36px] sm:min-w-[38px] sm:min-h-[38px] rounded-full flex items-center justify-center text-[#F97316] hover:bg-[#F97316]/12 transition-colors"
                  >
                    <ImageIcon className="w-[18px] h-[18px]" />
                  </button>
                  <input
                    ref={galleryInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handleFileSelected}
                  />

                  <button
                    type="button"
                    onClick={handleLiveTrigger}
                    aria-label="Open Live voice mode"
                    className={`min-h-[38px] px-2 rounded-xl flex flex-col items-center justify-center leading-none transition-colors ${
                      liveOpen
                        ? 'text-[#FFEDD5] bg-[#F97316]/35'
                        : 'text-[#FB923C] hover:bg-[#F97316]/15'
                    }`}
                  >
                    <Radio className="w-4 h-4" />
                    <span className="text-[9px] font-bold tracking-wider mt-0.5">LIVE</span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleVoice}
                    aria-label={listening ? 'Stop voice input' : 'Voice input'}
                    className={`min-w-[34px] min-h-[36px] rounded-full flex items-center justify-center transition-colors ${
                      listening
                        ? 'text-[#FFEDD5] bg-[#F97316]/30'
                        : 'text-[#F97316] hover:bg-[#F97316]/12'
                    }`}
                  >
                    {listening ? <MicOff className="w-[18px] h-[18px]" /> : <Mic className="w-[18px] h-[18px]" />}
                  </button>

                  <button
                    type="submit"
                    disabled={loading || (!input.trim() && !attachedImage)}
                    aria-label="Send message"
                    className="nex-orange-btn w-11 h-11 rounded-full flex items-center justify-center shrink-0 ml-1 shadow-[0_0_20px_rgba(249,115,22,0.45)] disabled:opacity-65 transition-transform active:scale-95"
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 animate-spin text-[#1A0902]" />
                    ) : (
                      <SendHorizontal className="w-5 h-5 text-[#1A0902]" />
                    )}
                  </button>
                </div>
              </div>
            </form>

            <div className="flex items-center justify-between gap-2 px-2 text-[11px] text-[#9C8773]">
              <span>{remainingLabel}</span>
              {profile && !isProPlan(profile.planTier) && (
                <button
                  type="button"
                  onClick={onOpenPlans}
                  className="text-[#FB923C] hover:text-[#FDBA74] font-medium"
                >
                  Upgrade to Pro
                </button>
              )}
            </div>
          </div>
        </footer>
      </section>

      {/* Mobile History & 7-Product Drawer */}
      {historyDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end lg:items-center lg:justify-center"
          onClick={() => setHistoryDrawerOpen(false)}
        >
          <div
            className="w-full lg:max-w-lg max-h-[75vh] bg-[#120A05] border border-[#F97316]/30 rounded-t-3xl lg:rounded-3xl p-5 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-[#F97316]/40 rounded-full mx-auto lg:hidden" />
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-[#FAF4EC]">
                {product.name} Chats
              </h3>
              <button
                type="button"
                onClick={() => {
                  onSelectChat(null);
                  setMessages([]);
                  setHistoryDrawerOpen(false);
                }}
                className="nex-orange-btn px-3.5 py-1.5 rounded-xl text-xs font-semibold"
              >
                New Chat
              </button>
            </div>

            <div className="flex gap-2 overflow-x-auto scrollbar-none pb-1">
              {AI_PRODUCTS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSwitchProduct(p.id);
                    setHistoryDrawerOpen(false);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs whitespace-nowrap shrink-0 flex items-center gap-1.5 border ${
                    p.id === productId
                      ? 'bg-[#F97316]/22 border-[#FB923C]/50 text-[#FDBA74]'
                      : 'bg-[#1B0F08] border-white/8 text-[#BBA895]'
                  }`}
                >
                  <ProductIcon productId={p.id} className="w-3.5 h-3.5" />
                  {p.shortName}
                </button>
              ))}
            </div>

            <div className="overflow-y-auto space-y-1 flex-1">
              {productChats.length === 0 ? (
                <p className="text-xs text-[#9C8773] py-4 text-center">No saved chats yet.</p>
              ) : (
                productChats.map((chat) => (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => {
                      onSelectChat(chat);
                      setHistoryDrawerOpen(false);
                    }}
                    className="w-full text-left px-3 py-3 rounded-xl bg-white/[0.04] hover:bg-[#F97316]/12 text-sm text-[#FAF4EC] truncate"
                  >
                    {chat.title}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <LiveModeModal
        open={liveOpen}
        productId={productId}
        productName={product.name}
        language={language}
        canMobileScreenShare={canMobileScreenShare}
        onClose={() => setLiveOpen(false)}
        onAskLive={handleAskLive}
      />
    </div>
  );
};
