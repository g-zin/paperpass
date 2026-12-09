'use client';

import React, { useEffect, useState } from 'react';
import { X, Upload, Link2, FileText, Sparkles, Loader2 } from 'lucide-react';
import { PaperSection } from '@/lib/types';

export interface IngestedPaperPayload {
  title: string;
  sourceUrl?: string;
  rawText: string;
  sections: PaperSection[];
  pdfBase64?: string;
}

interface IngestModalProps {
  open: boolean;
  onClose: () => void;
  onLoadDemo: () => void;
  onIngested: (payload: IngestedPaperPayload) => Promise<void>;
}

export function IngestModal({ open, onClose, onLoadDemo, onIngested }: IngestModalProps) {
  const [tab, setTab] = useState<'url' | 'pdf' | 'text'>('url');
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, loading, onClose]);

  if (!open) return null;

  const handleUrlOrTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tab === 'url' ? { url, title } : { rawText, title }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to ingest paper');
      await onIngested(data);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to ingest paper');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/ingest', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to parse PDF');
      await onIngested(data);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse PDF');
    } finally {
      e.target.value = '';
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ingest-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="eink-card max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="ingest-modal-title" className="font-serif text-xl font-bold text-stone-900">
              Load a Research Paper
            </h2>
            <p className="text-xs text-stone-500">
              Paste an arXiv / PDF link, upload a PDF, or try the built-in Zeng et al. (2024) demo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
            aria-label="Close load paper dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Instant Demo Banner */}
        <button
          type="button"
          onClick={() => {
            onLoadDemo();
            onClose();
          }}
          className="mt-4 flex w-full items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-left hover:bg-amber-100"
        >
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-amber-700" />
            <div>
              <p className="text-xs font-bold text-amber-950">
                Try Built-in Demo: Zeng et al. (IEEE Software 2024) — How Trustworthy is Your CI Accelerator?
              </p>
              <p className="text-[11px] text-amber-800">
                Full 9-section empirical study with 16 verbatim 4-color highlights · Zero API key needed
              </p>
            </div>
          </div>
          <span className="shrink-0 whitespace-nowrap rounded-md bg-amber-900 px-2.5 py-1 text-[11px] font-semibold text-white">
            Load Demo
          </span>
        </button>

        {/* Tabs */}
        <div className="mt-4 flex gap-1 rounded-lg bg-stone-100 p-1">
          {(
            [
              { id: 'url', label: 'arXiv / PDF URL', icon: Link2 },
              { id: 'pdf', label: 'Upload PDF', icon: Upload },
              { id: 'text', label: 'Paste Text', icon: FileText },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setError(null);
                }}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold ${
                  tab === t.id ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}

        {tab === 'pdf' ? (
          <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-stone-300 bg-stone-50 p-8 text-center hover:border-stone-500">
            {loading ? (
              <Loader2 className="h-7 w-7 animate-spin text-stone-700" />
            ) : (
              <Upload className="h-7 w-7 text-stone-500" />
            )}
            <p className="mt-2 text-xs font-semibold text-stone-800">
              {loading ? 'Extracting text & sections...' : 'Click to choose a PDF file (up to 18 MB)'}
            </p>
            <p className="mt-1 text-[11px] text-stone-500">
              Your original PDF is also preserved for 1-click reMarkable Paper Pro export!
            </p>
            <input
              type="file"
              accept="application/pdf"
              onChange={handleFileUpload}
              disabled={loading}
              className="hidden"
            />
          </label>
        ) : (
          <form onSubmit={handleUrlOrTextSubmit} className="mt-4 space-y-3">
            {tab === 'url' ? (
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  arXiv or Direct PDF URL
                </label>
                <input
                  type="url"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://arxiv.org/abs/1706.03762"
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
                />
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Paper Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., How to Read a Paper Using AI"
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Paper Text</label>
                  <textarea
                    rows={6}
                    required
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder="Paste abstract and sections here..."
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
                  />
                </div>
              </>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-medium text-stone-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-50"
              >
                {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Run Pass 1
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
