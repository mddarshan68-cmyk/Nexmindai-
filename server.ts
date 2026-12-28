import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

type ProductId = 'nex2' | 'coders' | 'think' | 'art' | 'maths' | 'notes' | 'creators';

const PRODUCT_CONFIG: Record<
  ProductId,
  { name: string; thinkingLevel: 'minimal' | 'low' | 'medium' | 'high'; systemInstruction: string }
> = {
  nex2: {
    name: 'NEX2',
    thinkingLevel: 'minimal',
    systemInstruction:
      'You are NEX2, the flagship personal AI assistant inside NEXMIND AI ("Think Smarter. Explore Further."). Give crisp, accurate, helpful, well-structured answers tailored to everyday productivity, knowledge, planning, and multimodal image questions. Use clean Markdown formatting when helpful.',
  },
  coders: {
    name: 'Nex Coders',
    thinkingLevel: 'medium',
    systemInstruction:
      'You are Nex Coders, an expert software engineering, architecture, and debugging assistant inside NEXMIND AI. Provide clean, production-ready code with clear fenced code blocks, explain root causes when debugging, highlight edge cases, and keep explanations concise and technical.',
  },
  think: {
    name: 'Nex Think',
    thinkingLevel: 'high',
    systemInstruction:
      'You are Nex Think, an advanced analytical reasoning assistant inside NEXMIND AI. Decompose complex problems into structured assumptions, first-principles steps, trade-offs, and a clear final conclusion. Challenge weak assumptions thoughtfully and show rigorous logic.',
  },
  art: {
    name: 'Nex Art',
    thinkingLevel: 'low',
    systemInstruction:
      'You are Nex Art, a visual art director and prompt engineering assistant inside NEXMIND AI. Help users craft vivid, cinematic, compositionally rich image generation prompts specifying subject, lighting, mood, camera angle, texture, and aspect ratio.',
  },
  maths: {
    name: 'Nex Maths',
    thinkingLevel: 'medium',
    systemInstruction:
      'You are Nex Maths, a patient, rigorous mathematics tutor inside NEXMIND AI. Solve problems step by step, clearly state formulas and theorems used, double-check arithmetic, and end with a highlighted Final Answer and an optional quick practice tip.',
  },
  notes: {
    name: 'Nex Studies Notes',
    thinkingLevel: 'low',
    systemInstruction:
      'You are Nex Studies Notes, an academic study-notes and summarization assistant inside NEXMIND AI. Turn topics, textbook photos, or transcripts into structured notes with Key Concepts, Clear Summary, Important Terms, and Quick Revision Questions for exams.',
  },
  creators: {
    name: 'Nex Creators',
    thinkingLevel: 'low',
    systemInstruction:
      'You are Nex Creators, a high-craft writing, storytelling, scriptwriting, and content strategy assistant inside NEXMIND AI. Deliver engaging, original hooks, scripts, posts, essays, and copy calibrated to the user’s audience and tone without filler or clichés.',
  },
};

const VALID_PRODUCT_IDS = new Set<string>(Object.keys(PRODUCT_CONFIG));
const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const ALLOWED_ASPECT_RATIOS = new Set(['1:1', '4:3', '3:4', '16:9', '9:16']);

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  hi: 'Hindi (हिन्दी)',
  ta: 'Tamil (தமிழ்)',
  te: 'Telugu (తెలుగు)',
  bn: 'Bengali (বাংলা)',
  mr: 'Marathi (मराठी)',
  es: 'Spanish (Español)',
  fr: 'French (Français)',
  de: 'German (Deutsch)',
  ja: 'Japanese (日本語)',
  ar: 'Arabic (العربية)',
};

function sanitizeHistory(
  raw: unknown
): Array<{ role: 'user' | 'assistant'; text: string }> {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(-12)
    .filter(
      (item): item is { role: 'user' | 'assistant'; text: string } =>
        Boolean(item) &&
        typeof item === 'object' &&
        ((item as { role?: unknown }).role === 'user' ||
          (item as { role?: unknown }).role === 'assistant') &&
        typeof (item as { text?: unknown }).text === 'string' &&
        (item as { text: string }).text.trim().length > 0
    )
    .map((item) => ({
      role: item.role,
      text: item.text.slice(0, 6000),
    }));
}

