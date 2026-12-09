'use client';

import React, { useEffect, useState } from 'react';
import {
  DEMO_PAPER,
  DEMO_PASS1,
  DEMO_PASS2_CONNECTIONS,
  DEMO_PASS3,
  INITIAL_LIBRARY,
} from '@/lib/demo-data';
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
import { LibraryDrawer } from './LibraryDrawer';
import { Loader2 } from 'lucide-react';

const PROVIDER_STORAGE_KEY = 'paperpass_provider_v1';
const LIBRARY_STORAGE_KEY = 'paperpass_library_v1';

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
    sectionsRead: [],
    activeSectionId: 'sec-3-2-1',
    qaHistory: [],
    connections: DEMO_PASS2_CONNECTIONS,
    userSummary: '',
    checkedSummary: [],
  });
  const [pass3, setPass3] = useState<Pass3Data>(DEMO_PASS3);
  const [importedAnnotations, setImportedAnnotations] = useState<ImportedAnnotation[]>([]);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ingestOpen, setIngestOpen] = useState(false);
  const [remarkableOpen, setRemarkableOpen] = useState(false);
  const [triageOpen, setTriageOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [analyzingPass1, setAnalyzingPass1] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Hydrate BYOK config & inner-ring library from browser localStorage
  useEffect(() => {
    try {
      const savedProvider = localStorage.getItem(PROVIDER_STORAGE_KEY);
      if (savedProvider) {
        setProviderConfig(JSON.parse(savedProvider) as ProviderConfig);
      }
      const savedLib = localStorage.getItem(LIBRARY_STORAGE_KEY);
      if (savedLib) {
        setLibrary(JSON.parse(savedLib) as LibraryEntry[]);
      }
    } catch {
      // ignore malformed localStorage
    }
  }, []);

  // Sync E-Ink high-contrast mode onto <html>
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
      sectionsRead: [],
      activeSectionId: 'sec-3-2-1',
      qaHistory: [],
      connections: DEMO_PASS2_CONNECTIONS,
      userSummary: '',
      checkedSummary: [],
    });
    setPass3(DEMO_PASS3);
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
          paperText: payload.rawText,
          libraryTitles: library.map((l) => `${l.title} (${l.year})`),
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
        isDemo: providerConfig.provider === 'demo',
      };

      setPaper(nextPaper);
      if (data.pass1) {
        setPass1(data.pass1);
      }
      setPass2({
        sectionsRead: [],
        activeSectionId: nextPaper.sections[0]?.id || null,
        qaHistory: [],
        connections: providerConfig.provider === 'demo' ? DEMO_PASS2_CONNECTIONS : [],
        userSummary: '',
        checkedSummary: [],
      });
      setPass3(
        providerConfig.provider === 'demo'
          ? DEMO_PASS3
          : {
              rebuildNotes: '',
              hintHistory: [],
              rebuildDiff: null,
              nuggets: [],
              links: [],
              openProblems: [],
              handoutMarkdown: `# Reading-Group Handout: ${nextPaper.title}\n\n*Complete Pass 2 and Pass 3 to populate your verified summary, nuggets, and open problems.*`,
            }
      );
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

  const handleSaveToLibrary = () => {
    const newEntry: LibraryEntry = {
      id: paper.id,
      title: paper.title,
      authors: paper.authors,
      year: paper.year,
      decision: pass1.decision,
      nuggetsCount: pass3.nuggets.filter((n) => n.status === 'kept').length,
      savedAt: new Date().toISOString().slice(0, 10),
      fiveCsSummary: pass1.fiveCs.contributions,
    };
    const nextLib = [newEntry, ...library.filter((l) => l.id !== newEntry.id)];
    setLibrary(nextLib);
    try {
      localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(nextLib));
    } catch {
      // ignore
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleRemoveLibraryEntry = (id: string) => {
    const nextLib = library.filter((l) => l.id !== id);
    setLibrary(nextLib);
    try {
      localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(nextLib));
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen">
      <TopBar
        activePass={activePass}
        onSelectPass={setActivePass}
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

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        {analyzingPass1 && (
          <div className="mb-6 flex items-center gap-3 rounded-2xl border border-stone-300 bg-white p-4 text-xs font-semibold text-stone-800 shadow-xs">
            <Loader2 className="h-4 w-4 animate-spin" />
            Running Keshav &amp; Ganjali Pass 1 (Background, Two-Ring Context, 4-Color Verbatim Highlights, Five Cs)...
          </div>
        )}

        {activePass === 1 && (
          <Pass1View
            paper={paper}
            pass1={pass1}
            onUpdatePass1={setPass1}
            onProceedToPass2={() => setActivePass(2)}
            onOpenRemarkable={() => setRemarkableOpen(true)}
            onExportMarkdown={() =>
              downloadTextFile(
                `${paper.id}-Pass1.md`,
                generatePass1Markdown(paper, pass1)
              )
            }
          />
        )}

        {activePass === 2 && (
          <Pass2View
            paper={paper}
            pass2={pass2}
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
            paper={paper}
            pass3={pass3}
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

      <footer className="no-print border-t border-stone-200 bg-white/70 py-6 text-center text-xs text-stone-500">
        <p>
          <strong>PaperPass</strong> — Open-source implementation of S. Keshav &amp; Yashar Ganjali,{' '}
          <em>&ldquo;How to Read a Paper Using AI&rdquo;</em> (2026) · Built for Desktop, Obsidian &amp; reMarkable Paper Pro.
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
        pass1={pass1}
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
        onRemove={handleRemoveLibraryEntry}
      />
    </div>
  );
}
