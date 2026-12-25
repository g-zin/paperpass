export type AIProvider = 'demo' | 'antigravity' | 'gemini' | 'openai' | 'anthropic';

export interface ProviderConfig {
  provider: AIProvider;
  apiKey: string;
  model: string;
}

export interface PaperSection {
  id: string;
  label: string;
  title: string;
  excerpt: string;
}

export interface PaperDocument {
  id: string;
  title: string;
  authors: string;
  year: number;
  venue: string;
  sourceUrl?: string;
  abstract: string;
  rawText: string;
  sections: PaperSection[];
  pdfBase64?: string;
  isDemo?: boolean;
}

export type BackgroundStatus = 'unmarked' | 'known' | 'lookup' | 'skip';

export interface BackgroundItem {
  id: string;
  concept: string;
  definition: string;
  source: string;
  essential: boolean;
  status: BackgroundStatus;
}

export interface ContextPaper {
  id: string;
  title: string;
  authors: string;
  year: number;
  relation: string;
  ring: 'inner' | 'reference' | 'citing';
}

export type HighlightCategory = 'research_question' | 'claim' | 'evidence' | 'assumption';

export interface PaperHighlight {
  id: string;
  category: HighlightCategory;
  quote: string;
  section: string;
}

export interface FiveCs {
  category: string;
  context: string;
  correctness: string;
  contributions: string;
  clarity: string;
}

export interface Pass1Data {
  background: BackgroundItem[];
  innerRing: ContextPaper[];
  outerRingReferences: ContextPaper[];
  outerRingCitedBy: ContextPaper[];
  keyAuthors: string[];
  topVenues: string[];
  highlights: PaperHighlight[];
  fiveCs: FiveCs;
  decision: 'pending' | 'continue' | 'stop';
  readingPlan: {
    questions: string[];
    lookups: string[];
  };
}

export interface QAMessage {
  id: string;
  sectionId: string;
  sectionLabel: string;
  role: 'ai' | 'user';
  content: string;
  ladderStep?: number;
  quote?: string;
  location?: string;
  verdict?: 'right' | 'partial' | 'missed';
}

export interface PaperConnection {
  id: string;
  paperTitle: string;
  relation: 'agrees' | 'extends' | 'contradicts' | 'agrees_and_extends';
  otherPaperQuote: string;
  currentPaperQuote: string;
  explanation: string;
}

export interface CheckedSummarySentence {
  sentence: string;
  citation?: string;
  flag?: string;
}

export interface PaperStoryBrief {
  headline: string;
  setting: string;
  problem: string;
  bigIdea: string;
  howTested: string;
  discoveries: string[];
  analogy: string;
  watchOutFor: string[];
  jargonGlossary: Array<{ term: string; plain: string }>;
}

export interface Pass2Data {
  storyBrief?: PaperStoryBrief | null;
  sectionsRead: string[];
  activeSectionId: string | null;
  qaHistory: QAMessage[];
  connections: PaperConnection[];
  userSummary: string;
  checkedSummary: CheckedSummarySentence[];
}

export interface HintExchange {
  id: string;
  question: string;
  hint: string;
}

export interface RebuildDiff {
  leftOut: string[];
  added: string[];
  notChallenged: string[];
}

export interface AtomicNugget {
  id: string;
  title: string;
  quote: string;
  sourceRef: string;
  synthesis: string;
  status: 'proposed' | 'kept' | 'dropped';
}

export interface NuggetLink {
  id: string;
  nuggetId: string;
  nuggetTitle: string;
  targetTitle: string;
  targetType: 'library' | 'project';
  relation: 'fits' | 'changes' | 'agrees' | 'extends' | 'contradicts';
  explanation: string;
  quoteBothSides: string;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface OpenProblem {
  id: string;
  problem: string;
  whyItMatters: string;
  sourceNugget: string;
  kept: boolean;
}

export interface Pass3Data {
  rebuildNotes: string;
  hintHistory: HintExchange[];
  rebuildDiff: RebuildDiff | null;
  nuggets: AtomicNugget[];
  links: NuggetLink[];
  openProblems: OpenProblem[];
  handoutMarkdown: string;
}

export interface ImportedAnnotation {
  id: string;
  page: number;
  category: HighlightCategory | 'margin_note';
  text: string;
  source: 'remarkable' | 'pdf_annotation';
}

export interface TriagePaperItem {
  title: string;
  score: number;
  reason: string;
}

export interface TriageResult {
  ranked: TriagePaperItem[];
  outliers: { title: string; reason: string }[];
}

export interface LibraryEntry {
  id: string;
  title: string;
  authors: string;
  year: number;
  decision: 'continue' | 'stop' | 'pending';
  nuggetsCount: number;
  savedAt: string;
  fiveCsSummary: string;
  referencesText?: string;
}

export interface ModelPreset {
  id: string;
  label: string;
  tier: 'deep' | 'fast';
}

export const MODEL_PRESETS: Record<Exclude<AIProvider, 'demo'>, ModelPreset[]> = {
  antigravity: [
    { id: 'gemini-4-neon-high', label: 'Gemini Neon High (Deep Research)', tier: 'deep' },
    { id: 'gemini-4-carbon-high', label: 'Gemini Carbon High (Frontier)', tier: 'deep' },
    { id: 'gemini-4-hydrogen-high', label: 'Gemini Hydrogen High (Fast)', tier: 'fast' },
  ],
  gemini: [
    { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Deep Research)', tier: 'deep' },
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Fast)', tier: 'fast' },
  ],
  openai: [
    { id: 'gpt-4o', label: 'GPT-4o (Deep Research)', tier: 'deep' },
    { id: 'o3-mini', label: 'o3-mini (Reasoning)', tier: 'deep' },
    { id: 'gpt-4o-mini', label: 'GPT-4o mini (Fast)', tier: 'fast' },
  ],
  anthropic: [
    { id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5 (Deep Research)', tier: 'deep' },
    { id: 'claude-opus-4-1', label: 'Claude Opus 4.1 (Max Reasoning)', tier: 'deep' },
    { id: 'claude-3-5-haiku-latest', label: 'Claude 3.5 Haiku (Fast)', tier: 'fast' },
  ],
};

export const DEFAULT_MODELS: Record<Exclude<AIProvider, 'demo'>, string> = {
  antigravity: 'gemini-4-neon-high',
  gemini: 'gemini-2.5-pro',
  openai: 'gpt-4o',
  anthropic: 'claude-sonnet-4-5',
};

export const QUESTION_LADDER = [
  'What is the problem?',
  'Why is it hard?',
  'What is the key idea?',
  'What is the evidence?',
  'What is assumed?',
] as const;
