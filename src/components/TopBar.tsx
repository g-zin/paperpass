'use client';

import React from 'react';
import {
  BookOpen,
  Tablet,
  KeyRound,
  Upload,
  ListFilter,
  Library,
  Contrast,
  Sparkles,
} from 'lucide-react';
import { ProviderConfig } from '@/lib/types';

interface TopBarProps {
  activePass: 1 | 2 | 3;
  onSelectPass: (pass: 1 | 2 | 3) => void;
  providerConfig: ProviderConfig;
  einkMode: boolean;
  onToggleEink: () => void;
  onOpenIngest: () => void;
  onOpenSettings: () => void;
  onOpenRemarkable: () => void;
  onOpenTriage: () => void;
  onOpenLibrary: () => void;
  libraryCount: number;
}

export function TopBar({
  activePass,
  onSelectPass,
  providerConfig,
  einkMode,
  onToggleEink,
  onOpenIngest,
  onOpenSettings,
  onOpenRemarkable,
  onOpenTriage,
  onOpenLibrary,
  libraryCount,
}: TopBarProps) {
  const providerLabel =
    providerConfig.provider === 'demo'
      ? 'Demo Mode (Vaswani 2017)'
      : `${providerConfig.provider.charAt(0).toUpperCase() + providerConfig.provider.slice(1)} BYOK`;

  return (
    <header className="no-print sticky top-0 z-30 border-b border-stone-200 bg-[#FAF9F6]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-900 text-amber-300 shadow-sm">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif text-lg font-bold tracking-tight text-stone-900">
                PaperPass
              </span>
              <span className="hidden rounded-full border border-stone-300 bg-stone-100 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-stone-600 uppercase sm:inline-block">
                Keshav &amp; Ganjali 2026
              </span>
            </div>
            <p className="hidden text-[11px] text-stone-500 sm:block">
              3-Pass AI Paper Reader · reMarkable Paper Pro Ready
            </p>
          </div>
        </div>

        {/* 3-Pass Switcher */}
        <nav
          aria-label="Three-pass workflow"
          className="flex items-center rounded-full border border-stone-200 bg-white p-1 shadow-xs"
        >
          {(
            [
              { pass: 1 as const, label: 'Pass 1', sub: 'Converge' },
              { pass: 2 as const, label: 'Pass 2', sub: 'Focus' },
              { pass: 3 as const, label: 'Pass 3', sub: 'Diverge' },
            ] as const
          ).map((item) => {
            const isActive = activePass === item.pass;
            return (
              <button
                key={item.pass}
                type="button"
                onClick={() => onSelectPass(item.pass)}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-stone-900 text-white shadow-xs'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`hidden text-[11px] font-normal md:inline ${
                    isActive ? 'text-stone-300' : 'text-stone-400'
                  }`}
                >
                  {item.sub}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenIngest}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-100"
            title="Load PDF or arXiv URL"
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Load Paper</span>
          </button>

          <button
            type="button"
            onClick={onOpenTriage}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-100"
            title="Multi-Paper Triage (Appendix A.2)"
          >
            <ListFilter className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Triage</span>
          </button>

          <button
            type="button"
            onClick={onOpenRemarkable}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
            title="Export/Import 4-Color PDF for reMarkable Paper Pro & E-Ink"
          >
            <Tablet className="h-3.5 w-3.5" />
            <span className="hidden md:inline">reMarkable Pro</span>
          </button>

          <button
            type="button"
            onClick={onToggleEink}
            aria-pressed={einkMode}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              einkMode
                ? 'border-black bg-black text-white'
                : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
            }`}
            title="Toggle High-Contrast E-Ink Reading Mode"
          >
            <Contrast className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">{einkMode ? 'E-Ink On' : 'E-Ink'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenLibrary}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-100"
            title="Personal Research Library (Inner Ring)"
          >
            <Library className="h-3.5 w-3.5" />
            <span className="rounded bg-stone-100 px-1.5 text-[10px] font-bold text-stone-700">
              {libraryCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
              providerConfig.provider === 'demo'
                ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                : 'border-indigo-300 bg-indigo-50 text-indigo-900 hover:bg-indigo-100'
            }`}
          >
            {providerConfig.provider === 'demo' ? (
              <Sparkles className="h-3.5 w-3.5" />
            ) : (
              <KeyRound className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{providerLabel}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
