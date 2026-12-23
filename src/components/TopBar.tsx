'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Tablet,
  KeyRound,
  Upload,
  ListFilter,
  Library,
  Contrast,
  Sparkles,
  SlidersHorizontal,
  ChevronDown,
  Terminal,
} from 'lucide-react';
import { ProviderConfig } from '@/lib/types';
import { PaperPassLogo } from './PaperPassLogo';

interface TopBarProps {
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
  const [toolsOpen, setToolsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolsOpen(false);
    };
    if (toolsOpen) {
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleKey);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [toolsOpen]);

  const providerLabel =
    providerConfig.provider === 'demo'
      ? 'Demo Mode'
      : providerConfig.model || providerConfig.provider;

  return (
    <header className="no-print sticky top-0 z-30 border-b border-stone-200/80 bg-[#F6F5F1]/92 backdrop-blur-md">
      <div className="mx-auto flex h-15 max-w-[1240px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        {/* Bespoke Brand Mark */}
        <div className="flex shrink-0 items-center gap-2.5">
          <PaperPassLogo className="h-9 w-9" />
          <div className="flex items-baseline gap-1.5">
            <span className="font-serif text-lg font-bold tracking-tight text-stone-900 sm:text-xl">
              Paper<span className="text-blue-700">Pass</span>
            </span>
          </div>
        </div>

        {/* Clean, Zero-Clutter Right Controls (Mobile-safe within 390px) */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenIngest}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs font-medium text-stone-800 hover:border-stone-300 hover:bg-stone-50 sm:gap-1.5 sm:px-3"
            title="Load PDF or arXiv URL"
          >
            <Upload className="h-3.5 w-3.5 text-stone-600" />
            <span className="hidden sm:inline">Load Paper</span>
            <span className="sm:hidden">Load</span>
          </button>

          {/* Compact Tools Dropdown (Library, Triage, reMarkable, E-Ink) */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setToolsOpen((v) => !v)}
              aria-expanded={toolsOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs font-medium text-stone-700 hover:border-stone-300 hover:bg-stone-50 sm:gap-1.5 sm:px-3"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-stone-500" />
              <span>Tools</span>
              <ChevronDown className="hidden h-3 w-3 text-stone-400 sm:inline" />
            </button>

            {toolsOpen && (
              <div
                role="menu"
                className="eink-card absolute right-0 mt-2 w-60 rounded-xl border border-stone-200 bg-white p-1.5 shadow-lg"
              >
                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    onOpenLibrary();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-stone-700 hover:bg-stone-100"
                >
                  <span className="inline-flex items-center gap-2">
                    <Library className="h-3.5 w-3.5 text-stone-500" />
                    Personal Library
                  </span>
                  <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-600">
                    {libraryCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    onOpenTriage();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-stone-700 hover:bg-stone-100"
                >
                  <ListFilter className="h-3.5 w-3.5 text-stone-500" />
                  Paper Triage (Rank Lists)
                </button>

                <div className="my-1 border-t border-stone-100" />

                <button
                  type="button"
                  onClick={() => {
                    setToolsOpen(false);
                    onOpenRemarkable();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-emerald-800 hover:bg-emerald-50"
                >
                  <Tablet className="h-3.5 w-3.5" />
                  reMarkable / E-Ink PDF
                </button>

                <button
                  type="button"
                  aria-pressed={einkMode}
                  onClick={() => {
                    onToggleEink();
                    setToolsOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-stone-700 hover:bg-stone-100"
                >
                  <span className="inline-flex items-center gap-2">
                    <Contrast className="h-3.5 w-3.5 text-stone-500" />
                    E-Ink Reading Mode
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      einkMode ? 'bg-black text-white' : 'bg-stone-100 text-stone-500'
                    }`}
                  >
                    {einkMode ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-stone-300/90 bg-white px-2 py-1.5 text-xs font-medium text-stone-800 hover:border-stone-400 sm:gap-1.5 sm:px-3"
            title="Change AI Model or API Key"
          >
            {providerConfig.provider === 'demo' ? (
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            ) : providerConfig.provider === 'antigravity' ? (
              <Terminal className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : (
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-stone-600" />
            )}
            <span className="hidden max-w-[140px] truncate sm:inline">{providerLabel}</span>
            <span className="sm:hidden">
              {providerConfig.provider === 'demo'
                ? 'Demo'
                : providerConfig.provider === 'antigravity'
                  ? 'AGY'
                  : 'BYOK'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
