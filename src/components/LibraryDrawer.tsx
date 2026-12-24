'use client';

import React, { useEffect, useState } from 'react';
import { X, Library, Trash2, Plus } from 'lucide-react';
import { LibraryEntry } from '@/lib/types';

export interface NewLibraryEntryInput {
  title: string;
  authors: string;
  year: number;
  fiveCsSummary: string;
}

interface LibraryDrawerProps {
  open: boolean;
  entries: LibraryEntry[];
  onClose: () => void;
  onRemove: (id: string) => void;
  onAdd?: (entry: NewLibraryEntryInput) => void;
}

export function LibraryDrawer({ open, entries, onClose, onRemove, onAdd }: LibraryDrawerProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [authors, setAuthors] = useState('');
  const [year, setYear] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.replace(/\s+/g, ' ').trim();
    if (!cleanTitle || !onAdd) return;
    const parsedYear = Number.parseInt(year.trim(), 10);
    onAdd({
      title: cleanTitle,
      authors: authors.trim() || 'Unknown Authors',
      year: Number.isFinite(parsedYear) && parsedYear >= 1900 && parsedYear <= 2100 ? parsedYear : new Date().getFullYear(),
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
        if (e.target === e.currentTarget) onClose();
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
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
            aria-label="Close library drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {onAdd && (
          <div className="mt-4">
            {!showAddForm ? (
              <button
                type="button"
                onClick={() => {
                  setYear(String(new Date().getFullYear()));
                  setShowAddForm(true);
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-800 hover:border-stone-300 hover:bg-stone-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Paper to Library
              </button>
            ) : (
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
              Your personal library is empty. Click <strong>Add Paper to Library</strong> above or click <strong>Save to Library</strong> in the paper header to grow your inner ring.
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
                    onClick={() => onRemove(entry.id)}
                    className="rounded p-1 text-stone-400 hover:bg-stone-200 hover:text-stone-700"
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
