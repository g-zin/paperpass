'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  SkipForward,
  Download,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  FileText,
  List,
  Layers,
  Compass,
  ShieldCheck,
  Sparkles,
  Eye,
  Check,
  ExternalLink,
} from 'lucide-react';
import {
  BackgroundStatus,
  HighlightCategory,
  PaperDocument,
  Pass1Data,
} from '@/lib/types';
import { formatSectionRefs, segmentHighlightedText } from '@/lib/text-format';

interface Pass1ViewProps {
  paper: PaperDocument;
  pass1: Pass1Data;
  verifiedCs: Record<string, boolean>;
  onToggleVerifyC: (key: string) => void;
  onUpdatePass1: (next: Pass1Data) => void;
  onProceedToPass2: () => void;
  onExportMarkdown: () => void;
}

type Pass1Step = 1 | 2 | 3 | 4;
type ContextRingFilter = 'all' | 'inner' | 'reference' | 'citing';

const PASS1_STEPS: Array<{ id: Pass1Step; title: string; short: string }> = [
  { id: 1, title: 'Background', short: 'Assumed concepts' },
  { id: 2, title: 'Context', short: 'Library & field' },
  { id: 3, title: 'Highlights', short: '4-color paper view' },
  { id: 4, title: 'Five Cs', short: 'Verify & decide' },
];

/**
 * Rich, vivid highlighter palette (like physical fluorescent markers on paper).
 */
const HIGHLIGHT_META: Record<
  HighlightCategory,
  {
    label: string;
    border: string;
    bg: string;
    markBg: string;
    dot: string;
    text: string;
    pillActive: string;
  }
> = {
  research_question: {
    label: 'Question',
    border: 'border-l-rose-600',
    bg: 'bg-rose-100/70',
    markBg: 'bg-rose-200/90 text-rose-950 decoration-rose-500',
    dot: 'bg-rose-600',
    text: 'text-rose-800',
    pillActive: 'bg-rose-600 text-white border-rose-600',
  },
  claim: {
    label: 'Claim',
    border: 'border-l-blue-600',
    bg: 'bg-blue-100/70',
    markBg: 'bg-blue-200/90 text-blue-950 decoration-blue-500',
    dot: 'bg-blue-600',
    text: 'text-blue-800',
    pillActive: 'bg-blue-600 text-white border-blue-600',
  },
  evidence: {
    label: 'Evidence',
    border: 'border-l-emerald-600',
    bg: 'bg-emerald-100/70',
    markBg: 'bg-emerald-200/90 text-emerald-950 decoration-emerald-500',
    dot: 'bg-emerald-600',
    text: 'text-emerald-800',
    pillActive: 'bg-emerald-600 text-white border-emerald-600',
  },
  assumption: {
    label: 'Assumption',
    border: 'border-l-amber-500',
    bg: 'bg-amber-100/80',
    markBg: 'bg-amber-200/95 text-amber-950 decoration-amber-500',
    dot: 'bg-amber-500',
    text: 'text-amber-800',
    pillActive: 'bg-amber-500 text-white border-amber-500',
  },
};

const FIVE_C_META: Array<{
  key: keyof Pass1Data['fiveCs'];
  label: string;
  accent: string;
  iconBg: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'category', label: 'Category', accent: 'border-l-indigo-500', iconBg: 'bg-indigo-100 text-indigo-700', icon: Layers },
  { key: 'context', label: 'Context', accent: 'border-l-teal-500', iconBg: 'bg-teal-100 text-teal-700', icon: Compass },
  { key: 'correctness', label: 'Correctness', accent: 'border-l-rose-500', iconBg: 'bg-rose-100 text-rose-700', icon: ShieldCheck },
  { key: 'contributions', label: 'Contributions', accent: 'border-l-emerald-500', iconBg: 'bg-emerald-100 text-emerald-700', icon: Sparkles },
  { key: 'clarity', label: 'Clarity', accent: 'border-l-violet-500', iconBg: 'bg-violet-100 text-violet-700', icon: Eye },
];

/**
 * Builds a concise, high-hit Google Scholar query (avoids over-specific multi-citation strings).
 */
