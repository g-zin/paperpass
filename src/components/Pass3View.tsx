'use client';

import React, { useState } from 'react';
import {
  Lightbulb,
  Check,
  X,
  Plus,
  Copy,
  Printer,
  Download,
  Loader2,
  Save,
  ArrowRight,
  ArrowLeft,
  GitBranch,
  FileText,
  Sparkles,
} from 'lucide-react';
import { PaperDocument, Pass3Data, ProviderConfig } from '@/lib/types';
import { formatSectionRefs } from '@/lib/text-format';

interface Pass3ViewProps {
  paper: PaperDocument;
  pass3: Pass3Data;
  libraryTitles: string[];
  pass2Summary: string;
  providerConfig: ProviderConfig;
  onUpdatePass3: (next: Pass3Data) => void;
  onSaveToLibrary: () => void;
  onExportNuggetsMarkdown: () => void;
  savedNotice: boolean;
}

type Pass3Step = 1 | 2 | 3;

const PASS3_STEPS: Array<{ id: Pass3Step; title: string; short: string }> = [
  { id: 1, title: 'Rebuild & Diff', short: 'Outline or GitHub repo' },
  { id: 2, title: 'Insights & Links', short: 'Nuggets & open problems' },
  { id: 3, title: 'Handout', short: 'Share & save to library' },
];

