'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Tablet,
  Download,
  Upload,
  Sparkles,
  CheckCircle2,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import { ImportedAnnotation, PaperDocument, Pass1Data } from '@/lib/types';

interface RemarkableDrawerProps {
  open: boolean;
  paper: PaperDocument;
  pass1: Pass1Data;
  importedAnnotations: ImportedAnnotation[];
  onClose: () => void;
  onImported: (annotations: ImportedAnnotation[]) => void;
  onPromoteToNugget: (annotation: ImportedAnnotation) => void;
}

export function RemarkableDrawer({
  open,
  paper,
  pass1,
  importedAnnotations,
  onClose,
  onImported,
  onPromoteToNugget,
}: RemarkableDrawerProps) {
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleExportPdf = async () => {
    setExporting(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/remarkable/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paper,
          pass1,
          originalPdfBase64: paper.pdfBase64,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to export PDF');
      }

      const blob = await res.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `PaperPass-${paper.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36)}-reMarkable-Pro.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(downloadUrl);
      setStatusMsg('4-Color Study Pack PDF downloaded! Drop it into my.remarkable.com, the reMarkable app, Boox, or iPad.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  const handleImportPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setError(null);
    setStatusMsg(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/remarkable/import', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to import annotated PDF');
      onImported(data.annotations || []);
      setStatusMsg(
        `Parsed ${data.pageCount} pages and imported ${data.annotations?.length ?? 0} annotations from your tablet PDF!`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      e.target.value = '';
      setImporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="remarkable-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
    >
      <div className="eink-card flex h-full w-full max-w-lg flex-col overflow-y-auto border-l border-stone-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-900">
              <Tablet className="h-4 w-4" />
            </div>
            <div>
              <h2 id="remarkable-drawer-title" className="font-serif text-lg font-bold text-stone-900">
                reMarkable Paper Pro &amp; Color <span className="whitespace-nowrap">E-Ink</span>
              </h2>
              <p className="text-[11px] text-stone-500">
                Also works seamlessly on Onyx Boox, Kindle Scribe &amp; iPad
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
            aria-label="Close reMarkable panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3-Step Hardware Flow */}
        <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3 text-center">
          <div>
            <span className="inline-block rounded-full bg-stone-900 px-2 py-0.5 text-[10px] font-bold text-white">
              1. Export
            </span>
            <p className="mt-1 text-[11px] text-stone-600">4-Color Five Cs + Highlights PDF</p>
          </div>
          <div>
            <span className="inline-block rounded-full bg-stone-900 px-2 py-0.5 text-[10px] font-bold text-white">
              2. Read
            </span>
            <p className="mt-1 text-[11px] text-stone-600">Mark up with stylus on E-Ink</p>
          </div>
          <div>
            <span className="inline-block rounded-full bg-stone-900 px-2 py-0.5 text-[10px] font-bold text-white">
              3. Sync Back
            </span>
            <p className="mt-1 text-[11px] text-stone-600">Turn notes into Pass 3 Nuggets</p>
          </div>
        </div>

        {statusMsg && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{statusMsg}</p>
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {error}
          </div>
        )}

        {/* Export Box */}
        <div className="mt-5 rounded-xl border border-stone-200 p-4">
          <h3 className="text-sm font-bold text-stone-900">
            Export 4-Color Study Pack PDF
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-stone-600">
            Generates a high-contrast PDF tuned for reMarkable Paper Pro Gallery 3 color{' '}
            <span className="whitespace-nowrap">E-Ink</span>: Pass 1 Five Cs cover sheet, stylus
            checklist, and all 4-color Keshav verbatim highlights (Red = Question, Blue = Claim,
            Green = Evidence, Yellow = Assumption)
            {paper.pdfBase64 ? ' merged directly onto your uploaded paper PDF.' : '.'}
          </p>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exporting}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-60"
          >
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Download reMarkable Paper Pro PDF
          </button>
        </div>

        {/* Import Box */}
        <div className="mt-4 rounded-xl border border-stone-200 p-4">
          <h3 className="text-sm font-bold text-stone-900">
            Import Annotated PDF from Tablet
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-stone-600">
            Export your annotated PDF from reMarkable / Boox / iPad and drop it here. PaperPass
            extracts embedded highlights and notes so you can promote them directly into Pass 3
            Atomic Nuggets.
          </p>
          <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-stone-300 bg-stone-50 px-4 py-3 text-xs font-semibold text-stone-800 hover:border-stone-500">
            {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {importing ? 'Extracting tablet annotations...' : 'Upload Annotated PDF'}
            <input
              type="file"
              accept="application/pdf"
              onChange={handleImportPdf}
              disabled={importing}
              className="hidden"
            />
          </label>
        </div>

        {/* Imported Annotations List */}
        {importedAnnotations.length > 0 && (
          <div className="mt-5 space-y-2">
            <h4 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-stone-700 uppercase">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              Imported Annotations ({importedAnnotations.length})
            </h4>
            {importedAnnotations.map((ann) => (
              <div
                key={ann.id}
                className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold text-stone-500 uppercase">
                    Page {ann.page} · {ann.category.replace('_', ' ')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onPromoteToNugget(ann)}
                    className="inline-flex items-center gap-1 rounded bg-stone-900 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-stone-700"
                  >
                    Promote to Nugget
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
                <p className="mt-1.5 text-stone-800">{ann.text}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
