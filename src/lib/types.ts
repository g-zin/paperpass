export type AIProvider = 'demo' | 'gemini' | 'openai' | 'anthropic';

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

export interface Pass2Data {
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
}

export const DEFAULT_MODELS: Record<Exclude<AIProvider, 'demo'>, string> = {
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4o-mini',
  anthropic: 'claude-3-5-sonnet-latest',
};

export const QUESTION_LADDER = [
  'What is the problem?',
  'Why is it hard?',
  'What is the key idea?',
  'What is the evidence?',
  'What is assumed?',
] as const;
