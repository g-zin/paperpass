'use client';

import React, { useState } from 'react';
import { X, ListFilter, Sparkles, Compass, Loader2 } from 'lucide-react';
import { ProviderConfig, TriageResult } from '@/lib/types';
import { DEMO_TRIAGE } from '@/lib/demo-data';

interface TriageModalProps {
  open: boolean;
  providerConfig: ProviderConfig;
  onClose: () => void;
}

export function TriageModal({ open, providerConfig, onClose }: TriageModalProps) {
  const [papersList, setPapersList] = useState(
    'PaperTrail (CHI 2026)\nLLM-Based In-Situ Thought Exchanges (IUI 2026)\nThe Semantic Reader Project (CACM 2024)\nThe Impact of Generative AI on Critical Thinking (CHI 2025)\nFlashAttention-3\nAlphaFold 3'
  );
  const [interests, setInterests] = useState('AI-assisted reading, LLM agents, critical thinking, E-Ink scholarly workflows');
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
          papersList,
          interests,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ranked) {
        setResult(data);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="eink-card max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ListFilter className="h-5 w-5 text-stone-800" />
            <div>
              <h2 className="font-serif text-xl font-bold text-stone-900">
                Multi-Paper Triage (Appendix A.2)
              </h2>
              <p className="text-xs text-stone-500">
                Rank conference proceedings + surface 5 well-cited outliers to guard against the echo chamber effect.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
            aria-label="Close triage modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleRunTriage} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Conference / Feed Papers (one per line)
            </label>
            <textarea
              rows={4}
              value={papersList}
              onChange={(e) => setPapersList(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 p-2 text-xs focus:border-stone-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Your Research Interests / Library Topics
            </label>
            <textarea
              rows={4}
              value={interests}
              onChange={(e) => setInterests(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 p-2 text-xs focus:border-stone-900 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Rank Papers &amp; Find Outliers
            </button>
          </div>
        </form>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <h3 className="text-xs font-bold tracking-wide text-stone-700 uppercase">
              Top Ranked for Pass 1
            </h3>
            <div className="mt-2 space-y-2">
              {result.ranked.map((item, i) => (
                <div key={i} className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-stone-900">{item.title}</p>
                    <span className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      {item.score}
                    </span>
                  </div>
                  <p className="mt-1 text-stone-600">{item.reason}</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-amber-900 uppercase">
              <Compass className="h-3.5 w-3.5" />
              5 Outliers (Echo-Chamber Guard)
            </h3>
            <div className="mt-2 space-y-2">
              {result.outliers.map((item, i) => (
                <div key={i} className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs">
                  <p className="font-bold text-amber-950">{item.title}</p>
                  <p className="mt-1 text-amber-900">{item.reason}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
