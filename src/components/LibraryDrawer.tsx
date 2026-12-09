'use client';

import React, { useEffect } from 'react';
import { X, Library, Trash2 } from 'lucide-react';
import { LibraryEntry } from '@/lib/types';

interface LibraryDrawerProps {
  open: boolean;
  entries: LibraryEntry[];
  onClose: () => void;
  onRemove: (id: string) => void;
}

export function LibraryDrawer({ open, entries, onClose, onRemove }: LibraryDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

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
                Stored locally in your browser · Feeds Pass 1 context automatically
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

        <div className="mt-5 space-y-3">
          {entries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-200 bg-stone-50 p-6 text-center text-xs text-stone-500">
              Your personal library is empty. Finish a paper and click <strong>Save Paper to Library</strong> in Pass 3 to grow your inner ring.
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
