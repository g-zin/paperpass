'use client';

import React, { useState } from 'react';
import {
  Hammer,
  Lightbulb,
  Gem,
  Link2,
  HelpCircle,
  Share2,
  Check,
  X,
  Plus,
  Copy,
  Printer,
  Download,
  Loader2,
  Save,
} from 'lucide-react';
import { PaperDocument, Pass3Data, ProviderConfig } from '@/lib/types';

interface Pass3ViewProps {
  paper: PaperDocument;
  pass3: Pass3Data;
  providerConfig: ProviderConfig;
  onUpdatePass3: (next: Pass3Data) => void;
  onSaveToLibrary: () => void;
  onExportNuggetsMarkdown: () => void;
  savedNotice: boolean;
}

export function Pass3View({
  paper,
  pass3,
  providerConfig,
  onUpdatePass3,
  onSaveToLibrary,
  onExportNuggetsMarkdown,
  savedNotice,
}: Pass3ViewProps) {
  const [hintQuery, setHintQuery] = useState('');
  const [loadingHint, setLoadingHint] = useState(false);
  const [loadingDiff, setLoadingDiff] = useState(false);
  const [copiedHandout, setCopiedHandout] = useState(false);
  const [newNuggetTitle, setNewNuggetTitle] = useState('');
  const [newNuggetQuote, setNewNuggetQuote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleRequestHint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hintQuery.trim()) return;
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
    if (!pass3.rebuildNotes.trim()) return;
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
          reconstruction: pass3.rebuildNotes,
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
    onUpdatePass3({
      ...pass3,
      nuggets: [
        ...pass3.nuggets,
        {
          id: `nug-${Date.now()}`,
          title: newNuggetTitle.trim(),
          quote: newNuggetQuote.trim() || 'Reader observation from Pass 3 rebuild.',
          sourceRef: `[[${paper.title}]]`,
          synthesis: 'Added by reader during Pass 3.',
          status: 'kept',
        },
      ],
    });
    setNewNuggetTitle('');
    setNewNuggetQuote('');
  };

  const handleCopyHandout = async () => {
    await navigator.clipboard.writeText(pass3.handoutMarkdown);
    setCopiedHandout(true);
    setTimeout(() => setCopiedHandout(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="eink-card rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="rounded-full bg-stone-900 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              PASS 3 · DIVERGE (VIRTUAL RE-IMPLEMENTATION &amp; ONTOLOGY)
            </span>
            <h1 className="mt-2 font-serif text-2xl font-bold text-stone-950">
              Rebuild From Scratch &amp; Grow Your Research Ontology
            </h1>
            <p className="mt-1 text-xs text-stone-600">
              Nuggets, verified links, and open problems accumulate into your inner-ring library—closing the Figure 1 loop for the next paper you read.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onExportNuggetsMarkdown}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100"
            >
              <Download className="h-3.5 w-3.5" />
              Export Nuggets .md
            </button>
            <button
              type="button"
              onClick={onSaveToLibrary}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Save className="h-3.5 w-3.5" />
              {savedNotice ? 'Saved to Inner Ring!' : 'Save Paper to Library'}
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Step 1: Rebuild + Hint-Only Coach */}
      <section className="eink-card rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <Hammer className="h-4 w-4 text-stone-700" />
          <h2 className="font-serif text-lg font-bold text-stone-900">
            Step 1 · Virtual Re-Implementation &amp; Gap Diff
          </h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Blank-page reconstruction */}
          <div className="lg:col-span-7">
            <label className="block text-xs font-semibold text-stone-700">
              Your Blank-Page Reconstruction (re-derive key ideas without looking)
            </label>
            <textarea
              rows={5}
              value={pass3.rebuildNotes}
              onChange={(e) => onUpdatePass3({ ...pass3, rebuildNotes: e.target.value })}
              placeholder="Write out the paper's architecture, proof outline, or argument from memory..."
              className="mt-1.5 w-full rounded-xl border border-stone-300 p-3 text-xs leading-relaxed text-stone-900 focus:border-stone-900 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCompareRebuild}
              disabled={loadingDiff || !pass3.rebuildNotes.trim()}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-50"
            >
              {loadingDiff ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Hammer className="h-3.5 w-3.5" />}
              Compare Reconstruction Against Paper
            </button>
          </div>

          {/* Hint-only Coach */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 lg:col-span-5">
            <div className="flex items-center gap-1.5">
              <Lightbulb className="h-4 w-4 text-amber-700" />
              <h3 className="text-xs font-bold text-amber-950 uppercase">
                Stuck? Hint-Only Coach (Never Spoils)
              </h3>
            </div>
            <div className="mt-2.5 max-h-36 space-y-2 overflow-y-auto text-xs">
              {pass3.hintHistory.map((h) => (
                <div key={h.id} className="rounded-lg border border-amber-200 bg-white p-2.5">
                  <p className="font-semibold text-stone-700">You: {h.question}</p>
                  <p className="mt-1 text-amber-950">
                    <strong>Hint:</strong> {h.hint}
                  </p>
                </div>
              ))}
            </div>
            <form onSubmit={handleRequestHint} className="mt-3 flex gap-1.5">
              <input
                type="text"
                value={hintQuery}
                onChange={(e) => setHintQuery(e.target.value)}
                placeholder="Where are you stuck?"
                className="flex-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs focus:border-stone-900 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loadingHint || !hintQuery.trim()}
                className="rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
              >
                {loadingHint ? '...' : 'Hint'}
              </button>
            </form>
          </div>
        </div>

        {/* 3-Column Rebuild Diff */}
        {pass3.rebuildDiff && (
          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3.5">
              <h3 className="text-[11px] font-bold tracking-wide text-rose-900 uppercase">
                Left Out
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs text-rose-950">
                {pass3.rebuildDiff.leftOut.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5">
              <h3 className="text-[11px] font-bold tracking-wide text-blue-900 uppercase">
                Added (Not in Paper)
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs text-blue-950">
                {pass3.rebuildDiff.added.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
              <h3 className="text-[11px] font-bold tracking-wide text-amber-900 uppercase">
                Assumptions Not Challenged
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs text-amber-950">
                {pass3.rebuildDiff.notChallenged.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      {/* Step 2: Atomic Nuggets + Step 3: Verified Links */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Nuggets */}
        <section className="eink-card rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <Gem className="h-4 w-4 text-stone-700" />
            <h2 className="font-serif text-lg font-bold text-stone-900">
              Step 2 · Atomic Nuggets
            </h2>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            Keep, drop, or add atomic notes—each tied verbatim to its source.
          </p>

          <div className="mt-4 space-y-3">
            {pass3.nuggets.map((n) => (
              <div
                key={n.id}
                className={`rounded-xl border p-3.5 text-xs ${
                  n.status === 'dropped'
                    ? 'border-stone-200 bg-stone-50 opacity-50'
                    : n.status === 'kept'
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : 'border-stone-200 bg-stone-50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-stone-900">{n.title}</h3>
                    <p className="font-mono text-[10px] text-stone-500">{n.sourceRef}</p>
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
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        n.status === 'kept'
                          ? 'bg-emerald-700 text-white'
                          : 'border border-stone-300 bg-white text-stone-700'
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
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        n.status === 'dropped'
                          ? 'bg-stone-700 text-white'
                          : 'border border-stone-300 bg-white text-stone-700'
                      }`}
                    >
                      Drop
                    </button>
                  </div>
                </div>
                <p className="mt-2 font-serif italic text-stone-700">&ldquo;{n.quote}&rdquo;</p>
                <p className="mt-1.5 text-stone-600">{n.synthesis}</p>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddNugget} className="mt-4 space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-3">
            <input
              type="text"
              value={newNuggetTitle}
              onChange={(e) => setNewNuggetTitle(e.target.value)}
              placeholder="Add your own nugget title..."
              className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs focus:border-stone-900 focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={newNuggetQuote}
                onChange={(e) => setNewNuggetQuote(e.target.value)}
                placeholder="Optional supporting quote or observation..."
                className="flex-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs focus:border-stone-900 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
          </form>
        </section>

        {/* Verified Links */}
        <section className="eink-card rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-stone-700" />
            <h2 className="font-serif text-lg font-bold text-stone-900">
              Step 3 · Verified Links (Accept / Reject)
            </h2>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            Accept a link to your projects or library only after checking both quotes.
          </p>

          <div className="mt-4 space-y-3">
            {pass3.links.map((lnk) => (
              <div
                key={lnk.id}
                className={`rounded-xl border p-3.5 text-xs ${
                  lnk.status === 'rejected'
                    ? 'border-stone-200 bg-stone-50 opacity-50'
                    : lnk.status === 'accepted'
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : 'border-stone-200 bg-stone-50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-900 uppercase">
                      {lnk.relation}
                    </span>
                    <p className="mt-1 font-bold text-stone-900">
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
                      className={`rounded p-1 ${
                        lnk.status === 'accepted'
                          ? 'bg-emerald-700 text-white'
                          : 'border border-stone-300 bg-white text-stone-700'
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
                      className={`rounded p-1 ${
                        lnk.status === 'rejected'
                          ? 'bg-rose-700 text-white'
                          : 'border border-stone-300 bg-white text-stone-700'
                      }`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="mt-1.5 text-stone-700">{lnk.explanation}</p>
                <p className="mt-1 font-serif text-[11px] italic text-stone-500">
                  {lnk.quoteBothSides}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Step 4: Open Problems + Step 5: Reading-Group Handout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Open Problems */}
        <section className="eink-card rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-stone-700" />
            <h2 className="font-serif text-lg font-bold text-stone-900">
              Step 4 · Open Problems
            </h2>
          </div>
          <div className="mt-4 space-y-2.5">
            {pass3.openProblems.map((op) => (
              <label
                key={op.id}
                className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs"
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
                  className="mt-1 h-4 w-4 rounded border-stone-400"
                />
                <div>
                  <p className="font-bold text-stone-900">{op.problem}</p>
                  <p className="mt-0.5 text-stone-600">{op.whyItMatters}</p>
                  <p className="mt-1 font-mono text-[10px] text-stone-500">
                    From: {op.sourceNugget}
                  </p>
                </div>
              </label>
            ))}
          </div>
        </section>

        {/* Dissemination: Reading-Group Handout */}
        <section className="eink-card rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Share2 className="h-4 w-4 text-stone-700" />
              <h2 className="font-serif text-lg font-bold text-stone-900">
                Step 5 · Reading-Group Handout
              </h2>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={handleCopyHandout}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-800 hover:bg-stone-100"
              >
                <Copy className="h-3 w-3" />
                {copiedHandout ? 'Copied!' : 'Copy .md'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-stone-800"
              >
                <Printer className="h-3 w-3" />
                Print / PDF
              </button>
            </div>
          </div>

          <textarea
            rows={14}
            value={pass3.handoutMarkdown}
            onChange={(e) => onUpdatePass3({ ...pass3, handoutMarkdown: e.target.value })}
            className="mt-3 w-full rounded-xl border border-stone-200 bg-stone-50 p-3 font-mono text-[11px] leading-relaxed text-stone-900 focus:border-stone-900 focus:outline-none"
          />
        </section>
      </div>
    </div>
  );
}
