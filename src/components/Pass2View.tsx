'use client';

import React, { useState } from 'react';
import {
  Lock,
  Unlock,
  Send,
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Download,
  Eye,
  EyeOff,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import {
  PaperDocument,
  Pass2Data,
  ProviderConfig,
  QUESTION_LADDER,
} from '@/lib/types';
import { formatSectionRefs } from '@/lib/text-format';

interface Pass2ViewProps {
  paper: PaperDocument;
  pass2: Pass2Data;
  relatedPaperTitles: string[];
  providerConfig: ProviderConfig;
  onUpdatePass2: (next: Pass2Data) => void;
  onProceedToPass3: () => void;
  onExportMarkdown: () => void;
}

type Pass2Step = 1 | 2 | 3;

let qaMessageSeq = 0;
function nextQaId(prefix: string): string {
  qaMessageSeq += 1;
  return `${prefix}-${qaMessageSeq}`;
}

const PASS2_STEPS: Array<{ id: Pass2Step; title: string; short: string }> = [
  { id: 1, title: 'Dialogue', short: 'Read section, then Q&A' },
  { id: 2, title: 'Compare', short: 'Auto-compared by AI' },
  { id: 3, title: 'Summary', short: 'Fact-check your notes' },
];

export function Pass2View({
  paper,
  pass2,
  relatedPaperTitles,
  providerConfig,
  onUpdatePass2,
  onProceedToPass3,
  onExportMarkdown,
}: Pass2ViewProps) {
  const [step, setStep] = useState<Pass2Step>(1);
  const [selectedSectionId, setSelectedSectionId] = useState<string>(
    pass2.activeSectionId || paper.sections[1]?.id || paper.sections[0]?.id || 'sec-1'
  );
  const [peekText, setPeekText] = useState(false);
  const [answerInput, setAnswerInput] = useState('');
  const [loadingQA, setLoadingQA] = useState(false);
  const [loadingConnections, setLoadingConnections] = useState(false);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeSection =
    paper.sections.find((s) => s.id === selectedSectionId) || paper.sections[0];
  const isUnlocked = activeSection ? pass2.sectionsRead.includes(activeSection.id) : false;

  const sectionMessages = pass2.qaHistory.filter((m) => m.sectionId === activeSection?.id);
  const aiQuestionCount = sectionMessages.filter(
    (m) => m.role === 'ai' && m.ladderStep !== undefined
  ).length;
  const currentLadderStep = Math.min(Math.max(0, aiQuestionCount - 1), QUESTION_LADDER.length - 1);
  const canAskDeeper = isUnlocked && aiQuestionCount < QUESTION_LADDER.length;

  const handleSelectSection = (id: string) => {
    setSelectedSectionId(id);
    setPeekText(false);
    onUpdatePass2({ ...pass2, activeSectionId: id });
  };

  const handleAskDeeperQuestion = async () => {
    if (!activeSection || loadingQA || !canAskDeeper) return;
    setError(null);
    setLoadingQA(true);
    try {
      const nextStep = Math.min(aiQuestionCount, QUESTION_LADDER.length - 1);
      const priorQA = sectionMessages.map((m) => `${m.role}: ${m.content}`).join('\n');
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
          ladderStep: nextStep,
          priorQA,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate deeper question');

      onUpdatePass2({
        ...pass2,
        qaHistory: [
          ...pass2.qaHistory,
          {
            id: nextQaId('qa'),
            sectionId: activeSection.id,
            sectionLabel: activeSection.label,
            role: 'ai',
            content: data.question,
            ladderStep: data.ladderStep ?? nextStep,
          },
        ],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate deeper question');
    } finally {
      setLoadingQA(false);
    }
  };

  const handleConfirmSectionRead = async () => {
    if (!activeSection) return;
    setError(null);
    setLoadingQA(true);
    setPeekText(false);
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
            id: nextQaId('qa'),
            sectionId: activeSection.id,
            sectionLabel: activeSection.label,
            role: 'ai',
            content: data.question,
            ladderStep: data.ladderStep ?? 0,
          },
        ],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start question');
    } finally {
      setLoadingQA(false);
    }
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSection || !answerInput.trim() || loadingQA) return;
    setError(null);
    setLoadingQA(true);

    const userText = answerInput.trim();
    const lastAiQ = [...sectionMessages].reverse().find((m) => m.role === 'ai');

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

      setAnswerInput('');
      onUpdatePass2({
        ...pass2,
        qaHistory: [
          ...pass2.qaHistory,
          {
            id: nextQaId('u'),
            sectionId: activeSection.id,
            sectionLabel: activeSection.label,
            role: 'user',
            content: userText,
          },
          {
            id: nextQaId('a'),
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

  const handleGenerateConnections = async () => {
    if (loadingConnections) return;
    setError(null);
    setLoadingConnections(true);
    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pass2_connections',
          config: providerConfig,
          paperText: paper.rawText,
          relatedPaperTitles,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to compare papers');
      if (Array.isArray(data.connections)) {
        onUpdatePass2({ ...pass2, connections: data.connections });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to compare papers');
    } finally {
      setLoadingConnections(false);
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
    <div className="space-y-5">
      {/* Stepper */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {PASS2_STEPS.map((s) => {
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
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Section Rail */}
            <aside className="lg:col-span-4">
              <h2 className="text-xs font-semibold tracking-wide text-stone-500 uppercase">
                Sections
              </h2>
              <div className="mt-3 space-y-1.5">
                {paper.sections.map((sec) => {
                  const read = pass2.sectionsRead.includes(sec.id);
                  const selected = activeSection?.id === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      title={`${formatSectionRefs(sec.label)} — ${sec.title}`}
                      onClick={() => handleSelectSection(sec.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors ${
                        selected
                          ? 'bg-stone-900 text-white'
                          : 'text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      <span className="truncate">
                        <span className="mr-1.5 font-mono text-xs opacity-70">
                          {formatSectionRefs(sec.label)}
                        </span>
                        {sec.title}
                      </span>
                      {read ? (
                        <Unlock className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 shrink-0 opacity-40" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 rounded-xl bg-[#F8F7F4] p-4">
                <h3 className="text-xs font-semibold tracking-wide text-stone-500 uppercase">
                  Question Ladder
                </h3>
                <ol className="mt-2.5 space-y-1.5 text-xs">
                  {QUESTION_LADDER.map((q, idx) => (
                    <li
                      key={q}
                      className={
                        idx === currentLadderStep && isUnlocked
                          ? 'font-semibold text-stone-900'
                          : 'text-stone-500'
                      }
                    >
                      {idx + 1}. {q}
                    </li>
                  ))}
                </ol>
              </div>
            </aside>

            {/* Reading Room -> Hides Text -> Socratic Dialogue */}
            <div className="flex flex-col lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
                <div>
                  <span className="font-mono text-xs text-stone-400">
                    {formatSectionRefs(activeSection?.label || '')}
                  </span>
                  <h2 className="font-serif text-xl font-semibold text-stone-900">
                    {activeSection?.title}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  {isUnlocked && (
                    <button
                      type="button"
                      onClick={() => setPeekText((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100"
                    >
                      {peekText ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {peekText ? 'Hide text' : 'Peek text'}
                    </button>
                  )}
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                      isUnlocked
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-amber-50 text-amber-900'
                    }`}
                  >
                    {isUnlocked ? <Unlock className="h-3 w-3" /> : <BookOpen className="h-3 w-3" />}
                    {isUnlocked ? 'Q&A Active' : 'Read First'}
                  </span>
                </div>
              </div>

              {!isUnlocked ? (
                <div className="mt-5 flex flex-1 flex-col justify-between gap-6">
                  {/* Inline Section Reader */}
                  <div className="rounded-xl border border-stone-200 bg-[#FFFEFC] p-6">
                    <p className="font-mono text-[11px] font-medium text-stone-400 uppercase">
                      Reading Pane · {formatSectionRefs(activeSection?.label || '')}
                    </p>
                    <p className="mt-3 font-serif text-[16px] leading-8 text-stone-800">
                      {activeSection?.excerpt}
                    </p>
                  </div>

                  <div className="flex flex-col items-center justify-between gap-3 rounded-xl bg-[#F8F7F4] p-4 sm:flex-row">
                    <p className="text-xs text-stone-600">
                      Finished reading? We&apos;ll hide this text and ask one question to test your recall.
                    </p>
                    <button
                      type="button"
                      onClick={handleConfirmSectionRead}
                      disabled={loadingQA}
                      className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-60"
                    >
                      {loadingQA ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      )}
                      I&apos;ve read {formatSectionRefs(activeSection?.label || '')} — Hide Text &amp; Ask Question
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {peekText && (
                    <div className="mt-4 rounded-xl border border-stone-200 bg-[#FFFEFC] p-4">
                      <p className="font-mono text-[11px] font-medium text-stone-400 uppercase">
                        Reading Pane · {formatSectionRefs(activeSection?.label || '')}
                      </p>
                      <p className="mt-2 font-serif text-sm leading-7 text-stone-700">
                        {activeSection?.excerpt}
                      </p>
                    </div>
                  )}

                  <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1" style={{ maxHeight: 380 }}>
                    {sectionMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-2xl p-4 text-sm leading-relaxed ${
                          msg.role === 'user'
                            ? 'ml-10 bg-stone-900 text-white'
                            : 'mr-6 bg-[#F8F7F4] text-stone-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs opacity-65">
                          <span>{msg.role === 'user' ? 'You' : 'Coach'}</span>
                          {msg.verdict && (
                            <span className="font-medium">
                              {msg.verdict === 'right'
                                ? 'Verified'
                                : msg.verdict === 'missed'
                                ? 'Missed — check quote'
                                : 'Partly — check quote'}
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5">{formatSectionRefs(msg.content)}</p>
                        {msg.quote && (
                          <blockquote className="mt-3 border-l-2 border-stone-300 pl-3 font-serif text-sm italic text-stone-600">
                            &ldquo;{msg.quote}&rdquo;{' '}
                            <span className="font-mono text-xs not-italic text-stone-400">
                              ({formatSectionRefs(msg.location || msg.sectionLabel)})
                            </span>
                          </blockquote>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 space-y-2.5 border-t border-stone-100 pt-4">
                    <form onSubmit={handleSubmitAnswer} className="flex gap-2">
                      <input
                        type="text"
                        aria-label="Your answer or question"
                        value={answerInput}
                        disabled={loadingQA}
                        onChange={(e) => setAnswerInput(e.target.value)}
                        placeholder="Write your answer or ask your own question..."
                        className="flex-1 rounded-xl border border-stone-200 px-4 py-2.5 text-sm text-stone-900 focus:border-stone-900 focus:outline-none disabled:opacity-60"
                      />
                      <button
                        type="submit"
                        disabled={loadingQA || !answerInput.trim()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-50"
                      >
                        {loadingQA ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        Send
                      </button>
                    </form>
                    {canAskDeeper && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-stone-400">
                          Ladder step {currentLadderStep + 1} of {QUESTION_LADDER.length}
                        </span>
                        <button
                          type="button"
                          onClick={handleAskDeeperQuestion}
                          disabled={loadingQA}
                          className="font-medium text-emerald-700 hover:text-emerald-900 hover:underline disabled:opacity-50"
                        >
                          Ask deeper question (Step {aiQuestionCount + 1}: {QUESTION_LADDER[aiQuestionCount]}) →
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-semibold text-stone-900">
                  Compare with Related Papers
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  AI pulls the related papers from Pass 1 and quotes both sides—no need to upload them.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateConnections}
                disabled={loadingConnections}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-60"
              >
                {loadingConnections ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {pass2.connections.length > 0 ? 'Refresh Comparisons' : 'Generate Comparisons'}
              </button>
            </div>

            <div className="mt-6 space-y-4">
              {pass2.connections.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-200 bg-stone-50/70 p-6 text-center text-sm text-stone-500">
                  Click <strong>Generate Comparisons</strong> above to compare this paper against its Pass 1 neighbors with verbatim quotes from both sides.
                </div>
              ) : (
                pass2.connections.map((conn) => (
                  <div key={conn.id} className="rounded-xl border border-stone-200/70 bg-[#F8F7F4] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-[15px] font-semibold text-stone-900">{conn.paperTitle}</h3>
                      <span className="rounded-md bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-900 capitalize">
                        {conn.relation.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-stone-600">
                      {formatSectionRefs(conn.explanation)}
                    </p>
                    <div className="mt-3 grid grid-cols-1 gap-3 border-t border-stone-200/70 pt-3 font-serif text-sm text-stone-600 md:grid-cols-2">
                      <p>
                        <span className="block font-sans text-xs font-medium text-stone-400">Related paper</span>
                        {formatSectionRefs(conn.otherPaperQuote)}
                      </p>
                      <p>
                        <span className="block font-sans text-xs font-medium text-stone-400">This paper</span>
                        {formatSectionRefs(conn.currentPaperQuote)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-xl font-semibold text-stone-900">
                  Check Your Summary
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  Summarize the paper in your own words. Any unsupported claim gets flagged.
                </p>
              </div>
              {paper.isDemo && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePass2({
                      ...pass2,
                      userSummary:
                        'PA-accelerated CI builds align 43.83 percentage points more often than ML-accelerated builds on failing commits. Both approaches achieve 100% accuracy across every language and test framework.',
                    })
                  }
                  className="text-xs font-medium text-stone-600 underline hover:text-stone-900"
                >
                  Try sample summary
                </button>
              )}
            </div>

            <textarea
              rows={5}
              value={pass2.userSummary}
              onChange={(e) => onUpdatePass2({ ...pass2, userSummary: e.target.value })}
              placeholder="Write 2–4 sentences in your own words..."
              className="mt-5 w-full rounded-xl border border-stone-200 p-4 text-sm leading-relaxed text-stone-900 focus:border-stone-900 focus:outline-none"
            />

            <button
              type="button"
              onClick={handleCheckSummary}
              disabled={loadingSummary || !pass2.userSummary.trim()}
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-50"
            >
              {loadingSummary && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Check Against Paper
            </button>

            {pass2.checkedSummary.length > 0 && (
              <div className="mt-6 space-y-3 rounded-xl bg-[#F8F7F4] p-5 text-sm">
                {pass2.checkedSummary.map((item, idx) => (
                  <div key={idx} className="leading-relaxed">
                    <span className="text-stone-900">{item.sentence}</span>{' '}
                    {item.citation && (
                      <span className="whitespace-nowrap rounded bg-stone-200/80 px-1.5 py-0.5 font-mono text-xs text-stone-600">
                        [{formatSectionRefs(item.citation)}]
                      </span>
                    )}
                    {item.flag && (
                      <div className="mt-2 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{formatSectionRefs(item.flag)}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step Navigation Footer */}
        <div className="mt-8 flex items-center justify-between border-t border-stone-100 pt-5">
          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((step - 1) as Pass2Step)}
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

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((step + 1) as Pass2Step)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800"
            >
              Next: {PASS2_STEPS[step].title}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onProceedToPass3}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800"
            >
              Continue to Pass 3
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
