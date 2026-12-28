export type ProductId = 'nex2' | 'coders' | 'think' | 'art' | 'maths' | 'notes' | 'creators';

export type PlanSegment = 'student' | 'professional';
export type PlanTier =
  | 'free'
  | 'student_pro_monthly'
  | 'student_pro_yearly'
  | 'pro_monthly'
  | 'pro_yearly';
export type StudentDiscount = 'none' | 'school' | 'college';
export type ProviderId = 'gemini' | 'openai';
export type AppView = 'home' | 'product' | 'story' | 'plans' | 'profile' | 'admin' | 'auth';

export interface ProductDef {
  id: ProductId;
  name: string;
  shortName: string;
  subtitle: string;
  description: string;
  accent: string;
  glow: string;
  placeholder: string;
  starterPrompts: string[];
  capabilityNote: string;
}

export const AI_PRODUCTS: ProductDef[] = [
  {
    id: 'nex2',
    name: 'NEX2',
    shortName: 'NEX2',
    subtitle: 'Main AI assistant',
    description: 'Fast everyday guidance, planning, research, and multimodal visual questions in one conversation.',
    accent: '#E8C967',
    glow: 'rgba(232, 201, 103, 0.14)',
    placeholder: 'Ask NEX2 anything, attach a photo, or speak...',
    starterPrompts: [
      'Plan a balanced 7-day study and fitness schedule',
      'Explain how quantum computing differs from classical computers',
      'Summarize the main takeaways from a photo of my whiteboard',
    ],
    capabilityNote: 'Text · Voice · Image vision · Multilingual',
  },
  {
    id: 'coders',
    name: 'Nex Coders',
    shortName: 'Coders',
    subtitle: 'Programming and debugging',
    description: 'Architect features, refactor messy functions, debug stack traces, and learn algorithms cleanly.',
    accent: '#F59E0B',
    glow: 'rgba(245, 158, 11, 0.14)',
    placeholder: 'Paste code, describe a bug, or upload a screenshot...',
    starterPrompts: [
      'Debug a React useEffect infinite loop with cleanup',
      'Write a clean TypeScript debounce hook with tests',
      'Compare PostgreSQL indexing strategies for time-series data',
    ],
    capabilityNote: 'Code · Debugging · Architecture · Refactoring',
  },
  {
    id: 'think',
    name: 'Nex Think',
    shortName: 'Think',
    subtitle: 'Advanced reasoning',
    description: 'Deep first-principles analysis for tough strategic choices, logic puzzles, and system trade-offs.',
    accent: '#D4AF37',
    glow: 'rgba(212, 175, 55, 0.15)',
    placeholder: 'Present a complex problem to break down step by step...',
    starterPrompts: [
      'Evaluate pros, cons, and risks of launching in India before Europe',
      'Break down the trolley problem from three ethical frameworks',
      'Stress-test this startup business model for blind spots',
    ],
    capabilityNote: 'Deep reasoning · Trade-off analysis · Strategy',
  },
  {
    id: 'art',
    name: 'Nex Art',
    shortName: 'Art',
    subtitle: 'AI image generation',
    description: 'Generate cinematic artwork, concepts, and editorial visuals, or refine prompts with art direction.',
    accent: '#EA580C',
    glow: 'rgba(234, 88, 12, 0.15)',
    placeholder: 'Describe the image you want to create...',
    starterPrompts: [
      'Monolithic black marble library with warm amber shafts of sunlight',
      'Minimalist luxury brushed gold watch on volcanic basalt',
      'Futuristic Mumbai skyline at twilight in quiet golden haze',
    ],
    capabilityNote: 'Text-to-image · Aspect ratios · Prompt studio',
  },
  {
    id: 'maths',
    name: 'Nex Maths',
    shortName: 'Maths',
    subtitle: 'Mathematics tutor',
    description: 'Step-by-step proofs, calculus, algebra, probability, and photo problem-solving for learners.',
    accent: '#FBBF24',
    glow: 'rgba(251, 191, 36, 0.14)',
    placeholder: 'Enter an equation or snap a photo of a math problem...',
    starterPrompts: [
      'Solve ∫ x · e^(2x) dx step by step using integration by parts',
      'Prove that √2 is irrational with clear explanations',
      'Explain Bayes’ theorem with a real-world medical test example',
    ],
    capabilityNote: 'Step-by-step · Proofs · Camera solver',
  },
  {
    id: 'notes',
    name: 'Nex Studies Notes',
    shortName: 'Notes',
    subtitle: 'Study notes and summaries',
    description: 'Convert chapters, textbook photos, and lectures into concise revision sheets and quiz cards.',
    accent: '#E0A82E',
    glow: 'rgba(224, 168, 46, 0.14)',
    placeholder: 'Paste a topic or snap notes to summarize...',
    starterPrompts: [
      'Create exam revision notes on Photosynthesis (Light & Dark reactions)',
      'Summarize the French Revolution into causes, phases, and outcomes',
      'Build 10 active-recall flashcards for Operating Systems deadlocks',
    ],
    capabilityNote: 'Summaries · Key terms · Active recall',
  },
  {
    id: 'creators',
    name: 'Nex Creators',
    shortName: 'Creators',
    subtitle: 'Content and writing assistant',
    description: 'Craft sharp hooks, video scripts, essays, newsletters, and brand copy in your authentic voice.',
    accent: '#FB923C',
    glow: 'rgba(251, 146, 60, 0.14)',
    placeholder: 'Tell Nex Creators what you are writing and for whom...',
    starterPrompts: [
      'Write a 60-second YouTube Short script on deep focus habits',
      'Draft a crisp LinkedIn post announcing our student robotics club',
      'Polish this opening paragraph to sound more confident and direct',
    ],
    capabilityNote: 'Scripts · Storytelling · Copywriting · Hooks',
  },
];

