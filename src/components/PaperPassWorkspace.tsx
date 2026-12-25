'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  DEMO_PAPER,
  DEMO_PASS1,
  DEMO_PASS2_CONNECTIONS,
  DEMO_PASS3,
  INITIAL_LIBRARY,
} from '@/lib/demo-data';
import {
  extractReferencesSection,
  matchLibraryToPaper,
  mergeInnerRing,
  normalizeForCitationMatch,
} from '@/lib/library-match';
import {
  generateNuggetsMarkdown,
  generatePass1Markdown,
  generatePass2Markdown,
} from '@/lib/markdown-export';
import {
  ImportedAnnotation,
  LibraryEntry,
  PaperDocument,
  Pass1Data,
  Pass2Data,
  Pass3Data,
  ProviderConfig,
} from '@/lib/types';
import { TopBar } from './TopBar';
import { Pass1View } from './Pass1View';
import { Pass2View } from './Pass2View';
import { Pass3View } from './Pass3View';
import { ProviderSettingsModal } from './ProviderSettingsModal';
import { IngestModal, IngestedPaperPayload } from './IngestModal';
import { RemarkableDrawer } from './RemarkableDrawer';
import { TriageModal } from './TriageModal';
import { LibraryDrawer, NewLibraryEntryInput } from './LibraryDrawer';
import {
  Compass,
  MessageSquareText,
  Hammer,
  Loader2,
  BookmarkPlus,
  BookmarkCheck,
} from 'lucide-react';

const PROVIDER_STORAGE_KEY = 'paperpass_provider_v1';
const LIBRARY_STORAGE_KEY = 'paperpass_library_v1';