export function Pass3View({
  paper,
  pass3,
  libraryTitles,
  pass2Summary,
  providerConfig,
  onUpdatePass3,
  onSaveToLibrary,
  onExportNuggetsMarkdown,
  savedNotice,
}: Pass3ViewProps) {
  const [step, setStep] = useState<Pass3Step>(1);
  const [rebuildMode, setRebuildMode] = useState<'outline' | 'github'>('outline');
  const [githubUrl, setGithubUrl] = useState('');
  const [hintQuery, setHintQuery] = useState('');
  const [loadingHint, setLoadingHint] = useState(false);
  const [loadingDiff, setLoadingDiff] = useState(false);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [loadingHandout, setLoadingHandout] = useState(false);
  const [copiedHandout, setCopiedHandout] = useState(false);
  const [newNuggetTitle, setNewNuggetTitle] = useState('');
  const [newNuggetQuote, setNewNuggetQuote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleRequestHint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hintQuery.trim() || loadingHint) return;
    setLoadingHint(true);
    setError(null);
    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pass3_hint',
          config: providerConfig,
          paperText: paper.rawText,
          question: hintQuery.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to get hint');
      onUpdatePass3({
        ...pass3,
        hintHistory: [
          ...pass3.hintHistory,
          { id: `h-${Date.now()}`, question: hintQuery.trim(), hint: data.hint },
        ],
      });
      setHintQuery('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hint failed');
    } finally {
      setLoadingHint(false);
    }
  };

  const handleCompareRebuild = async () => {
    const combined =
      rebuildMode === 'github' && githubUrl.trim()
        ? `GitHub Repo / Implementation Link: ${githubUrl.trim()}\n\n${pass3.rebuildNotes}`
        : pass3.rebuildNotes;

    if (!combined.trim()) return;
    setLoadingDiff(true);
    setError(null);
    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pass3_rebuild_diff',
          config: providerConfig,
          paperText: paper.rawText,
          reconstruction: combined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Comparison failed');
      onUpdatePass3({
        ...pass3,
        rebuildDiff: {
          leftOut: data.leftOut || [],
          added: data.added || [],
          notChallenged: data.notChallenged || [],
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison failed');
    } finally {
      setLoadingDiff(false);
    }
  };

  const handleAddNugget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNuggetTitle.trim()) return;
    const firstAuthor = paper.authors.split(',')[0].trim();
    const shortCite = `[[${firstAuthor} ${paper.year}]]`;
    onUpdatePass3({
      ...pass3,
      nuggets: [
        ...pass3.nuggets,
        {
          id: `nug-${Date.now()}`,
          title: newNuggetTitle.trim(),
          quote: newNuggetQuote.trim() || 'Reader note from Pass 3.',
          sourceRef: shortCite,
          synthesis: 'Added by reader.',
          status: 'kept',
        },
      ],
    });
    setNewNuggetTitle('');
    setNewNuggetQuote('');
  };

  const handleGenerateInsights = async () => {
    if (loadingInsights) return;
    setLoadingInsights(true);
    setError(null);
    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pass3_insights',
          config: providerConfig,
          paperTitle: paper.title,
          paperText: paper.rawText,
          reconstruction: pass3.rebuildNotes,
          libraryTitles,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to draft insights');
      onUpdatePass3({
        ...pass3,
        nuggets: Array.isArray(data.nuggets) ? data.nuggets : pass3.nuggets,
        links: Array.isArray(data.links) ? data.links : pass3.links,
        openProblems: Array.isArray(data.openProblems) ? data.openProblems : pass3.openProblems,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to draft insights');
    } finally {
      setLoadingInsights(false);
    }
  };

  const handleGenerateHandout = async () => {
    if (loadingHandout) return;
    setLoadingHandout(true);
    setError(null);
    try {
      const keptNuggets = pass3.nuggets
        .filter((n) => n.status === 'kept')
        .map((n) => `- ${n.title}: "${n.quote}" (${n.sourceRef})`)
        .join('\n');
      const keptProblems = pass3.openProblems
        .filter((o) => o.kept)
        .map((o) => `- ${o.problem} (${o.sourceNugget})`)
        .join('\n');

      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pass3_handout',
          config: providerConfig,
          paperTitle: paper.title,
          paperText: paper.rawText,
          summary: pass2Summary,
          nuggetsText: keptNuggets,
          openProblemsText: keptProblems,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to draft handout');
      if (typeof data.handoutMarkdown === 'string') {
        onUpdatePass3({ ...pass3, handoutMarkdown: data.handoutMarkdown });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to draft handout');
    } finally {
      setLoadingHandout(false);
    }
  };

  const handleCopyHandout = async () => {
    try {
      await navigator.clipboard.writeText(pass3.handoutMarkdown);
      setCopiedHandout(true);
      setTimeout(() => setCopiedHandout(false), 2000);
    } catch {
      // ignore clipboard errors in restricted environments
    }
  };

  return (
    <div className="space-y-5">
      {/* Stepper */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {PASS3_STEPS.map((s) => {
          const active = step === s.id;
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
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                    active ? 'eink-active bg-stone-900 text-white' : 'bg-stone-300/80 text-stone-700'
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

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* Focused Step Card */}
      <section className="eink-card rounded-2xl border border-stone-200/80 bg-white p-6 shadow-xs sm:p-8">
        {step === 1 && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-serif text-xl font-semibold text-stone-900">
                    Your Reconstruction
                  </h2>
                  {/* Conceptual Outline vs GitHub Repo Link */}
                  <div className="flex rounded-lg bg-stone-100 p-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setRebuildMode('outline')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                        rebuildMode === 'outline'
                          ? 'bg-white text-stone-900 shadow-xs'
                          : 'text-stone-600'
                      }`}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Think-Through
                    </button>
                    <button
                      type="button"
                      onClick={() => setRebuildMode('github')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                        rebuildMode === 'github'
                          ? 'bg-white text-stone-900 shadow-xs'
                          : 'text-stone-600'
                      }`}
                    >
                      <GitBranch className="h-3.5 w-3.5" />
                      GitHub Repo Link
                    </button>
                  </div>
                </div>

                <p className="mt-1 text-sm text-stone-500">
                  {rebuildMode === 'outline'
                    ? 'You don’t need to write full code here—just sketch the core idea, steps, or derivation from memory.'
                    : 'Built a toy implementation in your IDE or coding agent? Paste the GitHub link and a short summary of what you built.'}
                </p>

                {rebuildMode === 'github' && (
                  <div className="mt-3">
                    <input
                      type="url"
                      value={githubUrl}
                      onChange={(e) => setGithubUrl(e.target.value)}
                      placeholder="https://github.com/your-name/mini-transformer"
                      className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 font-mono text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
                    />
                  </div>
                )}

                <textarea
                  rows={6}
                  value={pass3.rebuildNotes}
                  onChange={(e) => onUpdatePass3({ ...pass3, rebuildNotes: e.target.value })}
                  placeholder={
                    rebuildMode === 'outline'
                      ? 'Sketch the paper’s core mechanism, claims, and assumptions from memory...'
                      : 'Summarize what your implementation covers, any simplifications you made, and what you tested...'
                  }
                  className="mt-3 w-full rounded-xl border border-stone-200 p-4 text-sm leading-relaxed text-stone-900 focus:border-stone-900 focus:outline-none"
                />

                <button
                  type="button"
                  onClick={handleCompareRebuild}
                  disabled={
                    loadingDiff ||
                    (!pass3.rebuildNotes.trim() && (rebuildMode !== 'github' || !githubUrl.trim()))
                  }
                  className="mt-3 inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-50"
                >
                  {loadingDiff && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Compare Against Paper
                </button>
              </div>

              <div className="rounded-xl bg-[#F8F7F4] p-5 lg:col-span-5">
                <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-stone-600 uppercase">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                  Stuck? Hint Only (No Spoilers)
                </div>
                <div className="mt-3 max-h-40 space-y-2.5 overflow-y-auto text-sm">
                  {pass3.hintHistory.map((h) => (
                    <div key={h.id} className="rounded-lg bg-white p-3">
                      <p className="text-xs font-medium text-stone-500">{h.question}</p>
                      <p className="mt-1 text-stone-800">{h.hint}</p>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleRequestHint} className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={hintQuery}
                    onChange={(e) => setHintQuery(e.target.value)}
                    placeholder="Ask for a hint..."
                    className="flex-1 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs focus:border-stone-900 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loadingHint || !hintQuery.trim()}
                    className="rounded-lg bg-stone-900 px-3 py-2 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-50"
                  >
                    {loadingHint ? '...' : 'Hint'}
                  </button>
                </form>
              </div>
            </div>

            {pass3.rebuildDiff && (
              <div className="grid grid-cols-1 gap-4 border-t border-stone-100 pt-6 md:grid-cols-3">
                <div className="rounded-xl border border-rose-200/70 bg-rose-50/60 p-4">
                  <h3 className="text-xs font-semibold tracking-wide text-rose-800 uppercase">
                    Left Out
                  </h3>
                  <ul className="mt-2.5 space-y-2 text-sm text-stone-800">
                    {pass3.rebuildDiff.leftOut.map((item, i) => (
                      <li key={i}>• {formatSectionRefs(item)}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-blue-200/70 bg-blue-50/60 p-4">
                  <h3 className="text-xs font-semibold tracking-wide text-blue-800 uppercase">
                    Added (Not in Paper)
                  </h3>
                  <ul className="mt-2.5 space-y-2 text-sm text-stone-800">
                    {pass3.rebuildDiff.added.map((item, i) => (
                      <li key={i}>• {formatSectionRefs(item)}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-amber-200/70 bg-amber-50/70 p-4">
                  <h3 className="text-xs font-semibold tracking-wide text-amber-800 uppercase">
                    Unchallenged Assumptions
                  </h3>
                  <ul className="mt-2.5 space-y-2 text-sm text-stone-800">
                    {pass3.rebuildDiff.notChallenged.map((item, i) => (
                      <li key={i}>• {formatSectionRefs(item)}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
              <p className="text-sm text-stone-500">
                Keep nuggets worth remembering, verify links to your library, and pick open problems.
              </p>
              <button
                type="button"
                onClick={handleGenerateInsights}
                disabled={loadingInsights}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-60"
              >
                {loadingInsights ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Draft Nuggets, Links &amp; Open Problems
              </button>
            </div>
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
              <div>
                <h2 className="font-serif text-xl font-semibold text-stone-900">
                  Insights Worth Remembering
                </h2>
                <div className="mt-4 space-y-3">
                  {pass3.nuggets.map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-xl border p-4 ${
                        n.status === 'dropped'
                          ? 'border-stone-200 bg-stone-50 opacity-50'
                          : n.status === 'kept'
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : 'border-stone-200 bg-[#F8F7F4]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-stone-900">{n.title}</h3>
                          <p className="font-mono text-[11px] text-stone-400">
                            {formatSectionRefs(n.sourceRef)}
                          </p>
                        </div>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdatePass3({
                                ...pass3,
                                nuggets: pass3.nuggets.map((x) =>
                                  x.id === n.id ? { ...x, status: 'kept' } : x
                                ),
                              })
                            }
                            className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                              n.status === 'kept'
                                ? 'bg-emerald-600 text-white'
                                : 'border border-stone-200 bg-white text-stone-600'
                            }`}
                          >
                            Keep
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdatePass3({
                                ...pass3,
                                nuggets: pass3.nuggets.map((x) =>
                                  x.id === n.id ? { ...x, status: 'dropped' } : x
                                ),
                              })
                            }
                            className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                              n.status === 'dropped'
                                ? 'bg-slate-600 text-white'
                                : 'border border-stone-200 bg-white text-stone-600'
                            }`}
                          >
                            Drop
                          </button>
                        </div>
                      </div>
                      <p className="mt-2 font-serif text-sm italic text-stone-600">
                        &ldquo;{n.quote}&rdquo;
                      </p>
                      <p className="mt-1.5 text-xs text-stone-600">{n.synthesis}</p>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddNugget} className="mt-4 space-y-2 rounded-xl bg-[#F8F7F4] p-3.5">
                  <input
                    type="text"
                    value={newNuggetTitle}
                    onChange={(e) => setNewNuggetTitle(e.target.value)}
                    placeholder="Add a claim worth remembering or method worth borrowing..."
                    className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs focus:border-stone-900 focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newNuggetQuote}
                      onChange={(e) => setNewNuggetQuote(e.target.value)}
                      placeholder="Optional quote"
                      className="flex-1 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs focus:border-stone-900 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!newNuggetTitle.trim()}
                      className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                </form>
              </div>

              <div>
                <h2 className="font-serif text-xl font-semibold text-stone-900">
                  Links &amp; Open Problems
                </h2>
                <div className="mt-4 space-y-3">
                  {pass3.links.map((lnk) => (
                    <div
                      key={lnk.id}
                      className={`rounded-xl border p-4 text-sm ${
                        lnk.status === 'rejected'
                          ? 'border-stone-200 bg-stone-50 opacity-50'
                          : lnk.status === 'accepted'
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : 'border-stone-200 bg-[#F8F7F4]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold text-blue-700 uppercase">
                            {lnk.relation}
                          </span>
                          <p className="font-medium text-stone-900">
                            {lnk.nuggetTitle} → {lnk.targetTitle}
                          </p>
                        </div>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            aria-label="Accept link"
                            onClick={() =>
                              onUpdatePass3({
                                ...pass3,
                                links: pass3.links.map((x) =>
                                  x.id === lnk.id ? { ...x, status: 'accepted' } : x
                                ),
                              })
                            }
                            className={`rounded-md p-1 ${
                              lnk.status === 'accepted'
                                ? 'bg-emerald-600 text-white'
                                : 'border border-stone-200 bg-white text-stone-600'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Reject link"
                            onClick={() =>
                              onUpdatePass3({
                                ...pass3,
                                links: pass3.links.map((x) =>
                                  x.id === lnk.id ? { ...x, status: 'rejected' } : x
                                ),
                              })
                            }
                            className={`rounded-md p-1 ${
                              lnk.status === 'rejected'
                                ? 'bg-rose-600 text-white'
                                : 'border border-stone-200 bg-white text-stone-600'
                            }`}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-1.5 text-xs text-stone-600">{lnk.explanation}</p>
                      {lnk.quoteBothSides && (
                        <p className="mt-2 border-l-2 border-stone-300 pl-2.5 font-serif text-xs italic text-stone-500">
                          {lnk.quoteBothSides}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <h3 className="mt-6 text-xs font-semibold tracking-wide text-stone-500 uppercase">
                  Gaps Worth Filling (Open Problems)
                </h3>
                <div className="mt-3 space-y-2">
                  {pass3.openProblems.map((op) => (
                    <label
                      key={op.id}
                      className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-[#F8F7F4] p-3.5 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={op.kept}
                        onChange={() =>
                          onUpdatePass3({
                            ...pass3,
                            openProblems: pass3.openProblems.map((x) =>
                              x.id === op.id ? { ...x, kept: !x.kept } : x
                            ),
                          })
                        }
                        className="mt-1 h-4 w-4 rounded border-stone-300"
                      />
                      <div>
                        <p className="font-medium text-stone-900">{op.problem}</p>
                        <p className="mt-0.5 text-xs text-stone-500">{op.whyItMatters}</p>
                        {op.sourceNugget && (
                          <p className="mt-1 font-mono text-[10px] text-stone-400">
                            From: {op.sourceNugget}
                          </p>
                        )}
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-xl font-semibold text-stone-900">
                  One-Page Reading-Group Handout
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  Edit, copy Markdown, or print straight to PDF.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleGenerateHandout}
                  disabled={loadingHandout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:border-stone-300 disabled:opacity-60"
                >
                  {loadingHandout ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Draft with AI
                </button>
                <button
                  type="button"
                  onClick={handleCopyHandout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:border-stone-300"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedHandout ? 'Copied!' : 'Copy Markdown'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / PDF
                </button>
              </div>
            </div>

            <textarea
              rows={16}
              aria-label="Reading-group handout markdown"
              value={pass3.handoutMarkdown}
              onChange={(e) => onUpdatePass3({ ...pass3, handoutMarkdown: e.target.value })}
              className="no-print mt-5 w-full rounded-xl border border-stone-200 bg-[#F8F7F4] p-4 font-mono text-xs leading-relaxed text-stone-800 focus:border-stone-900 focus:outline-none"
            />
            <div className="hidden whitespace-pre-wrap font-serif text-sm leading-relaxed text-black print:block">
              {pass3.handoutMarkdown}
            </div>
          </div>
        )}

        {/* Step Footer */}
        <div className="mt-8 flex items-center justify-between border-t border-stone-100 pt-5">
          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((step - 1) as Pass3Step)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={onExportNuggetsMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-stone-500 hover:bg-stone-100 hover:text-stone-800"
            >
              <Download className="h-3.5 w-3.5" />
              Nuggets .md
            </button>
          </div>

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((step + 1) as Pass3Step)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800"
            >
              Next: {PASS3_STEPS[step].title}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSaveToLibrary}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              <Save className="h-3.5 w-3.5" />
              {savedNotice ? 'Saved to Library!' : 'Save Paper to Library'}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
