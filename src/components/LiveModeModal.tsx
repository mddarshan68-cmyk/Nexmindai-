import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Mic,
  MicOff,
  MonitorSmartphone,
  PhoneOff,
  SendHorizontal,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { NexOrb } from './NexOrb';
import type { ProductId } from '../types';
import { ProductIcon } from './ProductIcon';

interface LiveSpeechAlternative {
  transcript: string;
}

interface LiveSpeechResult {
  isFinal: boolean;
  0: LiveSpeechAlternative;
}

interface LiveSpeechEvent {
  results: ArrayLike<LiveSpeechResult>;
  resultIndex: number;
}

interface LiveSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: LiveSpeechEvent) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

function getLiveSpeechConstructor(): (new () => LiveSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => LiveSpeechRecognition;
    webkitSpeechRecognition?: new () => LiveSpeechRecognition;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

type LiveState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface LiveModeModalProps {
  open: boolean;
  productId: ProductId;
  productName: string;
  language: string;
  canMobileScreenShare: boolean;
  onClose: () => void;
  onAskLive: (params: {
    prompt: string;
    image?: { dataUrl: string; mimeType: string };
    onDelta: (partial: string) => void;
    signal: AbortSignal;
  }) => Promise<string>;
}

export const LiveModeModal: React.FC<LiveModeModalProps> = ({
  open,
  productId,
  productName,
  language,
  canMobileScreenShare,
  onClose,
  onAskLive,
}) => {
  const [liveState, setLiveState] = useState<LiveState>('idle');
  const [transcript, setTranscript] = useState('');
  const [lastUserText, setLastUserText] = useState('');
  const [responseText, setResponseText] = useState('');
  const [typedPrompt, setTypedPrompt] = useState('');
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [capturedImage, setCapturedImage] = useState<{ dataUrl: string; mimeType: string } | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<LiveSpeechRecognition | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const activeSessionRef = useRef(false);
  const finalBufferRef = useRef('');

  const stopSpeechOutput = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const stopRecognition = useCallback(() => {
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        // Already stopped
      }
    }
  }, []);

  const stopEverything = useCallback(() => {
    activeSessionRef.current = false;
    stopRecognition();
    stopSpeechOutput();
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, [stopRecognition, stopSpeechOutput]);

  const speakText = useCallback(
    (text: string) => {
      if (!voiceReplyEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        if (mountedRef.current) setLiveState('idle');
        return;
      }
      const clean = text
        .replace(/```[\s\S]*?```/g, ' Code block provided in chat. ')
        .replace(/[#*_`>~]/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
      if (!clean) {
        if (mountedRef.current) setLiveState('idle');
        return;
      }
      stopSpeechOutput();
      const utterance = new SpeechSynthesisUtterance(clean.slice(0, 1200));
      utterance.lang = language === 'en' ? 'en-IN' : language;
      utterance.rate = 1.02;
      utterance.onstart = () => {
        if (mountedRef.current) setLiveState('speaking');
      };
      utterance.onend = () => {
        if (mountedRef.current) setLiveState('idle');
      };
      utterance.onerror = () => {
        if (mountedRef.current) setLiveState('idle');
      };
      window.speechSynthesis.speak(utterance);
    },
    [language, stopSpeechOutput, voiceReplyEnabled]
  );

  const submitLivePrompt = useCallback(
    async (rawPrompt: string) => {
      const prompt = rawPrompt.trim();
      if (!prompt && !capturedImage) return;
      stopRecognition();
      stopSpeechOutput();
      setError(null);
      setLastUserText(prompt || 'Describe what is on my screen.');
      setTranscript('');
      setResponseText('');
      setLiveState('thinking');

      const imageToSend = capturedImage || undefined;
      setCapturedImage(null);

      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const reply = await onAskLive({
          prompt: prompt || 'Analyze this captured screen image clearly and concisely.',
          image: imageToSend,
          signal: controller.signal,
          onDelta: (partial) => {
            if (mountedRef.current && !controller.signal.aborted) {
              setResponseText(partial);
            }
          },
        });
        if (!mountedRef.current || controller.signal.aborted) return;
        setResponseText(reply);
        if (voiceReplyEnabled) {
          speakText(reply);
        } else {
          setLiveState('idle');
        }
      } catch (err) {
        if (controller.signal.aborted || !mountedRef.current) return;
        setError(err instanceof Error ? err.message : 'Unable to reach AI service right now.');
        setLiveState('idle');
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [capturedImage, onAskLive, speakText, stopRecognition, stopSpeechOutput, voiceReplyEnabled]
  );

  const startListening = useCallback(() => {
    setError(null);
    stopSpeechOutput();
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }

    const Ctor = getLiveSpeechConstructor();
    if (!Ctor) {
      setSpeechSupported(false);
      setLiveState('idle');
      setError('Voice recognition is not supported in this browser. You can type below in Live mode.');
      return;
    }

    stopRecognition();
    finalBufferRef.current = '';
    setTranscript('');

    const rec = new Ctor();
    rec.lang = language === 'en' ? 'en-IN' : language;
    rec.continuous = false;
    rec.interimResults = true;

    rec.onresult = (event) => {
      let interim = '';
      let finalText = finalBufferRef.current;
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const piece = result[0]?.transcript || '';
        if (result.isFinal) {
          finalText = `${finalText} ${piece}`.trim();
        } else {
          interim = `${interim} ${piece}`.trim();
        }
      }
      finalBufferRef.current = finalText;
      if (mountedRef.current) {
        setTranscript(`${finalText} ${interim}`.trim());
      }
    };

    rec.onerror = (evt) => {
      if (!mountedRef.current) return;
      if (evt.error === 'no-speech') {
        setLiveState('idle');
        return;
      }
      if (evt.error === 'aborted') {
        return;
      }
      setError(
        evt.error === 'not-allowed'
          ? 'Microphone permission denied. Please allow microphone access to use Live voice.'
          : 'Voice capture interrupted. Tap the microphone to try again.'
      );
      setLiveState('idle');
    };

    rec.onend = () => {
      recognitionRef.current = null;
      if (!mountedRef.current || !activeSessionRef.current) return;
      const spoken = finalBufferRef.current.trim();
      finalBufferRef.current = '';
      if (spoken) {
        void submitLivePrompt(spoken);
      } else {
        setLiveState((prev) => (prev === 'listening' ? 'idle' : prev));
      }
    };

    recognitionRef.current = rec;
    setSpeechSupported(true);
    setLiveState('listening');
    try {
      rec.start();
    } catch {
      setLiveState('idle');
      setError('Could not start microphone. Please try again.');
    }
  }, [language, stopRecognition, stopSpeechOutput, submitLivePrompt]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopEverything();
    };
  }, [stopEverything]);

  useEffect(() => {
    if (open) {
      activeSessionRef.current = true;
      setError(null);
      setTranscript('');
      setLastUserText('');
      setResponseText('');
      setTypedPrompt('');
      setCapturedImage(null);
      setSpeechSupported(Boolean(getLiveSpeechConstructor()));
      if (getLiveSpeechConstructor()) {
        startListening();
      } else {
        setLiveState('idle');
      }
    } else {
      stopEverything();
      setLiveState('idle');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleToggleMic = () => {
    if (liveState === 'listening') {
      const pending = transcript.trim();
      stopRecognition();
      if (pending) {
        void submitLivePrompt(pending);
      } else {
        setLiveState('idle');
      }
      return;
    }
    if (liveState === 'speaking') {
      stopSpeechOutput();
    }
    startListening();
  };

  const handleMobileScreenFrame = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(video.videoWidth || 1280, 1280);
      canvas.height = Math.round(
        canvas.width * ((video.videoHeight || 720) / (video.videoWidth || 1280))
      );
      canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
      stream.getTracks().forEach((t) => t.stop());
      setCapturedImage({ dataUrl: canvas.toDataURL('image/jpeg', 0.82), mimeType: 'image/jpeg' });
    } catch {
      setError('Live screen capture was cancelled or is unavailable on this device.');
    }
  };

  const handleClose = () => {
    stopEverything();
    onClose();
  };

  if (!open) return null;

  const statusLabel =
    liveState === 'listening'
      ? 'Listening...'
      : liveState === 'thinking'
      ? `${productName} is thinking...`
      : liveState === 'speaking'
      ? 'Speaking...'
      : 'Tap mic to speak';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="NEXMIND Live Mode"
      className="fixed inset-0 z-50 nex-theme-bg text-[#FAF4EC] flex flex-col justify-between p-4 sm:p-6 overflow-hidden"
    >
      {/* Top Bar */}
      <div className="w-full max-w-2xl mx-auto flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F97316]/18 border border-[#FB923C]/40 text-[11px] font-semibold text-[#FDBA74] tracking-wide">
            <span
              className={`w-2 h-2 rounded-full bg-[#FB923C] ${
                liveState !== 'idle' ? 'animate-pulse' : ''
              }`}
            />
            LIVE
          </span>
          <div className="flex items-center gap-1.5 text-sm font-medium text-[#DECDBB] truncate">
            <ProductIcon productId={productId} className="w-4 h-4 text-[#FB923C] shrink-0" />
            <span className="truncate">{productName}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClose}
          aria-label="Close Live Mode"
          className="min-w-[44px] min-h-[44px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-[#FAF4EC] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Center Orb & Live Transcript Stage */}
      <div className="w-full max-w-2xl mx-auto flex-1 min-h-0 flex flex-col items-center justify-center text-center gap-4 py-4 overflow-y-auto">
        <div className="relative flex items-center justify-center">
          <NexOrb size={216} active={liveState !== 'idle'} />
        </div>

        <div className="space-y-1">
          <p className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#FAF4EC]">
            {statusLabel}
          </p>
          {!speechSupported && (
            <p className="text-xs text-[#BBA895]">
              Browser speech recognition unavailable — type below to converse live.
            </p>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="w-full max-w-md rounded-2xl bg-[#2A1205] border border-[#F97316]/40 p-3 text-xs text-[#FED7AA] flex items-start gap-2 text-left"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#FB923C]" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        {capturedImage && (
          <div className="inline-flex items-center gap-2.5 rounded-2xl bg-[#1A0E06] border border-[#F97316]/35 p-1.5 pr-3">
            <img
              src={capturedImage.dataUrl}
              alt="Captured screen"
              className="w-12 h-12 rounded-xl object-cover"
            />
            <span className="text-xs text-[#DECDBB]">Screen attached</span>
            <button
              type="button"
              onClick={() => setCapturedImage(null)}
              aria-label="Remove screen capture"
              className="text-[#9C8773] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {(transcript || lastUserText) && (
          <p className="text-sm sm:text-base text-[#FDBA74] max-w-xl leading-relaxed px-2">
            “{transcript || lastUserText}”
          </p>
        )}

        {liveState === 'thinking' && !responseText && (
          <div className="inline-flex items-center gap-2 text-xs text-[#BBA895]">
            <Loader2 className="w-4 h-4 animate-spin text-[#FB923C]" />
            Streaming response from {productName}...
          </div>
        )}

        {responseText && (
          <div className="w-full max-w-xl max-h-44 overflow-y-auto rounded-2xl bg-[#140A04]/90 border border-[#F97316]/25 px-4 py-3 text-sm text-[#F3E6D8] leading-relaxed text-left whitespace-pre-wrap">
            {responseText}
          </div>
        )}
      </div>

      {/* Bottom Live Controls & Optional Text Input */}
      <div className="w-full max-w-xl mx-auto space-y-4 shrink-0 pb-safe">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!typedPrompt.trim() && !capturedImage) return;
            const next = typedPrompt;
            setTypedPrompt('');
            void submitLivePrompt(next);
          }}
          className="nex-composer-shell rounded-full pl-4 pr-1.5 py-1.5 flex items-center gap-2"
        >
          <input
            type="text"
            value={typedPrompt}
            onChange={(e) => setTypedPrompt(e.target.value)}
            placeholder="Or type a message in Live mode..."
            className="flex-1 bg-transparent text-sm text-[#FAF4EC] placeholder:text-[#9C8773] focus:outline-none min-w-0"
          />
          <button
            type="submit"
            disabled={liveState === 'thinking' || (!typedPrompt.trim() && !capturedImage)}
            aria-label="Send Live message"
            className="nex-orange-btn w-9 h-9 rounded-full flex items-center justify-center shrink-0 disabled:opacity-50"
          >
            <SendHorizontal className="w-4 h-4 text-[#1A0902]" />
          </button>
        </form>

        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => {
              const next = !voiceReplyEnabled;
              setVoiceReplyEnabled(next);
              if (!next) stopSpeechOutput();
            }}
            aria-label={voiceReplyEnabled ? 'Mute voice replies' : 'Unmute voice replies'}
            className="w-12 h-12 rounded-full bg-[#1B0F08] border border-[#F97316]/25 flex items-center justify-center text-[#DECDBB] hover:border-[#FB923C]/50 transition-colors"
          >
            {voiceReplyEnabled ? (
              <Volume2 className="w-5 h-5 text-[#FB923C]" />
            ) : (
              <VolumeX className="w-5 h-5 text-[#9C8773]" />
            )}
          </button>

          {canMobileScreenShare && (
            <button
              type="button"
              onClick={() => void handleMobileScreenFrame()}
              aria-label="Capture mobile screen"
              className="w-12 h-12 rounded-full bg-[#1B0F08] border border-[#F97316]/25 flex items-center justify-center text-[#FB923C] hover:border-[#FB923C]/60 transition-colors"
            >
              <MonitorSmartphone className="w-5 h-5" />
            </button>
          )}

          {liveState === 'speaking' ? (
            <button
              type="button"
              onClick={() => {
                stopSpeechOutput();
                setLiveState('idle');
              }}
              aria-label="Stop speaking"
              className="w-16 h-16 rounded-full bg-[#2A1407] border-2 border-[#FB923C] flex items-center justify-center text-[#FFEDD5] shadow-[0_0_28px_rgba(249,115,22,0.45)] transition-transform active:scale-95"
            >
              <Square className="w-6 h-6 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleToggleMic}
              disabled={liveState === 'thinking'}
              aria-label={liveState === 'listening' ? 'Stop listening and send' : 'Start speaking'}
              className={`w-16 h-16 rounded-full flex items-center justify-center transition-all active:scale-95 disabled:opacity-60 ${
                liveState === 'listening'
                  ? 'nex-orange-btn shadow-[0_0_32px_rgba(249,115,22,0.65)] scale-105'
                  : 'bg-[#2B180C] border-2 border-[#FB923C]/70 text-[#FFEDD5] hover:bg-[#3A200F]'
              }`}
            >
              {liveState === 'listening' ? (
                <Mic className="w-7 h-7 text-[#1A0902]" />
              ) : (
                <MicOff className="w-6 h-6 text-[#FDBA74]" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleClose}
            aria-label="End Live session"
            className="w-12 h-12 rounded-full bg-[#3A120A] border border-red-500/40 flex items-center justify-center text-red-200 hover:bg-[#4E180D] transition-colors"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