export const PRODUCT_MAP: Record<ProductId, ProductDef> = AI_PRODUCTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ProductId, ProductDef>
);

export interface MoralStory {
  id: string;
  title: string;
  moral: string;
  readTime: string;
  theme: string;
  imageUrl: string;
  body: string[];
}

export const DAILY_MORAL_STORIES: MoralStory[] = [
  {
    id: 'lantern-keeper',
    title: 'The Lantern on Still Water',
    moral: 'Small consistency outlasts loud urgency.',
    readTime: '2 min read',
    theme: 'Patience',
    imageUrl: '/src/assets/images/story_lantern_twilight_1798456757539.jpg',
    body: [
      'Every evening at dusk, an elderly boatman set a single brass lantern at the edge of the dark mountain lake. Travelers rarely noticed him. They hurried past with bright torches, debating who knew the quickest crossing.',
      'One autumn night a thick fog rolled across the valley. The travelers’ torches reflected blindingly back in their own eyes, leaving them circling in frustration. Only the quiet, low flame resting near the waterline cut steadily through the mist.',
      'When asked why he never built a towering beacon, the boatman smiled. A towering fire demands endless fuel and dazzles the traveler. A modest light tended every single evening guides everyone home without spectacle.',
    ],
  },
  {
    id: 'hidden-gear',
    title: 'The Clockmaker’s Quiet Gear',
    moral: 'Excellence in unseen details holds everything together.',
    readTime: '2 min read',
    theme: 'Craft',
    imageUrl: '/src/assets/images/story_brass_craft_1798456756013.jpg',
    body: [
      'An apprentice watched his master polish a tiny bronze gear destined to sit buried deep beneath three steel plates inside a grand clock. “No one will ever see that tooth once the case closes,” the apprentice said.',
      'The master held the gear beside a rough, unfinished piece. “The hands on the dial are what people praise,” he replied softly. “Yet the dial only tells the truth because every hidden wheel agrees to carry its share without friction.”',
      'True mastery is rarely performed for applause. It shows up in the quiet precision you bring when no one is checking.',
    ],
  },
  {
    id: 'volcanic-compass',
    title: 'The Compass on Black Stone',
    moral: 'Integrity is choosing north when the path shifts.',
    readTime: '2 min read',
    theme: 'Integrity',
    imageUrl: '/src/assets/images/story_gold_compass_1798456755940.jpg',
    body: [
      'Two couriers crossed a dark ridge carrying urgent letters for the valley towns below. A sudden landslide wiped out the painted trail markers, leaving only sharp black basalt and fading light.',
      'The first courier rushed downhill toward the nearest campfire, hoping someone else knew the way. The second stopped, set a brass compass firmly on a flat stone, and waited until the needle stopped trembling before taking her next step.',
      'In moments of noise and pressure, speed without direction only takes you further from where you meant to go. Pause long enough to steady your needle.',
    ],
  },
];

export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'ta', label: 'தமிழ் (Tamil)' },
  { code: 'te', label: 'తెలుగు (Telugu)' },
  { code: 'bn', label: 'বাংলা (Bengali)' },
  { code: 'mr', label: 'मराठी (Marathi)' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'ja', label: '日本語' },
  { code: 'ar', label: 'العربية' },
];

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: 'user' | 'admin';
  planSegment: PlanSegment;
  planTier: PlanTier;
  studentDiscount: StudentDiscount;
  creditsUsedToday: number;
  creditsLimitDaily: number;
  totalRequests: number;
  lastUsageDate: string;
  preferredLanguage: string;
  authProvider: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatSession {
  id: string;
  userId: string;
  productId: ProductId;
  title: string;
  language: string;
  messageCount: number;
  lastMessagePreview: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  text: string;
  hasImage: boolean;
  imageMimeType?: string;
  imagePreviewUrl?: string;
  generatedImageUrl?: string;
  modelUsed?: string;
  language: string;
  createdAt?: unknown;
}

export interface SubscriptionRequest {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  segment: PlanSegment;
  planTier: Exclude<PlanTier, 'free'>;
  studentDiscount: StudentDiscount;
  effectivePriceInr: number;
  institutionName?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UsageLog {
  id: string;
  userId: string;
  productId: ProductId;
  planTier: PlanTier;
  provider: ProviderId;
  language: string;
  hasImage: boolean;
  createdAt?: unknown;
}

export const FREE_DAILY_CREDITS = 25;
export const PRO_DAILY_LIMIT_CAP = 100000;

export function isProPlan(tier: PlanTier): boolean {
  return tier !== 'free';
}

export function formatPlanName(tier: PlanTier): string {
  switch (tier) {
    case 'student_pro_monthly':
      return 'Student Pro Monthly';
    case 'student_pro_yearly':
      return 'Student Pro Yearly';
    case 'pro_monthly':
      return 'Professional Pro Monthly';
    case 'pro_yearly':
      return 'Professional Pro Yearly';
    default:
      return 'Free';
  }
}

export function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}