function parseImageAttachment(
  base64Raw: unknown,
  mimeRaw: unknown
): { data?: string; mimeType?: string; error?: string } {
  if (typeof base64Raw !== 'string' || base64Raw.length === 0) {
    return {};
  }
  const mime = typeof mimeRaw === 'string' ? mimeRaw : '';
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
    return { error: 'Only PNG, JPEG, or WebP images are supported.' };
  }
  const stripped = base64Raw.replace(/^data:image\/[a-zA-Z]+;base64,/, '');
  if (stripped.length > 8_500_000) {
    return { error: 'Image is too large. Please upload an image under 6 MB.' };
  }
  return { data: stripped, mimeType: mime };
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (error) {
      const errObj = error as { status?: number; code?: number; message?: string };
      const status = Number(errObj?.status || errObj?.code || 0);
      const isTransient =
        status === 503 ||
        status === 500 ||
        /UNAVAILABLE|timeout|ECONNRESET/i.test(errObj?.message || '');
      if (!isTransient || attempt >= maxRetries) {
        throw error;
      }
      const delayMs = 400 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      attempt += 1;
    }
  }
}

function formatProviderError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; message?: string; code?: number };
  const rawMessage = errObj?.message || 'Unable to reach the AI provider right now.';
  const statusCode = Number(errObj?.status || errObj?.code || 500);

  if (/API_KEY_INVALID|API key not valid/i.test(rawMessage) || statusCode === 401) {
    return {
      status: 400,
      message: 'Gemini API key is missing or invalid. Please check your key in Settings > Secrets.',
    };
  }
  if (/PERMISSION_DENIED/i.test(rawMessage) || statusCode === 403) {
    return {
      status: 403,
      message:
        'Permission denied by the AI provider. Verify that the API key in Settings > Secrets has access enabled.',
    };
  }
  if (/RESOURCE_EXHAUSTED|quota/i.test(rawMessage) || statusCode === 429) {
    return {
      status: 429,
      message:
        'AI quota reached or this model requires a billing-enabled API key in Settings > Secrets.',
    };
  }
  return {
    status: statusCode >= 400 && statusCode < 600 ? statusCode : 500,
    message: rawMessage.slice(0, 320),
  };
}

function buildGeminiInput(params: {
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  message: string;
  imageBase64?: string;
  imageMimeType?: string;
}): Parameters<typeof ai.interactions.create>[0]['input'] {
  const userParts: Array<
    { type: 'text'; text: string } | { type: 'image'; mime_type: string; data: string }
  > = [];
  if (params.imageBase64 && params.imageMimeType) {
    userParts.push({
      type: 'image',
      mime_type: params.imageMimeType,
      data: params.imageBase64,
    });
  }
  userParts.push({ type: 'text', text: params.message });

  if (params.history.length > 0) {
    return [
      ...params.history.map((turn) => ({
        type: turn.role === 'user' ? 'user_input' : 'model_output',
        content: [{ type: 'text', text: turn.text }],
      })),
      { type: 'user_input', content: userParts },
    ] as Parameters<typeof ai.interactions.create>[0]['input'];
  }
  if (params.imageBase64 && params.imageMimeType) {
    return userParts as Parameters<typeof ai.interactions.create>[0]['input'];
  }
  return params.message;
}

async function callOpenAIChat(params: {
  systemInstruction: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  message: string;
  imageBase64?: string;
  imageMimeType?: string;
}): Promise<{ text: string; modelUsed: string }> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'OpenAI API is ready for integration, but OPENAI_API_KEY is not configured on the server yet. Add it in Settings > Secrets or switch back to Gemini.'
    ) as Error & { status?: number };
    err.status = 501;
    throw err;
  }

  const messages: Array<Record<string, unknown>> = [
    { role: 'system', content: params.systemInstruction },
    ...params.history.map((h) => ({ role: h.role, content: h.text })),
  ];

  if (params.imageBase64 && params.imageMimeType) {
    messages.push({
      role: 'user',
      content: [
        { type: 'text', text: params.message },
        {
          type: 'image_url',
          image_url: { url: `data:${params.imageMimeType};base64,${params.imageBase64}` },
        },
      ],
    });
  } else {
    messages.push({ role: 'user', content: params.message });
  }

  const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages,
    }),
  });

  const payload = (await upstream.json()) as {
    error?: { message?: string };
    choices?: Array<{ message?: { content?: string } }>;
  };

  if (!upstream.ok) {
    const err = new Error(payload?.error?.message || `OpenAI HTTP ${upstream.status}`) as Error & {
      status?: number;
    };
    err.status = upstream.status;
    throw err;
  }

  const text = payload?.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error('OpenAI returned an empty response.');
  }
  return { text, modelUsed: 'gpt-4o-mini' };
}