const PASS_CARDS = [
  {
    pass: 1 as const,
    label: 'Pass 1',
    title: 'Skim & Context',
    subtitle: 'Background, links, highlights & Five Cs',
    icon: Compass,
    activeCard: 'border-blue-600 bg-blue-600 text-white shadow-sm',
    activeIcon: 'bg-white/20 text-white',
    idleIcon: 'bg-blue-50 text-blue-600',
  },
  {
    pass: 2 as const,
    label: 'Pass 2',
    title: 'Read & Dialogue',
    subtitle: 'Read sections, answer Q&A & check summary',
    icon: MessageSquareText,
    activeCard: 'border-emerald-600 bg-emerald-600 text-white shadow-sm',
    activeIcon: 'bg-white/20 text-white',
    idleIcon: 'bg-emerald-50 text-emerald-600',
  },
  {
    pass: 3 as const,
    label: 'Pass 3',
    title: 'Rebuild & Insights',
    subtitle: 'Reconstruct, keep nuggets & share handout',
    icon: Hammer,
    activeCard: 'border-violet-600 bg-violet-600 text-white shadow-sm',
    activeIcon: 'bg-white/20 text-white',
    idleIcon: 'bg-violet-50 text-violet-600',
  },
];

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function PaperPassWorkspace() {
  const [activePass, setActivePass] = useState<1 | 2 | 3>(1);
  const [einkMode, setEinkMode] = useState(false);

  const [providerConfig, setProviderConfig] = useState<ProviderConfig>({
    provider: 'demo',
    apiKey: '',
    model: '',
  });
  const [library, setLibrary] = useState<LibraryEntry[]>(INITIAL_LIBRARY);

  const [paper, setPaper] = useState<PaperDocument>(DEMO_PAPER);
  const [pass1, setPass1] = useState<Pass1Data>(DEMO_PASS1);
  const [pass2, setPass2] = useState<Pass2Data>({
    storyBrief: null,
    sectionsRead: [],
    activeSectionId: 'sec-1',
    qaHistory: [],
    connections: DEMO_PASS2_CONNECTIONS,
    userSummary: '',
    checkedSummary: [],
  });
  const [pass3, setPass3] = useState<Pass3Data>(DEMO_PASS3);
  const [verifiedCs, setVerifiedCs] = useState<Record<string, boolean>>({});
  const [importedAnnotations, setImportedAnnotations] = useState<ImportedAnnotation[]>([]);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ingestOpen, setIngestOpen] = useState(false);
  const [remarkableOpen, setRemarkableOpen] = useState(false);
  const [triageOpen, setTriageOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [analyzingPass1, setAnalyzingPass1] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const savedProvider = localStorage.getItem(PROVIDER_STORAGE_KEY);
        if (savedProvider) {
          const parsed = JSON.parse(savedProvider);
          if (parsed && typeof parsed === 'object' && typeof parsed.provider === 'string') {
            setProviderConfig(parsed as ProviderConfig);
          }
        }
        const savedLib = localStorage.getItem(LIBRARY_STORAGE_KEY);
        if (savedLib) {
          const parsedLib = JSON.parse(savedLib);
          if (Array.isArray(parsedLib)) {
            const validLib = parsedLib.filter(
              (item): item is LibraryEntry =>
                !!item &&
                typeof item === 'object' &&
                typeof item.id === 'string' &&
                typeof item.title === 'string'
            );
            setLibrary(validLib);
          }
        }
      } catch {
        // ignore malformed localStorage
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-eink', einkMode ? 'true' : 'false');
  }, [einkMode]);

  const handleSaveProvider = (next: ProviderConfig) => {
    setProviderConfig(next);
    try {
      localStorage.setItem(PROVIDER_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleLoadDemo = () => {
    setPaper(DEMO_PAPER);
    setPass1(DEMO_PASS1);
    setPass2({
      storyBrief: null,
      sectionsRead: [],
      activeSectionId: 'sec-1',
      qaHistory: [],
      connections: DEMO_PASS2_CONNECTIONS,
      userSummary: '',
      checkedSummary: [],
    });
    setPass3(DEMO_PASS3);
    setVerifiedCs({});
    setImportedAnnotations([]);
    setActivePass(1);
  };

  const handleIngestedPaper = async (payload: IngestedPaperPayload) => {
    setAnalyzingPass1(true);
    try {
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pass1',
          config: providerConfig,
          paperTitle: payload.title,
          paperText: payload.rawText,
          libraryTitles: library.map((l) => {
            const cleanTitle = l.title.replace(/\s+/g, ' ').trim();
            return l.authors ? `${cleanTitle} — ${l.authors} (${l.year})` : `${cleanTitle} (${l.year})`;
          }),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Pass 1 analysis failed');

      const nextPaper: PaperDocument = {
        id: `paper-${Date.now()}`,
        title: data.title || payload.title,
        authors: data.authors || 'Unknown Authors',
        year: data.year || new Date().getFullYear(),
        venue: data.venue || 'Preprint / Uploaded PDF',
        sourceUrl: payload.sourceUrl,
        abstract: data.abstract || payload.rawText.slice(0, 360),
        rawText: payload.rawText,
        sections: data.sections?.length ? data.sections : payload.sections,
        pdfBase64: payload.pdfBase64,
        isDemo: false,
      };

      setPaper(nextPaper);
      if (data.pass1) {
        setPass1(data.pass1);
      }
      setPass2({
        storyBrief: null,
        sectionsRead: [],
        activeSectionId: nextPaper.sections[0]?.id || null,
        qaHistory: [],
        connections: [],
        userSummary: '',
        checkedSummary: [],
      });
      setPass3({
        rebuildNotes: '',
        hintHistory: [],
        rebuildDiff: null,
        nuggets: [],
        links: [],
        openProblems: [],
        handoutMarkdown: `# Reading-Group Handout: ${nextPaper.title}\n\n*Complete Pass 2 and Pass 3 to populate your verified summary, nuggets, and open problems.*`,
      });
      setVerifiedCs({});
      setImportedAnnotations([]);
      setActivePass(1);
    } finally {
      setAnalyzingPass1(false);
    }
  };

  const handlePromoteAnnotationToNugget = (ann: ImportedAnnotation) => {
    setPass3((prev) => ({
      ...prev,
      nuggets: [
        ...prev.nuggets,
        {
          id: `nug-rm-${Date.now()}`,
          title: `Tablet Highlight (Page ${ann.page})`,
          quote: ann.text,
          sourceRef: `[[${paper.title}]] Page ${ann.page} (reMarkable Pro)`,
          synthesis: 'Imported directly from reMarkable Paper Pro / E-Ink annotated PDF.',
          status: 'kept',
        },
      ],
    }));
    setRemarkableOpen(false);
    setActivePass(3);
  };

  const writeLibraryStorage = (nextLib: LibraryEntry[]) => {
    try {
      localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(nextLib));
    } catch {
      // Fallback if localStorage quota is tight: strip cached referencesText and retry
      try {
        const compact = nextLib.map((entry) => {
          const copy = { ...entry };
          delete copy.referencesText;
          return copy;
        });
        localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(compact));
      } catch {
        // ignore storage quota errors
      }
    }
  };

  const updateLibrary = (updater: (prev: LibraryEntry[]) => LibraryEntry[]) => {
    setLibrary((prev) => {
      const nextLib = updater(prev);
      writeLibraryStorage(nextLib);
      return nextLib;
    });
  };

  const isSameLibraryTitle = (existingTitle: string, cleanTitle: string, normTitle: string) =>
    normTitle
      ? normalizeForCitationMatch(existingTitle) === normTitle
      : existingTitle.replace(/\s+/g, ' ').trim().toLowerCase() === cleanTitle.toLowerCase();

  const handleSaveToLibrary = () => {
    const cleanTitle = paper.title.replace(/\s+/g, ' ').trim();
    const normTitle = normalizeForCitationMatch(cleanTitle);
    const refsExcerpt = extractReferencesSection(paper.rawText);
    const newEntry: LibraryEntry = {
      id: paper.id,
      title: cleanTitle,
      authors: paper.authors,
      year: paper.year,
      decision: pass1.decision,
      nuggetsCount: pass3.nuggets.filter((n) => n.status === 'kept').length,
      savedAt: new Date().toISOString().slice(0, 10),
      fiveCsSummary: pass1.fiveCs.contributions,
      ...(refsExcerpt ? { referencesText: refsExcerpt } : {}),
    };
    updateLibrary((prev) => [
      newEntry,
      ...prev.filter(
        (l) => l.id !== newEntry.id && !isSameLibraryTitle(l.title, cleanTitle, normTitle)
      ),
    ]);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleAddLibraryEntries = (inputs: NewLibraryEntryInput[]) => {
    if (!Array.isArray(inputs) || inputs.length === 0) return;
    const savedAt = new Date().toISOString().slice(0, 10);
    const now = Date.now();
    const genericSummary = 'Imported from PDF into Personal Library.';

    updateLibrary((prev) => {
      let nextLib = [...prev];

      inputs.forEach((input, idx) => {
        const cleanTitle = input.title.replace(/\s+/g, ' ').trim();
        const normTitle = normalizeForCitationMatch(cleanTitle);
        if (!cleanTitle) return;

        const existing = nextLib.find((l) => isSameLibraryTitle(l.title, cleanTitle, normTitle));
        const refsText = input.referencesText || existing?.referencesText;
        const resolvedAuthors =
          input.authors === 'Unknown Authors' && existing?.authors && existing.authors !== 'Unknown Authors'
            ? existing.authors
            : input.authors;
        const resolvedSummary =
          input.fiveCsSummary === genericSummary && existing?.fiveCsSummary
            ? existing.fiveCsSummary
            : input.fiveCsSummary;

        const newEntry: LibraryEntry = {
          id: existing?.id ?? `lib-import-${now}-${idx}`,
          title: cleanTitle,
          authors: resolvedAuthors,
          year: input.year,
          decision: existing?.decision ?? 'continue',
          nuggetsCount: existing?.nuggetsCount ?? 0,
          savedAt,
          fiveCsSummary: resolvedSummary,
          ...(refsText ? { referencesText: refsText } : {}),
        };
        nextLib = [
          newEntry,
          ...nextLib.filter((l) => !isSameLibraryTitle(l.title, cleanTitle, normTitle)),
        ];
      });

      return nextLib;
    });
  };

  const handleAddLibraryEntry = (input: NewLibraryEntryInput) => {
    handleAddLibraryEntries([input]);
  };

  const handleRemoveLibraryEntry = (id: string) => {
    updateLibrary((prev) => prev.filter((l) => l.id !== id));
    setSavedNotice(false);
  };

  const isCurrentPaperInLibrary = useMemo(() => {
    const cleanCurrent = paper.title.replace(/\s+/g, ' ').trim();
    const currentNorm = normalizeForCitationMatch(cleanCurrent);
    return library.some(
      (l) => l.id === paper.id || isSameLibraryTitle(l.title, cleanCurrent, currentNorm)
    );
  }, [library, paper.id, paper.title]);

  // Split expensive full-text + referencesText citation scan from pass1 state edits
  // so typing in Five Cs or marking Background concepts never re-indexes the library.
  const matchedLibrary = useMemo(
    () => matchLibraryToPaper(paper, library),
    [paper, library]
  );

  // Live-merge deterministic matches between the current paper's full text (incl. References)
  // and the user's Personal Library so newly saved papers appear in the Inner Ring immediately.
  const effectivePass1 = useMemo<Pass1Data>(() => {
    const mergedInnerRing = mergeInnerRing(pass1.innerRing, matchedLibrary);
    if (mergedInnerRing === pass1.innerRing) return pass1;
    return { ...pass1, innerRing: mergedInnerRing };
  }, [pass1, matchedLibrary]);

  return (
    <div className="min-h-screen">
      <TopBar
        providerConfig={providerConfig}
        einkMode={einkMode}
        onToggleEink={() => setEinkMode((v) => !v)}
        onOpenIngest={() => setIngestOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenRemarkable={() => setRemarkableOpen(true)}
        onOpenTriage={() => setTriageOpen(true)}
        onOpenLibrary={() => setLibraryOpen(true)}
        libraryCount={library.length}
      />

      <main className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6 lg:py-10">
        {analyzingPass1 && (
          <div className="mb-6 flex items-center gap-3 rounded-2xl border border-stone-300 bg-white p-4 text-xs font-semibold text-stone-800 shadow-xs">
            <Loader2 className="h-4 w-4 animate-spin" />
            Analyzing your paper for Pass 1...
          </div>
        )}

        {/* Unified Paper Title Header */}
        <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-medium text-stone-500">
              {paper.venue} · {paper.year}
            </p>
            <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
              {paper.title}
            </h1>
            <p className="mt-1.5 text-sm text-stone-500">{paper.authors}</p>
          </div>
          <button
            type="button"
            onClick={handleSaveToLibrary}
            className={`no-print inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
              isCurrentPaperInLibrary
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-50'
            }`}
          >
            {isCurrentPaperInLibrary ? (
              <>
                <BookmarkCheck className="h-3.5 w-3.5 text-emerald-600" />
                {savedNotice ? 'Saved to Library!' : 'In Library'}
              </>
            ) : (
              <>
                <BookmarkPlus className="h-3.5 w-3.5 text-stone-500" />
                Save to Library
              </>
            )}
          </button>
        </header>

        {/* Big, Spacious, Modern 3-Pass Switcher (Directly Below Paper Title) */}
        <nav
          aria-label="Three-pass workflow"
          className="no-print mb-7 grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          {PASS_CARDS.map((item) => {
            const Icon = item.icon;
            const isActive = activePass === item.pass;
            return (
              <button
                key={item.pass}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setActivePass(item.pass)}
                className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-all ${
                  isActive
                    ? `eink-active ${item.activeCard}`
                    : 'eink-card border-stone-200/90 bg-white text-stone-800 hover:border-stone-300 hover:shadow-xs'
                }`}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    isActive ? item.activeIcon : item.idleIcon
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-[11px] font-semibold tracking-wide uppercase ${
                      isActive ? 'text-white/80' : 'text-stone-400'
                    }`}
                  >
                    {item.label}
                  </p>
                  <p className="text-sm font-semibold leading-snug">{item.title}</p>
                  <p
                    className={`mt-0.5 text-xs leading-snug ${
                      isActive ? 'text-white/85' : 'text-stone-500'
                    }`}
                  >
                    {item.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>

        {activePass === 1 && (
          <Pass1View
            key={paper.id}
            paper={paper}
            pass1={effectivePass1}
            verifiedCs={verifiedCs}
            onToggleVerifyC={(key) =>
              setVerifiedCs((prev) => ({ ...prev, [key]: !prev[key] }))
            }
            onUpdatePass1={(next) =>
              setPass1((prev) => ({
                ...next,
                innerRing: prev.innerRing,
              }))
            }
            onProceedToPass2={() => setActivePass(2)}
            onExportMarkdown={() =>
              downloadTextFile(
                `${paper.id}-Pass1.md`,
                generatePass1Markdown(paper, effectivePass1)
              )
            }
          />
        )}

        {activePass === 2 && (
          <Pass2View
            key={paper.id}
            paper={paper}
            pass2={pass2}
            relatedPaperTitles={[
              ...effectivePass1.innerRing.map((p) => `${p.title} (${p.year})`),
              ...effectivePass1.outerRingReferences.map((p) => `${p.title} (${p.year})`),
            ]}
            providerConfig={providerConfig}
            onUpdatePass2={setPass2}
            onProceedToPass3={() => setActivePass(3)}
            onExportMarkdown={() =>
              downloadTextFile(
                `${paper.id}-Pass2.md`,
                generatePass2Markdown(paper, pass2)
              )
            }
          />
        )}

        {activePass === 3 && (
          <Pass3View
            key={paper.id}
            paper={paper}
            pass3={pass3}
            libraryTitles={library.map((l) => {
              const cleanTitle = l.title.replace(/\s+/g, ' ').trim();
              return l.authors ? `${cleanTitle} — ${l.authors} (${l.year})` : `${cleanTitle} (${l.year})`;
            })}
            pass2Summary={pass2.userSummary}
            providerConfig={providerConfig}
            onUpdatePass3={setPass3}
            onSaveToLibrary={handleSaveToLibrary}
            onExportNuggetsMarkdown={() =>
              downloadTextFile(
                `${paper.id}-Nuggets.md`,
                generateNuggetsMarkdown(paper, pass3)
              )
            }
            savedNotice={savedNotice}
          />
        )}
      </main>

      <footer className="no-print border-t border-stone-200/70 py-6 text-center text-xs text-stone-400">
        <p>
          PaperPass · Based on Keshav &amp; Ganjali (2026) · Open Source
        </p>
      </footer>

      <ProviderSettingsModal
        open={settingsOpen}
        config={providerConfig}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveProvider}
      />
      <IngestModal
        open={ingestOpen}
        onClose={() => setIngestOpen(false)}
        onLoadDemo={handleLoadDemo}
        onIngested={handleIngestedPaper}
      />
      <RemarkableDrawer
        open={remarkableOpen}
        paper={paper}
        pass1={effectivePass1}
        importedAnnotations={importedAnnotations}
        onClose={() => setRemarkableOpen(false)}
        onImported={setImportedAnnotations}
        onPromoteToNugget={handlePromoteAnnotationToNugget}
      />
      <TriageModal
        open={triageOpen}
        providerConfig={providerConfig}
        onClose={() => setTriageOpen(false)}
      />
      <LibraryDrawer
        open={libraryOpen}
        entries={library}
        onClose={() => setLibraryOpen(false)}
        onAdd={handleAddLibraryEntry}
        onAddMany={handleAddLibraryEntries}
        onRemove={handleRemoveLibraryEntry}
      />
    </div>
  );
}
