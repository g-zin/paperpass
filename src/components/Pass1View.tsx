'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  BookMarked,
  SkipForward,
  Download,
  Tablet,
  ArrowRight,
  Compass,
  Highlighter,
  ClipboardCheck,
  AlertCircle,
} from 'lucide-react';
import {
  BackgroundStatus,
  HighlightCategory,
  PaperDocument,
  Pass1Data,
} from '@/lib/types';

interface Pass1ViewProps {
  paper: PaperDocument;
  pass1: Pass1Data;
  onUpdatePass1: (next: Pass1Data) => void;
  onProceedToPass2: () => void;
  onOpenRemarkable: () => void;
  onExportMarkdown: () => void;
}

const HIGHLIGHT_META: Record<
  HighlightCategory,
  { label: string; badge: string; border: string; bg: string; dot: string }
> = {
  research_question: {
    label: 'Research Question',
    badge: 'bg-rose-100 text-rose-900 border-rose-300',
    border: 'border-l-rose-600',
    bg: 'bg-rose-50/70',
    dot: 'bg-rose-600',
  },
  claim: {
    label: 'Claim',
    badge: 'bg-blue-100 text-blue-900 border-blue-300',
    border: 'border-l-blue-600',
    bg: 'bg-blue-50/70',
    dot: 'bg-blue-600',
  },
  evidence: {
    label: 'Evidence',
    badge: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    border: 'border-l-emerald-600',
    bg: 'bg-emerald-50/70',
    dot: 'bg-emerald-600',
  },
  assumption: {
    label: 'Assumption',
    badge: 'bg-amber-100 text-amber-900 border-amber-300',
    border: 'border-l-amber-500',
    bg: 'bg-amber-50/70',
    dot: 'bg-amber-500',
  },
};

