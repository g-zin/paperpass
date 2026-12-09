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
      ? 'Demo'
      : providerConfig.model || providerConfig.provider;

  return (
    <header className="no-print sticky top-0 z-30 border-b border-stone-200/80 bg-[#F6F5F1]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-900 text-stone-50">
            <BookOpen className="h-4 w-4" />
          </div>
          <span className="font-serif text-lg font-semibold tracking-tight text-stone-900">
            PaperPass
          </span>
        </div>

        {/* 3-Pass Segmented Control */}
        <nav
          aria-label="Three-pass workflow"
          className="flex items-center rounded-xl bg-stone-200/70 p-1"
        >
          {(
            [
              { pass: 1 as const, label: 'Pass 1', hint: 'Skim' },
              { pass: 2 as const, label: 'Pass 2', hint: 'Dialogue' },
              { pass: 3 as const, label: 'Pass 3', hint: 'Rebuild' },
            ] as const
          ).map((item) => {
            const isActive = activePass === item.pass;
            return (
              <button
                key={item.pass}
                type="button"
                onClick={() => onSelectPass(item.pass)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-all sm:px-3.5 ${
                  isActive
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <span>{item.label}</span>
                <span className="hidden text-[11px] font-normal text-stone-400 md:inline">
                  {item.hint}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Quiet Utility Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenIngest}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-200/70"
            title="Load PDF or arXiv URL"
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Paper</span>
          </button>

          <button
            type="button"
            onClick={onOpenTriage}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-200/70"
            title="Multi-Paper Triage"
          >
            <ListFilter className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Triage</span>
          </button>

          <button
            type="button"
            onClick={onOpenRemarkable}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100/70"
            title="reMarkable Paper Pro & Color E-Ink"
          >
            <Tablet className="h-3.5 w-3.5" />
            <span className="hidden md:inline">reMarkable</span>
          </button>

          <button
            type="button"
            onClick={onToggleEink}
            aria-pressed={einkMode}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium ${
              einkMode
                ? 'bg-black text-white'
                : 'text-stone-600 hover:bg-stone-200/70 hover:text-stone-900'
            }`}
            title="Toggle E-Ink Reading Mode"
          >
            <Contrast className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">{einkMode ? 'E-Ink On' : 'E-Ink'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenLibrary}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-200/70 hover:text-stone-900"
            title="Personal Library"
          >
            <Library className="h-3.5 w-3.5" />
            <span className="text-[11px] font-semibold">{libraryCount}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-stone-300/90 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800 hover:border-stone-400"
            title="Change AI Model or API Key"
          >
            {providerConfig.provider === 'demo' ? (
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            ) : (
              <KeyRound className="h-3.5 w-3.5 text-stone-600" />
            )}
            <span className="hidden max-w-[120px] truncate sm:inline">{providerLabel}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
