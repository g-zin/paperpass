'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, Library, Trash2, Plus, FolderOpen, FileUp, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { LibraryEntry } from '@/lib/types';

export interface NewLibraryEntryInput {
  title: string;
  authors: string;
  year: number;
  fiveCsSummary: string;
  referencesText?: string;
}

interface StagedPdfFile {
  id: string;
  file: File;
  displayName: string;
  selected: boolean;
}

interface LibraryDrawerProps {
  open: boolean;
  entries: LibraryEntry[];
  onClose: () => void;
  onRemove: (id: string) => void;
  onAdd?: (entry: NewLibraryEntryInput) => void;
  onAddMany?: (entries: NewLibraryEntryInput[]) => void;
}

const MAX_BATCH_PDFS = 50;

function isPdfFile(file: File): boolean {
  return (
    file.type === 'application/pdf' ||
    file.name.toLowerCase().endsWith('.pdf')
  );
}

function getRelativeDisplayName(file: File): string {
  const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
  return rel && rel.trim() ? rel : file.name;
}

export function LibraryDrawer({
  open,
  entries,
  onClose,
  onRemove,
  onAdd,
  onAddMany,
}: LibraryDrawerProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [authors, setAuthors] = useState('');
  const [year, setYear] = useState('');
  const [note, setNote] = useState('');

  const [stagedFiles, setStagedFiles] = useState<StagedPdfFile[]>([]);
  const [skippedNonPdfCount, setSkippedNonPdfCount] = useState(0);
  const [truncatedBatchCount, setTruncatedBatchCount] = useState(0);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState('');
  const [importStatus, setImportStatus] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  const filesInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !importing) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, importing, onClose]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  if (!open) return null;

  const canImportFiles = Boolean(onAddMany || onAdd);
  const selectedStagedCount = stagedFiles.filter((f) => f.selected).length;

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setImportStatus(null);

    const allFiles = Array.from(fileList);
    const pdfs = allFiles.filter(isPdfFile);
    const skipped = allFiles.length - pdfs.length;
    const capped = pdfs.slice(0, MAX_BATCH_PDFS);
    const truncated = Math.max(0, pdfs.length - MAX_BATCH_PDFS);

    setSkippedNonPdfCount(skipped);
    setTruncatedBatchCount(truncated);

    if (capped.length === 0) {
      setStagedFiles([]);
      setImportStatus({
        kind: 'error',
        message: 'No PDF files were found in your selection.',
      });
      return;
    }

    setStagedFiles(
      capped.map((file, idx) => ({
        id: `${file.name}-${file.size}-${file.lastModified}-${idx}`,
        file,
        displayName: getRelativeDisplayName(file),
        selected: true,
      }))
    );
  };

  const handleToggleStaged = (id: string) => {
    setStagedFiles((prev) =>
      prev.map((item) => (item.id === id ? { ...item, selected: !item.selected } : item))
    );
  };

  const handleSelectAllStaged = (selected: boolean) => {
    setStagedFiles((prev) => prev.map((item) => ({ ...item, selected })));
  };

  const handleClearStaged = () => {
    setStagedFiles([]);
    setSkippedNonPdfCount(0);
    setTruncatedBatchCount(0);
    setImportStatus(null);
  };

  const handleImportStaged = async () => {
    const chosen = stagedFiles.filter((f) => f.selected);
    if (chosen.length === 0 || !canImportFiles) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setImporting(true);
    setImportStatus(null);

    const imported: NewLibraryEntryInput[] = [];
    const failedNames: string[] = [];

    try {
      for (let i = 0; i < chosen.length; i++) {
        if (controller.signal.aborted) break;
        const item = chosen[i];
        setImportProgress(`Reading ${i + 1} of ${chosen.length}: ${item.file.name}`);

        try {
          const formData = new FormData();
          formData.append('file', item.file);
          formData.append('mode', 'library');

          const res = await fetch('/api/ingest', {
            method: 'POST',
            body: formData,
            signal: controller.signal,
          });
          const data = await res.json();
          if (!res.ok || !data?.title) {
            failedNames.push(item.file.name);
            continue;
          }
          imported.push({
            title: String(data.title),
            authors: typeof data.authors === 'string' && data.authors.trim() ? data.authors : 'Unknown Authors',
            year:
              typeof data.year === 'number' && Number.isFinite(data.year)
                ? data.year
                : new Date().getFullYear(),
            fiveCsSummary:
              typeof data.fiveCsSummary === 'string' && data.fiveCsSummary.trim()
                ? data.fiveCsSummary
                : 'Imported from PDF into Personal Library.',
            ...(typeof data.referencesText === 'string' && data.referencesText.trim()
              ? { referencesText: data.referencesText }
              : {}),
          });
        } catch (err) {
          if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
            break;
          }
          failedNames.push(item.file.name);
        }
      }

      if (controller.signal.aborted) return;

      if (imported.length > 0) {
        if (onAddMany) {
          onAddMany(imported);
        } else if (onAdd) {
          imported.forEach((entry) => onAdd(entry));
        }
        setStagedFiles([]);
        setSkippedNonPdfCount(0);
        setTruncatedBatchCount(0);
        setImportStatus({
          kind: 'success',
          message:
            failedNames.length > 0
              ? `Imported ${imported.length} paper${imported.length === 1 ? '' : 's'} (${failedNames.length} skipped: unreadable, scanned, or >18 MB PDF).`
              : `Imported ${imported.length} paper${imported.length === 1 ? '' : 's'} into your Personal Library.`,
        });
      } else {
        setImportStatus({
          kind: 'error',
          message: `Could not extract text from the selected PDF${chosen.length === 1 ? '' : 's'}.`,
        });
      }
    } finally {
      abortRef.current = null;
      setImporting(false);
      setImportProgress('');
    }
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.replace(/\s+/g, ' ').trim();
    if (!cleanTitle || !onAdd) return;
    const parsedYear = Number.parseInt(year.trim(), 10);
    onAdd({
      title: cleanTitle,
      authors: authors.trim() || 'Unknown Authors',
      year:
        Number.isFinite(parsedYear) && parsedYear >= 1900 && parsedYear <= 2100
          ? parsedYear
          : new Date().getFullYear(),
      fiveCsSummary: note.trim() || 'Added manually to Personal Library.',
    });
    setTitle('');
    setAuthors('');
    setYear('');
    setNote('');
    setShowAddForm(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="library-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !importing) onClose();
      }}
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
    >
      <div className="eink-card flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-stone-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Library className="h-5 w-5 text-stone-800" />
            <div>
              <h2 id="library-drawer-title" className="font-serif text-lg font-bold text-stone-900">
                Personal Library (Inner Ring)
              </h2>
              <p className="text-[11px] text-stone-500">
                Stored locally in your browser · Matches citations live in Pass 1
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={importing}
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 disabled:opacity-40"
            aria-label="Close library drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {(canImportFiles || onAdd) && (
          <div className="mt-4 space-y-2.5">
            {/* Hidden file pickers for Multi-PDF & Folder import */}
            {canImportFiles && (
              <>
                <input
                  ref={filesInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  multiple
                  aria-label="Select multiple PDF files"
                  className="hidden"
                  onChange={(e) => {
                    handleFilesSelected(e.target.files);
                    e.target.value = '';
                  }}
                />
                <input
                  ref={folderInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  multiple
                  aria-label="Select folder of PDF files"
                  className="hidden"
                  {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
                  onChange={(e) => {
                    handleFilesSelected(e.target.files);
                    e.target.value = '';
                  }}
                />
              </>
            )}

            <div className="grid grid-cols-2 gap-2">
              {canImportFiles && (
                <>
                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => folderInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-800 hover:border-stone-300 hover:bg-stone-100 disabled:opacity-50"
                  >
                    <FolderOpen className="h-3.5 w-3.5 text-blue-600" />
                    Import Folder
                  </button>
                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => filesInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-800 hover:border-stone-300 hover:bg-stone-100 disabled:opacity-50"
                  >
                    <FileUp className="h-3.5 w-3.5 text-emerald-600" />
                    Select PDFs
                  </button>
                </>
              )}
            </div>

            {onAdd && !showAddForm && (
              <button
                type="button"
                disabled={importing}
                onClick={() => {
                  setYear(String(new Date().getFullYear()));
                  setShowAddForm(true);
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:border-stone-400 hover:bg-stone-50 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Paper to Library
              </button>
            )}

            {/* Staged Multi-PDF / Folder Checklist */}
            {stagedFiles.length > 0 && (
              <div className="space-y-2.5 rounded-xl border border-blue-200/80 bg-blue-50/40 p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-stone-900">
                    {stagedFiles.length} PDF{stagedFiles.length === 1 ? '' : 's'} ready to import
                  </p>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      disabled={importing}
                      onClick={() =>
                        handleSelectAllStaged(selectedStagedCount < stagedFiles.length)
                      }
                      className="font-medium text-blue-700 hover:underline disabled:opacity-40"
                    >
                      {selectedStagedCount < stagedFiles.length ? 'Select all' : 'Deselect all'}
                    </button>
                    <button
                      type="button"
                      disabled={importing}
                      onClick={handleClearStaged}
                      className="text-stone-500 hover:text-stone-800 disabled:opacity-40"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                {(skippedNonPdfCount > 0 || truncatedBatchCount > 0) && (
                  <p className="text-[11px] text-stone-500">
                    {skippedNonPdfCount > 0 && `Skipped ${skippedNonPdfCount} non-PDF file(s). `}
                    {truncatedBatchCount > 0 && `Capped at first ${MAX_BATCH_PDFS} PDFs.`}
                  </p>
                )}

                <ul className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-stone-200/80 bg-white p-2">
                  {stagedFiles.map((item) => (
                    <li key={item.id}>
                      <label className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 hover:bg-stone-50">
                        <input
                          type="checkbox"
                          checked={item.selected}
                          disabled={importing}
                          onChange={() => handleToggleStaged(item.id)}
                          className="h-3.5 w-3.5 rounded border-stone-300 text-stone-900"
                        />
                        <span className="min-w-0 flex-1 truncate text-stone-800" title={item.displayName}>
                          {item.displayName}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-stone-400">
                          {(item.file.size / (1024 * 1024)).toFixed(1)} MB
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>

                {importing && importProgress && (
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-blue-800">
                    <p className="flex min-w-0 items-center gap-1.5">
                      <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                      <span className="truncate">{importProgress}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => abortRef.current?.abort()}
                      className="shrink-0 font-semibold text-stone-600 hover:text-stone-900 hover:underline"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  disabled={importing || selectedStagedCount === 0}
                  onClick={handleImportStaged}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-stone-900 px-3 py-2 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-50"
                >
                  {importing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Importing...
                    </>
                  ) : (
                    <>
                      Import {selectedStagedCount} PDF{selectedStagedCount === 1 ? '' : 's'} to Library
                    </>
                  )}
                </button>
              </div>
            )}

            {importStatus && (
              <div
                className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                  importStatus.kind === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                {importStatus.kind === 'success' ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                )}
                <span>{importStatus.message}</span>
              </div>
            )}

            {onAdd && showAddForm && (
              <form
                onSubmit={handleAddSubmit}
                className="space-y-2.5 rounded-xl border border-stone-200 bg-[#F8F7F4] p-3.5 text-xs"
              >
                <p className="font-semibold text-stone-800">Add a paper you&apos;ve read</p>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Paper title (required)"
                  aria-label="Paper title"
                  className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={authors}
                    onChange={(e) => setAuthors(e.target.value)}
                    placeholder="Authors (optional)"
                    aria-label="Authors"
                    className="col-span-2 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1900}
                    max={2100}
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="Year"
                    aria-label="Publication year"
                    className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="One-line takeaway (optional)"
                  aria-label="One-line takeaway"
                  className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
                />
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setTitle('');
                      setAuthors('');
                      setYear('');
                      setNote('');
                      setShowAddForm(false);
                    }}
                    className="rounded-lg px-2.5 py-1 text-xs text-stone-500 hover:bg-stone-200/70"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!title.trim()}
                    className="rounded-lg bg-stone-900 px-3 py-1 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-50"
                  >
                    Save to Library
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        <div className="mt-4 space-y-3">
          {entries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-200 bg-stone-50 p-6 text-center text-xs text-stone-500">
              Your personal library is empty. Use <strong>Import Folder</strong>, <strong>Select PDFs</strong>, or <strong>Add Paper to Library</strong> above to grow your inner ring.
            </div>
          ) : (
            entries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-stone-900">
                      {entry.title} ({entry.year})
                    </p>
                    <p className="text-[11px] text-stone-500">{entry.authors}</p>
                  </div>
                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => onRemove(entry.id)}
                    className="rounded p-1 text-stone-400 hover:bg-stone-200 hover:text-stone-700 disabled:opacity-40"
                    aria-label={`Remove ${entry.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-1.5 text-stone-600">{entry.fiveCsSummary}</p>
                <div className="mt-2 flex items-center gap-2 font-mono text-[10px] text-stone-500">
                  <span>Decision: {entry.decision}</span>
                  <span>·</span>
                  <span>{entry.nuggetsCount} nuggets</span>
                  <span>·</span>
                  <span>{entry.savedAt}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