export function Pass1View({
  paper,
  pass1,
  onUpdatePass1,
  onProceedToPass2,
  onOpenRemarkable,
  onExportMarkdown,
}: Pass1ViewProps) {
  const [hlFilter, setHlFilter] = useState<HighlightCategory | 'all'>('all');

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
        lookups: lookups.length > 0 ? lookups : pass1.readingPlan.lookups,
      },
    });
  };

  const updateFiveC = (field: keyof Pass1Data['fiveCs'], value: string) => {
    onUpdatePass1({
      ...pass1,
      fiveCs: { ...pass1.fiveCs, [field]: value },
    });
  };

  const filteredHighlights =
    hlFilter === 'all'
      ? pass1.highlights
      : pass1.highlights.filter((h) => h.category === hlFilter);

  return (
    <div className="space-y-6">
      {/* Paper Masthead */}
      <section className="eink-card rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-stone-500">
              <span className="rounded-full bg-stone-900 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                PASS 1 · CONVERGE
              </span>
              <span>{paper.venue}</span>
              <span>·</span>
              <span>{paper.year}</span>
              {paper.isDemo && (
                <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                  Appendix A Worked Example
                </span>
              )}
            </div>
            <h1 className="mt-2 font-serif text-2xl font-bold tracking-tight text-stone-950 sm:text-3xl">
              {paper.title}
            </h1>
            <p className="mt-1.5 text-sm text-stone-600">{paper.authors}</p>
            <p className="mt-3 text-xs leading-relaxed text-stone-600">{paper.abstract}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenRemarkable}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              <Tablet className="h-4 w-4" />
              Export to reMarkable Pro
            </button>
            <button
              type="button"
              onClick={onExportMarkdown}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100"
            >
              <Download className="h-4 w-4" />
              Obsidian Pass 1 .md
            </button>
          </div>
        </div>
      </section>

      {/* Step 1: Background + Step 2: Two-Ring Context */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Step 1: Background */}
        <section className="eink-card rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookMarked className="h-4 w-4 text-stone-700" />
              <h2 className="font-serif text-lg font-bold text-stone-900">
                Step 1 · Assumed Background
              </h2>
            </div>
            <span className="text-[11px] font-medium text-stone-500">
              Mark each before Pass 2
            </span>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            Unfamiliar background is the #1 reason readers abandon papers. Mark what you already know vs. what to look up first.
          </p>

          <div className="mt-4 space-y-3">
            {pass1.background.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-stone-900">{item.concept}</h3>
                      {item.essential && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                          Essential
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-stone-600">{item.definition}</p>
                    <p className="mt-1 font-mono text-[11px] text-stone-500">
                      Source: {item.source}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'known', label: 'Known', icon: CheckCircle2 },
                      { id: 'lookup', label: 'Look up before Pass 2', icon: AlertCircle },
                      { id: 'skip', label: 'Skip', icon: SkipForward },
                    ] as const
                  ).map((btn) => {
                    const Icon = btn.icon;
                    const active = item.status === btn.id;
                    return (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => updateBgStatus(item.id, btn.id)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                          active
                            ? 'border-stone-900 bg-stone-900 text-white'
                            : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                        {btn.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Step 2: Two-Ring Context Graph */}
        <section className="eink-card rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-stone-700" />
              <h2 className="font-serif text-lg font-bold text-stone-900">
                Step 2 · Two-Ring Context Graph
              </h2>
            </div>
            <span className="text-[11px] font-medium text-stone-500">
              Do I know this neighbourhood?
            </span>
          </div>

          {/* Visual Two-Ring SVG Diagram */}
          <div className="mt-3 flex justify-center rounded-xl border border-stone-200 bg-stone-50/70 p-3">
            <svg
              viewBox="0 0 380 180"
              className="h-40 w-full max-w-md"
              role="img"
              aria-label="Two-Ring Context Diagram"
            >
              {/* Outer Ring */}
              <ellipse
                cx="190"
                cy="90"
                rx="172"
                ry="80"
                fill="none"
                stroke="#94a3b8"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <text x="190" y="22" textAnchor="middle" className="fill-stone-500 text-[9px] font-semibold">
                OUTER RING · THE FIELD ({pass1.outerRingReferences.length} Refs · {pass1.outerRingCitedBy.length} Cited By)
              </text>

              {/* Inner Ring */}
              <ellipse
                cx="190"
                cy="90"
                rx="105"
                ry="50"
                fill="#ecfdf5"
                fillOpacity="0.65"
                stroke="#059669"
                strokeWidth="1.5"
              />
              <text x="190" y="54" textAnchor="middle" className="fill-emerald-800 text-[9px] font-bold">
                INNER RING · YOUR LIBRARY ({pass1.innerRing.length})
              </text>

              {/* Center Paper Node */}
              <rect x="132" y="74" width="116" height="32" rx="16" fill="#1c1917" />
              <text x="190" y="94" textAnchor="middle" className="fill-white text-[10px] font-bold">
                Current Paper
              </text>

              {/* Sample Ring Dots */}
              <circle cx="96" cy="95" r="5" fill="#059669" />
              <circle cx="48" cy="70" r="4.5" fill="#2563eb" />
              <circle cx="44" cy="112" r="4.5" fill="#2563eb" />
              <circle cx="332" cy="70" r="4.5" fill="#d97706" />
              <circle cx="336" cy="112" r="4.5" fill="#d97706" />
            </svg>
          </div>

          <div className="mt-4 space-y-3 text-xs">
            <div>
              <h3 className="font-bold text-emerald-900 uppercase tracking-wide text-[11px]">
                Inner Ring · In Your Library ({pass1.innerRing.length})
              </h3>
              <ul className="mt-1.5 space-y-1.5">
                {pass1.innerRing.length === 0 ? (
                  <li className="text-stone-500">New neighbourhood — no papers in your library linked yet.</li>
                ) : (
                  pass1.innerRing.map((p) => (
                    <li key={p.id} className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2">
                      <span className="font-semibold text-stone-900">
                        {p.title} ({p.year})
                      </span>{' '}
                      <span className="text-stone-600">— {p.relation}</span>
                    </li>
                  ))
                )}
              </ul>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <h3 className="font-bold text-blue-900 uppercase tracking-wide text-[11px]">
                  Most-Cited References
                </h3>
                <ul className="mt-1.5 space-y-1.5">
                  {pass1.outerRingReferences.map((p) => (
                    <li key={p.id} className="rounded-lg border border-stone-200 bg-stone-50 p-2">
                      <p className="font-semibold text-stone-900">
                        {p.title} ({p.year})
                      </p>
                      <p className="mt-0.5 text-[11px] text-stone-600">{p.relation}</p>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-amber-900 uppercase tracking-wide text-[11px]">
                  Most-Cited Papers Citing It
                </h3>
                <ul className="mt-1.5 space-y-1.5">
                  {pass1.outerRingCitedBy.map((p) => (
                    <li key={p.id} className="rounded-lg border border-stone-200 bg-stone-50 p-2">
                      <p className="font-semibold text-stone-900">
                        {p.title} ({p.year})
                      </p>
                      <p className="mt-0.5 text-[11px] text-stone-600">{p.relation}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Step 3: 4-Color Verbatim Highlights */}
      <section className="eink-card rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Highlighter className="h-4 w-4 text-stone-700" />
              <h2 className="font-serif text-lg font-bold text-stone-900">
                Step 3 · 4-Color Verbatim Highlights
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-stone-500">
              AI Complementarity: every highlight is quoted verbatim with its exact section so you can verify correctness immediately.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setHlFilter('all')}
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                hlFilter === 'all'
                  ? 'border-stone-900 bg-stone-900 text-white'
                  : 'border-stone-300 bg-white text-stone-700'
              }`}
            >
              All ({pass1.highlights.length})
            </button>
            {(Object.keys(HIGHLIGHT_META) as HighlightCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setHlFilter(cat)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  hlFilter === cat
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-300 bg-white text-stone-700'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${HIGHLIGHT_META[cat].dot}`} />
                {HIGHLIGHT_META[cat].label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredHighlights.map((hl) => {
            const meta = HIGHLIGHT_META[hl.category];
            return (
              <blockquote
                key={hl.id}
                className={`rounded-xl border border-stone-200 border-l-4 p-4 ${meta.border} ${meta.bg}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${meta.badge}`}
                  >
                    {meta.label}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-stone-600">
                    {hl.section} · Verbatim
                  </span>
                </div>
                <p className="mt-2 font-serif text-sm leading-relaxed text-stone-900">
                  &ldquo;{hl.quote}&rdquo;
                </p>
              </blockquote>
            );
          })}
        </div>
      </section>

      {/* Step 4: Five Cs + Decision + Pass 2 Reading Plan */}
      <section className="eink-card rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-stone-700" />
            <h2 className="font-serif text-lg font-bold text-stone-900">
              Step 4 · Verify the Five Cs &amp; Decide
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onUpdatePass1({ ...pass1, decision: 'stop' })}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                pass1.decision === 'stop'
                  ? 'border-rose-700 bg-rose-700 text-white'
                  : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
              }`}
            >
              Decision: Stop Here
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdatePass1({ ...pass1, decision: 'continue' });
                onProceedToPass2();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
            >
              Continue to Pass 2
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {(
            [
              ['category', 'Category'],
              ['context', 'Context'],
              ['correctness', 'Correctness'],
              ['contributions', 'Contributions'],
              ['clarity', 'Clarity'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="rounded-xl border border-stone-200 bg-stone-50/70 p-3">
              <label className="block text-[11px] font-bold tracking-wide text-stone-600 uppercase">
                {label}
              </label>
              <textarea
                rows={3}
                value={pass1.fiveCs[key]}
                onChange={(e) => updateFiveC(key, e.target.value)}
                className="mt-1.5 w-full resize-none rounded-lg border border-stone-200 bg-white p-2 text-xs leading-relaxed text-stone-900 focus:border-stone-900 focus:outline-none"
              />
            </div>
          ))}

          {/* Pass 2 Reading Plan Card */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5">
            <h3 className="text-[11px] font-bold tracking-wide text-indigo-950 uppercase">
              Pass 2 Reading Plan
            </h3>
            <ul className="mt-2 space-y-1.5 text-xs text-indigo-950">
              {pass1.readingPlan.questions.map((q, idx) => (
                <li key={idx}>
                  <span className="font-mono font-bold">Q:</span> {q}
                </li>
              ))}
              {pass1.readingPlan.lookups.map((l, idx) => (
                <li key={`l-${idx}`} className="text-indigo-800">
                  <span className="font-mono font-bold">Look up:</span> {l}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
