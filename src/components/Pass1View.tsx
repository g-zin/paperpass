'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  SkipForward,
  Download,
  Tablet,
  ArrowRight,
  ArrowLeft,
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

type Pass1Step = 1 | 2 | 3 | 4;

const PASS1_STEPS: Array<{ id: Pass1Step; title: string; short: string }> = [
  { id: 1, title: 'Background', short: 'Assumed concepts' },
  { id: 2, title: 'Context', short: 'Library & field' },
  { id: 3, title: 'Highlights', short: '4-color quotes' },
  { id: 4, title: 'Five Cs', short: 'Decide & plan' },
];

const HIGHLIGHT_META: Record<
  HighlightCategory,
  { label: string; border: string; bg: string; dot: string; text: string }
> = {
  research_question: {
    label: 'Question',
    border: 'border-l-rose-500',
    bg: 'bg-rose-50/40',
    dot: 'bg-rose-500',
    text: 'text-rose-700',
  },
  claim: {
    label: 'Claim',
    border: 'border-l-blue-500',
    bg: 'bg-blue-50/40',
    dot: 'bg-blue-500',
    text: 'text-blue-700',
  },
  evidence: {
    label: 'Evidence',
    border: 'border-l-emerald-500',
    bg: 'bg-emerald-50/40',
    dot: 'bg-emerald-500',
    text: 'text-emerald-700',
  },
  assumption: {
    label: 'Assumption',
    border: 'border-l-amber-500',
    bg: 'bg-amber-50/40',
    dot: 'bg-amber-500',
    text: 'text-amber-700',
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
  const [step, setStep] = useState<Pass1Step>(1);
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

  const filteredHighlights =
    hlFilter === 'all'
      ? pass1.highlights
      : pass1.highlights.filter((h) => h.category === hlFilter);

  return (
    <div className="space-y-6">
      {/* Clean Paper Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200/80 pb-5">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-stone-500">
            {paper.venue} · {paper.year}
          </p>
          <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
            {paper.title}
          </h1>
          <p className="mt-1 text-sm text-stone-500">{paper.authors}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenRemarkable}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:border-stone-300"
          >
            <Tablet className="h-3.5 w-3.5 text-emerald-700" />
            reMarkable PDF
          </button>
          <button
            type="button"
            onClick={onExportMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:border-stone-300"
          >
            <Download className="h-3.5 w-3.5" />
            Export .md
          </button>
        </div>
      </div>

      {/* Guided Stepper Bar */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PASS1_STEPS.map((s) => {
          const active = step === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`eink-card rounded-xl border px-4 py-3 text-left transition-all ${
                active
                  ? 'border-stone-900 bg-white shadow-xs'
                  : 'border-transparent bg-stone-200/45 text-stone-600 hover:bg-stone-200/75'
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold ${
                    active ? 'bg-stone-900 text-white' : 'bg-stone-300/80 text-stone-700'
                  }`}
                >
                  {s.id}
                </span>
                <span className={`text-sm font-medium ${active ? 'text-stone-900' : 'text-stone-700'}`}>
                  {s.title}
                </span>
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
            <h2 className="font-serif text-xl font-semibold text-stone-900">
              Assumed Background
            </h2>
            <p className="mt-1 text-sm text-stone-500">
              Mark what you already know and what to look up before Pass 2.
            </p>

            <div className="mt-6 divide-y divide-stone-100">
              {pass1.background.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div className="max-w-2xl">
                    <div className="flex items-center gap-2">
                      <h3 className="text-[15px] font-medium text-stone-900">{item.concept}</h3>
                      {item.essential && (
                        <span className="rounded-md bg-amber-100/80 px-1.5 py-0.5 text-[11px] font-medium text-amber-900">
                          Key
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-stone-600">{item.definition}</p>
                    <p className="mt-1 text-xs text-stone-400">{item.source}</p>
                  </div>

                  <div className="flex shrink-0 gap-1.5">
                    {(
                      [
                        { id: 'known', label: 'Known', icon: CheckCircle2 },
                        { id: 'lookup', label: 'Look up', icon: AlertCircle },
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
                          className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? 'border-stone-900 bg-stone-900 text-white'
                              : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {btn.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="font-serif text-xl font-semibold text-stone-900">
              Place in Context
            </h2>
            <p className="mt-1 text-sm text-stone-500">
              How this paper connects to your library and the wider field.
            </p>

            {/* Clean Two-Ring Diagram */}
            <div className="mt-6 flex justify-center rounded-xl bg-[#F8F7F4] p-4">
              <svg
                viewBox="0 0 420 170"
                className="h-36 w-full max-w-md"
                role="img"
                aria-label="Two-Ring Context Diagram"
              >
                <ellipse
                  cx="210"
                  cy="85"
                  rx="190"
                  ry="74"
                  fill="none"
                  stroke="#D6D3CD"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
                <text x="210" y="24" textAnchor="middle" className="fill-stone-400 text-[10px] font-medium">
                  The Field · {pass1.outerRingReferences.length} refs · {pass1.outerRingCitedBy.length} citing
                </text>
                <ellipse
                  cx="210"
                  cy="85"
                  rx="116"
                  ry="46"
                  fill="#F0FDF4"
                  stroke="#86EFAC"
                  strokeWidth="1.5"
                />
                <text x="210" y="53" textAnchor="middle" className="fill-emerald-800 text-[10px] font-medium">
                  Your Library ({pass1.innerRing.length})
                </text>
                <rect x="150" y="69" width="120" height="32" rx="16" fill="#1F1E1C" />
                <text x="210" y="89" textAnchor="middle" className="fill-white text-[11px] font-medium">
                  This Paper
                </text>
              </svg>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              <div>
                <h3 className="text-xs font-semibold tracking-wide text-emerald-800 uppercase">
                  In Your Library
                </h3>
                <ul className="mt-3 space-y-2.5 text-sm">
                  {pass1.innerRing.length === 0 ? (
                    <li className="text-stone-400">No linked papers in your library yet.</li>
                  ) : (
                    pass1.innerRing.map((p) => (
                      <li key={p.id} className="rounded-xl bg-emerald-50/50 p-3">
                        <p className="font-medium text-stone-900">
                          {p.title} ({p.year})
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-stone-600">{p.relation}</p>
                      </li>
                    ))
                  )}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold tracking-wide text-stone-500 uppercase">
                  Key References
                </h3>
                <ul className="mt-3 space-y-2.5 text-sm">
                  {pass1.outerRingReferences.map((p) => (
                    <li key={p.id} className="rounded-xl bg-[#F8F7F4] p-3">
                      <p className="font-medium text-stone-900">
                        {p.title} ({p.year})
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-stone-600">{p.relation}</p>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold tracking-wide text-stone-500 uppercase">
                  Cited By
                </h3>
                <ul className="mt-3 space-y-2.5 text-sm">
                  {pass1.outerRingCitedBy.map((p) => (
                    <li key={p.id} className="rounded-xl bg-[#F8F7F4] p-3">
                      <p className="font-medium text-stone-900">
                        {p.title} ({p.year})
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-stone-600">{p.relation}</p>
                    </li>
                  ))}
                </ul>
              </div>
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
                  Quoted directly from the paper with section locations.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setHlFilter('all')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    hlFilter === 'all'
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  All ({pass1.highlights.length})
                </button>
                {(Object.keys(HIGHLIGHT_META) as HighlightCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setHlFilter(cat)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                      hlFilter === cat
                        ? 'bg-stone-900 text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full ${HIGHLIGHT_META[cat].dot}`} />
                    {HIGHLIGHT_META[cat].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {filteredHighlights.map((hl) => {
                const meta = HIGHLIGHT_META[hl.category] ?? HIGHLIGHT_META.claim;
                return (
                  <blockquote
                    key={hl.id}
                    className={`rounded-xl border border-stone-200/70 border-l-4 p-5 ${meta.border} ${meta.bg}`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-semibold ${meta.text}`}>{meta.label}</span>
                      <span className="font-mono text-stone-500">{hl.section}</span>
                    </div>
                    <p className="mt-2 font-serif text-[15px] leading-relaxed text-stone-900">
                      &ldquo;{hl.quote}&rdquo;
                    </p>
                  </blockquote>
                );
              })}
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <h2 className="font-serif text-xl font-semibold text-stone-900">
              Five Cs &amp; Decision
            </h2>
            <p className="mt-1 text-sm text-stone-500">
              Edit any line, then decide whether to stop here or continue to Pass 2.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              {(
                [
                  ['category', 'Category'],
                  ['context', 'Context'],
                  ['correctness', 'Correctness'],
                  ['contributions', 'Contributions'],
                  ['clarity', 'Clarity'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="rounded-xl bg-[#F8F7F4] p-4">
                  <label className="block text-xs font-semibold tracking-wide text-stone-500 uppercase">
                    {label}
                  </label>
                  <textarea
                    rows={3}
                    value={pass1.fiveCs[key]}
                    onChange={(e) => updateFiveC(key, e.target.value)}
                    className="mt-2 w-full resize-none rounded-lg border border-stone-200 bg-white p-2.5 text-sm leading-relaxed text-stone-800 focus:border-stone-900 focus:outline-none"
                  />
                </div>
              ))}

              <div className="rounded-xl border border-stone-200 bg-white p-4">
                <h3 className="text-xs font-semibold tracking-wide text-stone-500 uppercase">
                  Pass 2 Reading Plan
                </h3>
                <ul className="mt-2.5 space-y-2 text-sm text-stone-700">
                  {pass1.readingPlan.questions.map((q, idx) => (
                    <li key={idx}>
                      <span className="font-mono text-xs font-semibold text-stone-400">Q:</span> {q}
                    </li>
                  ))}
                  {pass1.readingPlan.lookups.map((l, idx) => (
                    <li key={`l-${idx}`} className="text-stone-600">
                      <span className="font-mono text-xs font-semibold text-amber-700">Look up:</span>{' '}
                      {l}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Calm Step Navigation Footer */}
        <div className="mt-8 flex items-center justify-between border-t border-stone-100 pt-5">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((step - 1) as Pass1Step)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
          ) : (
            <span />
          )}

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
