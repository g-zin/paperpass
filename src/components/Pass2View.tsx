'use client';

import React, { useState } from 'react';
import {
  Lock,
  Unlock,
  Send,
  GitCompare,
  FileCheck2,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Download,
} from 'lucide-react';
import {
  PaperDocument,
  Pass2Data,
  ProviderConfig,
  QUESTION_LADDER,
} from '@/lib/types';

interface Pass2ViewProps {
  paper: PaperDocument;
  pass2: Pass2Data;
  providerConfig: ProviderConfig;
  onUpdatePass2: (next: Pass2Data) => void;
  onProceedToPass3: () => void;
  onExportMarkdown: () => void;
}

export function Pass2View({
  paper,
  pass2,
  providerConfig,
  onUpdatePass2,
  onProceedToPass3,
  onExportMarkdown,
}: Pass2ViewProps) {
  const [selectedSectionId, setSelectedSectionId] = useState<string>(
    pass2.activeSectionId || paper.sections[1]?.id || paper.sections[0]?.id || 'sec-1'
  );
  const [answerInput, setAnswerInput] = useState('');
  const [loadingQA, setLoadingQA] = useState(false);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeSection =
    paper.sections.find((s) => s.id === selectedSectionId) || paper.sections[0];
  const isUnlocked = activeSection ? pass2.sectionsRead.includes(activeSection.id) : false;

  const sectionMessages = pass2.qaHistory.filter((m) => m.sectionId === activeSection?.id);
  const currentLadderStep = Math.min(
    sectionMessages.filter((m) => m.role === 'ai' && m.ladderStep !== undefined).length,
    QUESTION_LADDER.length - 1
  );

  const handleConfirmSectionRead = async () => {
    if (!activeSection) return;
    setError(null);
    setLoadingQA(true);
    try {
      const nextSectionsRead = Array.from(new Set([...pass2.sectionsRead, activeSection.id]));
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pass2_question',
          config: providerConfig,
          paperText: paper.rawText,
          sectionId: activeSection.id,
          sectionLabel: activeSection.label,
          sectionTitle: activeSection.title,
          sectionReadConfirmed: true,
          ladderStep: 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate question');

      onUpdatePass2({
        ...pass2,
        sectionsRead: nextSectionsRead,
        activeSectionId: activeSection.id,
        qaHistory: [
          ...pass2.qaHistory,
          {
            id: `qa-${Date.now()}`,
            sectionId: activeSection.id,
            sectionLabel: activeSection.label,
            role: 'ai',
            content: data.question,
            ladderStep: data.ladderStep ?? 0,
          },
        ],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start Socratic question');
    } finally {
      setLoadingQA(false);
    }
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSection || !answerInput.trim()) return;
    setError(null);
    setLoadingQA(true);

    const userText = answerInput.trim();
    setAnswerInput('');

    const lastAiQ = [...sectionMessages].reverse().find((m) => m.role === 'ai');
    const userMsg = {
      id: `u-${Date.now()}`,
      sectionId: activeSection.id,
      sectionLabel: activeSection.label,
      role: 'user' as const,
      content: userText,
    };

    const withUser = { ...pass2, qaHistory: [...pass2.qaHistory, userMsg] };
    onUpdatePass2(withUser);

    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pass2_evaluate',
          config: providerConfig,
          paperText: paper.rawText,
          sectionId: activeSection.id,
          sectionLabel: activeSection.label,
          question: lastAiQ?.content || '',
          userAnswer: userText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to evaluate answer');

      onUpdatePass2({
        ...withUser,
        qaHistory: [
          ...withUser.qaHistory,
          {
            id: `a-${Date.now() + 1}`,
            sectionId: activeSection.id,
            sectionLabel: activeSection.label,
            role: 'ai',
            content: data.feedback,
            verdict: data.verdict,
            quote: data.quote,
            location: data.location,
          },
        ],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evaluation failed');
    } finally {
      setLoadingQA(false);
    }
  };

  const handleCheckSummary = async () => {
    if (!pass2.userSummary.trim()) return;
    setError(null);
    setLoadingSummary(true);
    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pass2_check_summary',
          config: providerConfig,
          paperText: paper.rawText,
          summary: pass2.userSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Summary check failed');
      onUpdatePass2({ ...pass2, checkedSummary: data.checked || [] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Summary check failed');
    } finally {
      setLoadingSummary(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="eink-card rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="rounded-full bg-stone-900 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              PASS 2 · FOCUS (SOCRATIC DIALOGUE)
            </span>
            <h1 className="mt-2 font-serif text-2xl font-bold text-stone-950">
              Read First, Then Answer — No AI Spoilers
            </h1>
            <p className="mt-1 text-xs text-stone-600">
              Per Keshav &amp; Ganjali (2026): AI never summarizes a section before you read it. Confirm each section, answer progressively deeper questions, and verify every reply against verbatim quotes.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onExportMarkdown}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100"
            >
              <Download className="h-3.5 w-3.5" />
              Obsidian Pass 2 .md
            </button>
            <button
              type="button"
              onClick={onProceedToPass3}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800"
            >
              Move to Pass 3
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Main Socratic Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Section Picker Rail */}
        <aside className="eink-card rounded-2xl border border-stone-200 bg-white p-4 shadow-xs lg:col-span-4">
          <h2 className="text-xs font-bold tracking-wide text-stone-600 uppercase">
            Paper Sections (Unlock One by One)
          </h2>
          <div className="mt-3 space-y-2">
            {paper.sections.map((sec) => {
              const read = pass2.sectionsRead.includes(sec.id);
              const selected = activeSection?.id === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setSelectedSectionId(sec.id)}
                  className={`flex w-full items-start justify-between gap-2 rounded-xl border p-3 text-left transition-all ${
                    selected
                      ? 'border-stone-900 bg-stone-900 text-white'
                      : 'border-stone-200 bg-stone-50 text-stone-800 hover:border-stone-400'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-bold">{sec.label}</span>
                      <span className="text-xs font-semibold">{sec.title}</span>
                    </div>
                    <p
                      className={`mt-1 line-clamp-2 text-[11px] ${
                        selected ? 'text-stone-300' : 'text-stone-500'
                      }`}
                    >
                      {sec.excerpt}
                    </p>
                  </div>
                  {read ? (
                    <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  ) : (
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Question Ladder Reference */}
          <div className="mt-5 rounded-xl border border-stone-200 bg-stone-50 p-3">
            <h3 className="text-[11px] font-bold tracking-wide text-stone-600 uppercase">
              Progressive Question Ladder
            </h3>
            <ol className="mt-2 space-y-1 text-xs">
              {QUESTION_LADDER.map((step, idx) => (
                <li
                  key={step}
                  className={`flex items-center gap-2 ${
                    idx === currentLadderStep && isUnlocked
                      ? 'font-bold text-stone-950'
                      : 'text-stone-500'
                  }`}
                >
                  <span className="font-mono text-[10px]">{idx + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </aside>

        {/* Socratic Dialogue Pane */}
        <section className="eink-card flex flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-8">
          <div className="flex items-center justify-between border-b border-stone-200 pb-3">
            <div>
              <span className="font-mono text-xs font-bold text-stone-500">
                {activeSection?.label}
              </span>
              <h2 className="font-serif text-lg font-bold text-stone-900">
                {activeSection?.title}
              </h2>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                isUnlocked
                  ? 'bg-emerald-100 text-emerald-900'
                  : 'bg-amber-100 text-amber-900'
              }`}
            >
              {isUnlocked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
              {isUnlocked ? 'Unlocked · Socratic Active' : 'Locked · Read Section First'}
            </span>
          </div>

          {!isUnlocked ? (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-900">
                <Lock className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-serif text-lg font-bold text-stone-900">
                Strict Non-Spoiling Guardrail Active
              </h3>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-stone-600">
                Read <strong>{activeSection?.label} ({activeSection?.title})</strong> in your PDF or on your reMarkable Paper Pro first. Once you confirm below, PaperPass will ask you one Socratic question to test understanding—without summarizing it for you.
              </p>
              <button
                type="button"
                onClick={handleConfirmSectionRead}
                disabled={loadingQA}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-60"
              >
                {loadingQA ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                )}
                I&apos;ve read {activeSection?.label} — Ask Me a Question
              </button>
            </div>
          ) : (
            <>
              <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1" style={{ maxHeight: 380 }}>
                {sectionMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl p-3.5 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'ml-10 bg-stone-900 text-white'
                        : 'mr-6 border border-stone-200 bg-stone-50 text-stone-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase opacity-70">
                        {msg.role === 'user' ? 'Reader' : 'PaperPass Socratic Coach'}
                      </span>
                      {msg.verdict && (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            msg.verdict === 'right'
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {msg.verdict === 'right' ? 'Verified' : 'Partly — Check Quote'}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5">{msg.content}</p>
                    {msg.quote && (
                      <blockquote className="mt-2.5 border-l-2 border-stone-400 pl-2.5 font-serif text-[12px] italic text-stone-700">
                        &ldquo;{msg.quote}&rdquo;{' '}
                        <span className="font-mono text-[10px] not-italic font-semibold text-stone-500">
                          ({msg.location || msg.sectionLabel})
                        </span>
                      </blockquote>
                    )}
                  </div>
                ))}
              </div>

              <form onSubmit={handleSubmitAnswer} className="mt-4 flex gap-2 border-t border-stone-200 pt-3">
                <input
                  type="text"
                  value={answerInput}
                  onChange={(e) => setAnswerInput(e.target.value)}
                  placeholder='Answer the question (e.g., "To keep the numbers small?") or ask your own...'
                  className="flex-1 rounded-xl border border-stone-300 px-3.5 py-2 text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loadingQA || !answerInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-50"
                >
                  {loadingQA ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  Check
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      {/* Step 2: Quoted Connections + Step 3: Reader Summary Fact-Checker */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Quoted Connections */}
        <section className="eink-card rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <GitCompare className="h-4 w-4 text-stone-700" />
            <h2 className="font-serif text-lg font-bold text-stone-900">
              Step 2 · Quoted Connections
            </h2>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            Every comparison quotes both papers so you can verify agrees / extends / contradicts.
          </p>
          <div className="mt-4 space-y-3">
            {pass2.connections.map((conn) => (
              <div key={conn.id} className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-stone-900">{conn.paperTitle}</h3>
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-900 uppercase">
                    {conn.relation.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="mt-1.5 text-stone-700">{conn.explanation}</p>
                <div className="mt-2 space-y-1 border-t border-stone-200 pt-2 font-serif text-[11px] text-stone-600">
                  <p>
                    <strong className="font-sans text-stone-800">Neighbor:</strong> {conn.otherPaperQuote}
                  </p>
                  <p>
                    <strong className="font-sans text-stone-800">This paper:</strong> {conn.currentPaperQuote}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Summary Fact-Checker */}
        <section className="eink-card rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-stone-700" />
              <h2 className="font-serif text-lg font-bold text-stone-900">
                Step 3 · Summary Fact-Checker
              </h2>
            </div>
            {paper.isDemo && (
              <button
                type="button"
                onClick={() =>
                  onUpdatePass2({
                    ...pass2,
                    userSummary:
                      'Replace recurrence with attention, so every position sees every other in one step. Training then runs in parallel, so it is faster and cheaper. It beats recurrent models on every sequence task.',
                  })
                }
                className="text-[11px] font-semibold text-indigo-700 underline hover:text-indigo-900"
              >
                Load Keshav&apos;s Overstated Example
              </button>
            )}
          </div>
          <p className="mt-1 text-xs text-stone-500">
            Summarize the main thrust in your own words. AI checks every sentence and flags unsupported claims with{' '}
            <code className="font-mono text-rose-700">(!) AI:</code>.
          </p>

          <textarea
            rows={4}
            value={pass2.userSummary}
            onChange={(e) => onUpdatePass2({ ...pass2, userSummary: e.target.value })}
            placeholder="Write a 2–4 sentence summary in your own words..."
            className="mt-3 w-full rounded-xl border border-stone-300 p-3 text-xs leading-relaxed text-stone-900 focus:border-stone-900 focus:outline-none"
          />

          <button
            type="button"
            onClick={handleCheckSummary}
            disabled={loadingSummary || !pass2.userSummary.trim()}
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-50"
          >
            {loadingSummary ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileCheck2 className="h-3.5 w-3.5" />}
            Verify My Summary Against Paper
          </button>

          {pass2.checkedSummary.length > 0 && (
            <div className="mt-4 space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-xs">
              {pass2.checkedSummary.map((item, idx) => (
                <div key={idx} className="leading-relaxed">
                  <span className="text-stone-900">{item.sentence}</span>{' '}
                  {item.citation && (
                    <span className="rounded bg-stone-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-stone-700">
                      [{item.citation}]
                    </span>
                  )}
                  {item.flag && (
                    <div className="mt-1 flex items-start gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-900">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{item.flag}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