export function buildScholarUrl(concept: string, source?: string): string {
  const cleanSource = (source ?? '').trim();
  const dashParts = cleanSource.split(/\s+[—–-]\s+/);
  const titleCandidate = dashParts.length > 1 ? dashParts.slice(1).join(' ').trim() : '';
  const isUrlLike = /https?:\/\/|github\.com|\.org\/|\.io\//i.test(titleCandidate);

  const rawQuery =
    titleCandidate.length >= 8 && !isUrlLike
      ? titleCandidate
      : concept
          .replace(/\([^)]*\)/g, ' ')
          .replace(/\b(vs|and|or)\b/gi, ' ')
          .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .split(' ')
          .slice(0, 6)
          .join(' ');

  return `https://scholar.google.com/scholar?q=${encodeURIComponent(rawQuery || concept)}`;
}

export function Pass1View({
  paper,
  pass1,
  verifiedCs,
  onToggleVerifyC,
  onUpdatePass1,
  onProceedToPass2,
  onExportMarkdown,
}: Pass1ViewProps) {
  const [step, setStep] = useState<Pass1Step>(1);
  const [hlFilter, setHlFilter] = useState<HighlightCategory | 'all'>('all');
  const [hlViewMode, setHlViewMode] = useState<'document' | 'list'>('document');
  const [contextFilter, setContextFilter] = useState<ContextRingFilter>('all');
  const [familiarity, setFamiliarity] = useState<'familiar' | 'somewhat' | 'new'>('somewhat');

  const updateBgStatus = (id: string, status: BackgroundStatus) => {
    const nextBackground = pass1.background.map((b) =>
      b.id === id ? { ...b, status } : b
    );
    const lookups = nextBackground
      .filter((b) => b.status === 'lookup')
      .map((b) => `${b.concept} (${b.source})`);
    onUpdatePass1({
      ...pass1,
      background: nextBackground,
      readingPlan: {
        ...pass1.readingPlan,
        lookups,
      },
    });
  };

  const updateFiveC = (field: keyof Pass1Data['fiveCs'], value: string) => {
    onUpdatePass1({
      ...pass1,
      fiveCs: { ...pass1.fiveCs, [field]: value },
    });
  };

  const filteredHighlights = useMemo(
    () =>
      hlFilter === 'all'
        ? pass1.highlights
        : pass1.highlights.filter((h) => h.category === hlFilter),
    [hlFilter, pass1.highlights]
  );

  const paragraphs = useMemo(
    () => paper.rawText.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean),
    [paper.rawText]
  );

  const documentHighlightAnalysis = useMemo(() => {
    if (step !== 3 || hlViewMode !== 'document') {
      return {
        renderedParagraphs: [] as Array<{
          isHeading: boolean;
          heading: string;
          segments: Array<{ text: string; highlight?: (typeof filteredHighlights)[number] }>;
        }>,
        matchedCount: 0,
        unmatched: [] as typeof filteredHighlights,
      };
    }

    const matched = new Set<string>();
    const renderedParagraphs = paragraphs.map((para) => {
      const [firstLine, ...rest] = para.split('\n');
      const isHeading =
        firstLine.length <= 90 &&
        /^(Abstract\b|Section\s+(?:\d+|[IVX]+(?:-[A-Z])?)\b)/i.test(firstLine);
      if (isHeading) {
        const bodyText = rest.join('\n');
        const { segments, matchedIds } = segmentHighlightedText(bodyText, filteredHighlights);
        matchedIds.forEach((id) => matched.add(id));
        return { isHeading: true as const, heading: formatSectionRefs(firstLine), segments };
      }
      const { segments, matchedIds } = segmentHighlightedText(para, filteredHighlights);
      matchedIds.forEach((id) => matched.add(id));
      return { isHeading: false as const, heading: '', segments };
    });

    const unmatched = filteredHighlights.filter((h) => !matched.has(h.id));
    return { renderedParagraphs, matchedCount: matched.size, unmatched };
  }, [step, hlViewMode, paragraphs, filteredHighlights]);

  const markedCount = pass1.background.filter((b) => b.status !== 'unmarked').length;
  const verifiedCount = Object.values(verifiedCs).filter(Boolean).length;

  return (
    <div className="space-y-5">
      {/* Interactive Stepper Bar */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PASS1_STEPS.map((s) => {
          const active = step === s.id;
          const completed =
            (s.id === 1 && markedCount === pass1.background.length && pass1.background.length > 0) ||
            (s.id === 4 && verifiedCount === 5);
          return (
            <button
              key={s.id}
              type="button"
              aria-current={active ? 'step' : undefined}
              onClick={() => setStep(s.id)}
              className={`eink-card rounded-xl border px-4 py-3 text-left transition-all ${
                active
                  ? 'border-stone-900 bg-white shadow-xs'
                  : 'border-transparent bg-stone-200/45 text-stone-600 hover:bg-stone-200/75'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                      completed
                        ? 'bg-emerald-600 text-white'
                        : active
                        ? 'eink-active bg-stone-900 text-white'
                        : 'bg-stone-300/80 text-stone-700'
                    }`}
                  >
                    {completed ? <Check className="h-3 w-3" /> : s.id}
                  </span>
                  <span className={`text-sm font-medium ${active ? 'text-stone-900' : 'text-stone-700'}`}>
                    {s.title}
                  </span>
                </div>
              </div>
              <p className="mt-1 pl-7 text-xs text-stone-500">{s.short}</p>
            </button>
          );
        })}
      </div>

      {/* Focused Step Card */}
      <section className="eink-card rounded-2xl border border-stone-200/80 bg-white p-6 shadow-xs sm:p-8">
        {step === 1 && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-xl font-semibold text-stone-900">
                  Assumed Background
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  Mark each concept so you know what to look up before Pass 2.
                </p>
              </div>
              <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-600">
                {markedCount} / {pass1.background.length} marked
              </span>
            </div>

            <div className="mt-6 divide-y divide-stone-100">
              {pass1.background.map((item) => {
                const isSkipped = item.status === 'skip';
                const isLookup = item.status === 'lookup';
                const scholarUrl = buildScholarUrl(item.concept, item.source);

                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between gap-4 py-4 transition-opacity first:pt-0 last:pb-0 sm:flex-row sm:items-center ${
                      isSkipped ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={`text-[15px] font-medium ${
                            isSkipped ? 'text-stone-500 line-through' : 'text-stone-900'
                          }`}
                        >
                          {item.concept}
                        </h3>
                        {item.essential && !isSkipped && (
                          <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-900">
                            Key
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-stone-600">
                        {formatSectionRefs(item.definition)}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs">
                        <span className="text-stone-400">{formatSectionRefs(item.source)}</span>
                        {isLookup && (
                          <a
                            href={scholarUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-amber-700 hover:text-amber-900 hover:underline"
                          >
                            Search on Scholar
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Color-coded Known / Look up / Skip pills */}
                    <div className="flex shrink-0 flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateBgStatus(item.id, 'known')}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          item.status === 'known'
                            ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                            : 'border-stone-200 bg-white text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Known
                      </button>
                      <button
                        type="button"
                        onClick={() => updateBgStatus(item.id, 'lookup')}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          isLookup
                            ? 'border-amber-500 bg-amber-500 text-white shadow-xs'
                            : 'border-stone-200 bg-white text-amber-700 hover:border-amber-300 hover:bg-amber-50'
                        }`}
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Look up
                      </button>
                      <button
                        type="button"
                        onClick={() => updateBgStatus(item.id, 'skip')}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          isSkipped
                            ? 'border-slate-600 bg-slate-600 text-white shadow-xs'
                            : 'border-stone-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <SkipForward className="h-3.5 w-3.5" />
                        Skip
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-semibold text-stone-900">
                  Place in Context
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  Click a ring below to filter how this paper connects to your library and the field.
                </p>
              </div>

              {/* Interactive familiarity check */}
              <div className="flex items-center gap-1 rounded-xl bg-stone-100 p-1 text-xs">
                <span className="px-2 text-stone-500">Know this area?</span>
                {(
                  [
                    { id: 'familiar', label: 'Yes' },
                    { id: 'somewhat', label: 'Partly' },
                    { id: 'new', label: 'New to me' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFamiliarity(opt.id)}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                      familiarity === opt.id
                        ? 'bg-white text-stone-900 shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive Ring Filter Buttons + Diagram */}
            <div className="mt-5 flex flex-col items-center gap-4 rounded-xl bg-[#F8F7F4] p-5">
              <svg
                viewBox="0 0 440 190"
                className="h-44 w-full max-w-md"
                role="img"
                aria-label="Two-Ring Context Diagram"
              >
                <g
                  role="button"
                  tabIndex={0}
                  aria-label="Filter Outer Ring"
                  className="cursor-pointer"
                  onClick={() => setContextFilter(contextFilter === 'reference' ? 'citing' : 'reference')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setContextFilter(contextFilter === 'reference' ? 'citing' : 'reference');
                    }
                  }}
                >
                  <ellipse
                    cx="220"
                    cy="98"
                    rx="196"
                    ry="78"
                    fill={contextFilter === 'reference' || contextFilter === 'citing' ? '#EFF6FF' : '#FFFFFF'}
                    stroke={contextFilter === 'reference' || contextFilter === 'citing' ? '#2563EB' : '#CBD5E1'}
                    strokeWidth="2"
                    strokeDasharray="5 4"
                  />
                  <text x="220" y="38" textAnchor="middle" className="fill-stone-600 text-[10.5px] font-semibold">
                    Outer Ring · Field ({pass1.outerRingReferences.length} refs · {pass1.outerRingCitedBy.length} citing)
                  </text>
                </g>

                <g
                  role="button"
                  tabIndex={0}
                  aria-label="Filter Inner Ring"
                  className="cursor-pointer"
                  onClick={() => setContextFilter(contextFilter === 'inner' ? 'all' : 'inner')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setContextFilter(contextFilter === 'inner' ? 'all' : 'inner');
                    }
                  }}
                >
                  <ellipse
                    cx="220"
                    cy="104"
                    rx="124"
                    ry="48"
                    fill={contextFilter === 'inner' ? '#DCFCE7' : '#F0FDF4'}
                    stroke={contextFilter === 'inner' ? '#059669' : '#6EE7B7'}
                    strokeWidth="2"
                  />
                  <text x="220" y="75" textAnchor="middle" className="fill-emerald-800 text-[10.5px] font-semibold">
                    Inner Ring · Your Library ({pass1.innerRing.length})
                  </text>
                </g>

                <g
                  role="button"
                  tabIndex={0}
                  aria-label="Show All Rings"
                  className="cursor-pointer"
                  onClick={() => setContextFilter('all')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setContextFilter('all');
                    }
                  }}
                >
                  <rect x="160" y="92" width="120" height="32" rx="16" fill="#1F1E1C" />
                  <text x="220" y="112" textAnchor="middle" className="fill-white text-[11px] font-medium">
                    This Paper
                  </text>
                </g>
              </svg>

              <div className="flex flex-wrap justify-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All Rings' },
                    { id: 'inner', label: `Your Library (${pass1.innerRing.length})` },
                    { id: 'reference', label: `References (${pass1.outerRingReferences.length})` },
                    { id: 'citing', label: `Cited By (${pass1.outerRingCitedBy.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setContextFilter(tab.id)}
                    className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                      contextFilter === tab.id
                        ? 'bg-stone-900 text-white'
                        : 'bg-white text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              {(contextFilter === 'all' || contextFilter === 'inner') && (
                <div className={contextFilter === 'inner' ? 'md:col-span-3' : ''}>
                  <h3 className="text-xs font-semibold tracking-wide text-emerald-700 uppercase">
                    In Your Library
                  </h3>
                  <ul className="mt-3 space-y-2.5 text-sm">
                    {pass1.innerRing.length === 0 ? (
                      <li className="text-stone-400">No linked papers in your library yet.</li>
                    ) : (
                      pass1.innerRing.map((p) => (
                        <li key={p.id} className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3.5">
                          <p className="font-medium text-stone-900">
                            {p.title} ({p.year})
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-stone-600">{p.relation}</p>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              )}

              {(contextFilter === 'all' || contextFilter === 'reference') && (
                <div className={contextFilter === 'reference' ? 'md:col-span-3' : ''}>
                  <h3 className="text-xs font-semibold tracking-wide text-blue-700 uppercase">
                    Key References
                  </h3>
                  <ul className="mt-3 space-y-2.5 text-sm">
                    {pass1.outerRingReferences.map((p) => (
                      <li key={p.id} className="rounded-xl border border-blue-100 bg-blue-50/40 p-3.5">
                        <p className="font-medium text-stone-900">
                          {p.title} ({p.year})
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-stone-600">{p.relation}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {(contextFilter === 'all' || contextFilter === 'citing') && (
                <div className={contextFilter === 'citing' ? 'md:col-span-3' : ''}>
                  <h3 className="text-xs font-semibold tracking-wide text-amber-700 uppercase">
                    Cited By
                  </h3>
                  <ul className="mt-3 space-y-2.5 text-sm">
                    {pass1.outerRingCitedBy.length === 0 ? (
                      <li className="rounded-xl border border-dashed border-stone-200 bg-stone-50/70 p-3.5 text-xs text-stone-500">
                        No citing papers pre-loaded. Connect Semantic Scholar or a BYOK model to look up recent citations.
                      </li>
                    ) : (
                      pass1.outerRingCitedBy.map((p) => (
                        <li key={p.id} className="rounded-xl border border-amber-100 bg-amber-50/40 p-3.5">
                          <p className="font-medium text-stone-900">
                            {p.title} ({p.year})
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-stone-600">{p.relation}</p>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              )}
            </div>

            {(pass1.keyAuthors.length > 0 || pass1.topVenues.length > 0) && (
              <div className="mt-6 flex flex-wrap gap-6 border-t border-stone-100 pt-4 text-xs text-stone-500">
                {pass1.keyAuthors.length > 0 && (
                  <p>
                    <strong className="font-medium text-stone-700">Key authors:</strong>{' '}
                    {pass1.keyAuthors.join(', ')}
                  </p>
                )}
                {pass1.topVenues.length > 0 && (
                  <p>
                    <strong className="font-medium text-stone-700">Top venues:</strong>{' '}
                    {pass1.topVenues.join(', ')}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-semibold text-stone-900">
                  4-Color Verbatim Highlights
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  Read the paper with inline 4-color highlights or view extracted quotes.
                </p>
              </div>

              {/* Document vs List View Switcher */}
              <div className="flex items-center gap-1 rounded-xl bg-stone-100 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setHlViewMode('document')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium ${
                    hlViewMode === 'document'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Highlighted Paper
                </button>
                <button
                  type="button"
                  onClick={() => setHlViewMode('list')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium ${
                    hlViewMode === 'list'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  Quote List ({pass1.highlights.length})
                </button>
              </div>
            </div>

            {/* Vivid 4-Color Filter Bar */}
            <div className="mt-4 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setHlFilter('all')}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  hlFilter === 'all'
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
                }`}
              >
                All Colors ({pass1.highlights.length})
              </button>
              {(Object.keys(HIGHLIGHT_META) as HighlightCategory[]).map((cat) => {
                const meta = HIGHLIGHT_META[cat];
                const active = hlFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setHlFilter(cat)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? meta.pillActive
                        : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                    }`}
                  >
                    <span className={`h-2.5 w-2.5 rounded-full ${active ? 'bg-white' : meta.dot}`} />
                    {meta.label}
                  </button>
                );
              })}
            </div>

            {hlViewMode === 'document' ? (
              <div className="mt-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                  <span>
                    Showing{' '}
                    <strong className="text-stone-800">
                      {documentHighlightAnalysis.matchedCount} of {filteredHighlights.length}
                    </strong>{' '}
                    highlights inline in the paper text.
                  </span>
                  {documentHighlightAnalysis.unmatched.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setHlViewMode('list')}
                      className="font-medium text-blue-700 hover:underline"
                    >
                      View all {filteredHighlights.length} in Quote List →
                    </button>
                  )}
                </div>

                {documentHighlightAnalysis.unmatched.length > 0 && (
                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-4">
                    <p className="text-xs font-semibold text-amber-900">
                      {documentHighlightAnalysis.unmatched.length} quote
                      {documentHighlightAnalysis.unmatched.length === 1 ? '' : 's'} not matched
                      verbatim in the extracted text:
                    </p>
                    <div className="mt-2.5 space-y-2">
                      {documentHighlightAnalysis.unmatched.map((hl) => {
                        const meta = HIGHLIGHT_META[hl.category] ?? HIGHLIGHT_META.claim;
                        return (
                          <blockquote
                            key={hl.id}
                            className={`rounded-lg border border-stone-200/80 border-l-4 p-3 text-sm ${meta.border} ${meta.bg}`}
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className={`font-semibold ${meta.text}`}>{meta.label}</span>
                              <span className="font-mono text-stone-600">
                                {formatSectionRefs(hl.section)}
                              </span>
                            </div>
                            <p className="mt-1 font-serif text-stone-900">&ldquo;{hl.quote}&rdquo;</p>
                          </blockquote>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-stone-200 bg-[#FFFEFC] p-6 shadow-inner sm:p-8">
                  <div className="mx-auto max-w-3xl space-y-4 font-serif text-[15.5px] leading-8 text-stone-800">
                    {documentHighlightAnalysis.renderedParagraphs.map((entry, idx) => {
                      const nodes = entry.segments.map((seg, i) => {
                        if (!seg.highlight) return <React.Fragment key={i}>{seg.text}</React.Fragment>;
                        const meta = HIGHLIGHT_META[seg.highlight.category] ?? HIGHLIGHT_META.claim;
                        return (
                          <mark
                            key={i}
                            title={`${meta.label} (${formatSectionRefs(seg.highlight.section)})`}
                            className={`rounded-xs px-1 py-0.5 font-normal ${meta.markBg}`}
                          >
                            {seg.text}
                          </mark>
                        );
                      });
                      if (entry.isHeading) {
                        return (
                          <div key={idx} className="space-y-1.5 pt-2 first:pt-0">
                            <h3 className="font-sans text-sm font-semibold tracking-wide text-stone-900">
                              {entry.heading}
                            </h3>
                            {entry.segments.length > 0 && <p>{nodes}</p>}
                          </div>
                        );
                      }
                      return <p key={idx}>{nodes}</p>;
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-6 space-y-3">
                {filteredHighlights.map((hl) => {
                  const meta = HIGHLIGHT_META[hl.category] ?? HIGHLIGHT_META.claim;
                  return (
                    <blockquote
                      key={hl.id}
                      className={`rounded-xl border border-stone-200/80 border-l-4 p-5 ${meta.border} ${meta.bg}`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className={`font-semibold ${meta.text}`}>{meta.label}</span>
                        <span className="font-mono font-medium text-stone-600">
                          {formatSectionRefs(hl.section)}
                        </span>
                      </div>
                      <p className="mt-2 font-serif text-[15px] leading-relaxed text-stone-900">
                        &ldquo;{hl.quote}&rdquo;
                      </p>
                    </blockquote>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-xl font-semibold text-stone-900">
                  Five Cs &amp; Decision
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  Check each of the Five Cs, edit if needed, then decide whether to stop or continue.
                </p>
              </div>
              <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-600">
                {verifiedCount} / 5 checked
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              {FIVE_C_META.map(({ key, label, accent, iconBg, icon: Icon }) => {
                const isChecked = !!verifiedCs[key];
                return (
                  <div
                    key={key}
                    className={`rounded-xl border border-stone-200/80 border-l-4 p-4 transition-colors ${accent} ${
                      isChecked ? 'bg-emerald-50/30' : 'bg-[#F8F7F4]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`flex h-6 w-6 items-center justify-center rounded-md ${iconBg}`}>
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <label
                          htmlFor={`fivec-${key}`}
                          className="text-xs font-semibold tracking-wide text-stone-700 uppercase"
                        >
                          {label}
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleVerifyC(key)}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          isChecked
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white text-stone-500 hover:text-stone-800'
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        {isChecked ? 'Checked' : 'Check'}
                      </button>
                    </div>
                    <textarea
                      id={`fivec-${key}`}
                      rows={3}
                      value={formatSectionRefs(pass1.fiveCs[key])}
                      onChange={(e) => updateFiveC(key, e.target.value)}
                      className="mt-2.5 w-full resize-none rounded-lg border border-stone-200 bg-white p-2.5 text-sm leading-relaxed text-stone-800 focus:border-stone-900 focus:outline-none"
                    />
                  </div>
                );
              })}

              <div className="rounded-xl border border-stone-200 bg-white p-4">
                <h3 className="text-xs font-semibold tracking-wide text-stone-500 uppercase">
                  Pass 2 Reading Plan
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-stone-700">
                  {pass1.readingPlan.questions.map((q, idx) => (
                    <li key={idx}>
                      <span className="font-mono text-xs font-semibold text-stone-400">Q:</span>{' '}
                      {formatSectionRefs(q)}
                    </li>
                  ))}
                  {pass1.readingPlan.lookups.map((l, idx) => (
                    <li key={`l-${idx}`} className="text-amber-900">
                      <span className="font-mono text-xs font-semibold text-amber-600">Look up:</span>{' '}
                      {formatSectionRefs(l)}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Calm Step Navigation Footer */}
        <div className="mt-8 flex items-center justify-between border-t border-stone-100 pt-5">
          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((step - 1) as Pass1Step)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={onExportMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-stone-500 hover:bg-stone-100 hover:text-stone-800"
            >
              <Download className="h-3.5 w-3.5" />
              Export .md
            </button>
          </div>

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((step + 1) as Pass1Step)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800"
            >
              Next: {PASS1_STEPS[step].title}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onUpdatePass1({ ...pass1, decision: 'stop' })}
                className={`rounded-xl border px-3.5 py-2 text-xs font-medium ${
                  pass1.decision === 'stop'
                    ? 'border-rose-700 bg-rose-700 text-white'
                    : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
                }`}
              >
                Stop Here
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdatePass1({ ...pass1, decision: 'continue' });
                  onProceedToPass2();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800"
              >
                Continue to Pass 2
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
