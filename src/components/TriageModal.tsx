'use client';

import React, { useState } from 'react';
import { X, ListFilter, Sparkles, Compass, Loader2, ArrowLeft } from 'lucide-react';
import { ProviderConfig, TriageResult } from '@/lib/types';
import { DEMO_TRIAGE } from '@/lib/demo-data';

interface TriageModalProps {
  open: boolean;
  providerConfig: ProviderConfig;
  onClose: () => void;
}

const SAMPLE_PAPERS = `PaperTrail: Claim-Evidence Interface for Scholarly Q&A (CHI 2026)
LLM-Based In-Situ Thought Exchanges for Critical Paper Reading (IUI 2026)
The Semantic Reader Project (CACM 2024)
The Impact of Generative AI on Critical Thinking (CHI 2025)
FlashAttention-3: Fast Attention with Asynchrony
AlphaFold 3: Biomolecular Interactions`;

export function TriageModal({ open, providerConfig, onClose }: TriageModalProps) {
  const [view, setView] = useState<'input' | 'results'>('input');
  const [papersList, setPapersList] = useState('');
  const [interests, setInterests] = useState('AI-assisted reading, LLM agents, E-Ink workflows');
  const [result, setResult] = useState<TriageResult>(DEMO_TRIAGE);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleRunTriage = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'triage',
          config: providerConfig,
          papersList: papersList || SAMPLE_PAPERS,
          interests,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ranked) {
        setResult(data);
        setView('results');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/40 p-4 backdrop-blur-xs"
    >
      <div className="eink-card max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-stone-100 pb-4">
          <div className="flex items-center gap-2.5">
            <ListFilter className="h-5 w-5 text-stone-800" />
            <div>
              <h2 className="font-serif text-xl font-semibold text-stone-900">
                Paper Triage
              </h2>
              <p className="text-xs text-stone-500">
                Have 20+ conference papers? Pick the best ones to read first—plus 5 wildcards outside your bubble.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            aria-label="Close triage modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {view === 'input' ? (
          <form onSubmit={handleRunTriage} className="mt-5 space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-stone-700">
                  1. Paste paper titles (one per line)
                </label>
                <button
                  type="button"
                  onClick={() => setPapersList(SAMPLE_PAPERS)}
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  Load sample list
                </button>
              </div>
              <textarea
                rows={5}
                value={papersList}
                onChange={(e) => setPapersList(e.target.value)}
                placeholder="Paste titles from a conference program or arXiv feed..."
                className="mt-1.5 w-full rounded-xl border border-stone-200 p-3 text-sm text-stone-900 focus:border-stone-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700">
                2. What topics are you focused on right now?
              </label>
              <input
                type="text"
                value={interests}
                onChange={(e) => setInterests(e.target.value)}
                placeholder="e.g. LLM agents, systems efficiency, computer vision"
                className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm text-stone-900 focus:border-stone-900 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setView('results')}
                className="text-xs font-medium text-stone-500 hover:text-stone-800"
              >
                View sample results →
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                Rank My List
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-5 space-y-6">
            <button
              type="button"
              onClick={() => setView('input')}
              className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 hover:text-stone-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Edit paper list
            </button>

            <div>
              <h3 className="text-xs font-semibold tracking-wide text-emerald-700 uppercase">
                Read First · Top Matches
              </h3>
              <div className="mt-2.5 space-y-2.5">
                {result.ranked.map((item, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3.5 text-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium text-stone-900">{item.title}</p>
                      <span className="shrink-0 rounded-md bg-emerald-600 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                        {item.score}%
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-stone-600">{item.reason}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-amber-800 uppercase">
                <Compass className="h-3.5 w-3.5" />
                5 Wildcard Outliers (Avoid Echo Chamber)
              </h3>
              <div className="mt-2.5 space-y-2">
                {result.outliers.map((item, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-amber-200/70 bg-amber-50/50 p-3.5 text-sm"
                  >
                    <p className="font-medium text-stone-900">{item.title}</p>
                    <p className="mt-1 text-xs text-stone-600">{item.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