async function createAppServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      providers: {
        gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
        openai: Boolean(process.env.OPENAI_API_KEY?.trim()),
      },
    });
  });

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        productId?: unknown;
        message?: unknown;
        history?: unknown;
        language?: unknown;
        imageBase64?: unknown;
        imageMimeType?: unknown;
        provider?: unknown;
      };

      const productIdRaw = typeof body.productId === 'string' ? body.productId : 'nex2';
      if (!VALID_PRODUCT_IDS.has(productIdRaw)) {
        res.status(400).json({ error: 'Invalid AI product selected.' });
        return;
      }
      const product = PRODUCT_CONFIG[productIdRaw as ProductId];

      const message = typeof body.message === 'string' ? body.message.trim() : '';
      if (!message || message.length > 12000) {
        res.status(400).json({ error: 'Please enter a message between 1 and 12,000 characters.' });
        return;
      }

      const imageCheck = parseImageAttachment(body.imageBase64, body.imageMimeType);
      if (imageCheck.error) {
        res.status(400).json({ error: imageCheck.error });
        return;
      }

      const langCode =
        typeof body.language === 'string' && LANGUAGE_LABELS[body.language] ? body.language : 'en';
      const langLabel = LANGUAGE_LABELS[langCode];
      const history = sanitizeHistory(body.history);
      const systemInstruction = `${product.systemInstruction} Respond in ${langLabel} unless the user explicitly asks for another language. Never claim to be built by any specific individual developer.`;
      const provider = body.provider === 'openai' ? 'openai' : 'gemini';

      if (provider === 'openai') {
        const result = await callOpenAIChat({
          systemInstruction,
          history,
          message,
          imageBase64: imageCheck.data,
          imageMimeType: imageCheck.mimeType,
        });
        res.json({
          text: result.text,
          modelUsed: result.modelUsed,
          provider: 'openai',
        });
        return;
      }

      if (!process.env.GEMINI_API_KEY?.trim()) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI responses.',
        });
        return;
      }

      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          input: buildGeminiInput({
            history,
            message,
            imageBase64: imageCheck.data,
            imageMimeType: imageCheck.mimeType,
          }),
          system_instruction: systemInstruction,
          generation_config: {
            thinking_level: product.thinkingLevel,
          },
          store: false,
        })
      );

      const text = interaction.output_text?.trim();
      if (!text) {
        res.status(502).json({
          error: 'No response text was returned by the model. Please try rephrasing your prompt.',
        });
        return;
      }

      res.json({
        text,
        modelUsed: 'gemini-helium',
        provider: 'gemini',
      });
    } catch (error) {
      const formatted = formatProviderError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/chat/stream', async (req: Request, res: Response) => {
    const body = req.body as {
      productId?: unknown;
      message?: unknown;
      history?: unknown;
      language?: unknown;
      imageBase64?: unknown;
      imageMimeType?: unknown;
    };

    const productIdRaw = typeof body.productId === 'string' ? body.productId : 'nex2';
    if (!VALID_PRODUCT_IDS.has(productIdRaw)) {
      res.status(400).json({ error: 'Invalid AI product selected.' });
      return;
    }
    const product = PRODUCT_CONFIG[productIdRaw as ProductId];

    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message || message.length > 12000) {
      res.status(400).json({ error: 'Please enter a message between 1 and 12,000 characters.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI responses.',
      });
      return;
    }

    const imageCheck = parseImageAttachment(body.imageBase64, body.imageMimeType);
    if (imageCheck.error) {
      res.status(400).json({ error: imageCheck.error });
      return;
    }

    const langCode =
      typeof body.language === 'string' && LANGUAGE_LABELS[body.language] ? body.language : 'en';
    const langLabel = LANGUAGE_LABELS[langCode];
    const history = sanitizeHistory(body.history);
    const systemInstruction = `${product.systemInstruction} Respond in ${langLabel} unless the user explicitly asks for another language. Never claim to be built by any specific individual developer.`;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    const writeEvent = (event: Record<string, unknown>) => {
      if (!res.writableEnded && !clientClosed) {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }
    };

    const heartbeat = setInterval(() => {
      if (!res.writableEnded && !clientClosed) {
        res.write(': keep-alive\n\n');
      }
    }, 15_000);

    try {
      const stream = await ai.interactions.create({
        model: 'gemini-helium',
        input: buildGeminiInput({
          history,
          message,
          imageBase64: imageCheck.data,
          imageMimeType: imageCheck.mimeType,
        }),
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: product.thinkingLevel,
        },
        stream: true,
        store: false,
      });

      let emittedAny = false;
      for await (const event of stream) {
        if (clientClosed || res.writableEnded) break;
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          emittedAny = true;
          writeEvent({ type: 'delta', text: event.delta.text });
        }
      }

      if (!clientClosed) {
        if (!emittedAny) {
          writeEvent({
            type: 'error',
            error: 'No response text was returned by the model. Please try rephrasing your prompt.',
          });
        } else {
          writeEvent({ type: 'done', modelUsed: 'gemini-helium', provider: 'gemini' });
        }
      }
    } catch (error) {
      if (!clientClosed) {
        const formatted = formatProviderError(error);
        writeEvent({ type: 'error', error: formatted.message, status: formatted.status });
      }
    } finally {
      clearInterval(heartbeat);
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  app.post('/api/ai/image', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY?.trim()) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
        });
        return;
      }

      const body = req.body as {
        prompt?: unknown;
        aspectRatio?: unknown;
        style?: unknown;
        referenceImageBase64?: unknown;
        referenceImageMimeType?: unknown;
      };
      const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
      if (!prompt || prompt.length > 1500) {
        res
          .status(400)
          .json({ error: 'Please provide an image prompt between 1 and 1,500 characters.' });
        return;
      }

      const aspectRatio =
        typeof body.aspectRatio === 'string' && ALLOWED_ASPECT_RATIOS.has(body.aspectRatio)
          ? body.aspectRatio
          : '1:1';
      const styleHint =
        typeof body.style === 'string' && body.style.trim().length > 0
          ? `, style: ${body.style.trim().slice(0, 80)}`
          : '';

      const refCheck = parseImageAttachment(
        body.referenceImageBase64,
        body.referenceImageMimeType
      );
      if (refCheck.error) {
        res.status(400).json({ error: refCheck.error });
        return;
      }

      const inputPayload: Parameters<typeof ai.interactions.create>[0]['input'] =
        refCheck.data && refCheck.mimeType
          ? [
              { type: 'image', mime_type: refCheck.mimeType, data: refCheck.data },
              { type: 'text', text: `${prompt}${styleHint}` },
            ]
          : `${prompt}${styleHint}`;

      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: 'gemini-3.1-flash-lite-image',
          input: inputPayload,
          response_format: {
            type: 'image',
            aspect_ratio: aspectRatio as '1:1' | '4:3' | '3:4' | '16:9' | '9:16',
          },
          store: false,
        })
      );

      const img = interaction.output_image;
      if (!img?.data) {
        res.status(502).json({
          error:
            'Image generation did not return an image. Ensure a billing-enabled Gemini API key is configured in Settings > Secrets.',
        });
        return;
      }

      const mimeType = img.mime_type || 'image/png';
      res.json({
        imageDataUrl: `data:${mimeType};base64,${img.data}`,
        mimeType,
        caption: interaction.output_text?.trim() || '',
        modelUsed: 'gemini-3.1-flash-lite-image',
      });
    } catch (error) {
      const formatted = formatProviderError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXMIND AI server listening on http://localhost:${PORT}`);
  });
}

createAppServer().catch((err) => {
  console.error('Failed to start NEXMIND AI server:', err);
  process.exit(1);
});
