'use client';

import React, { useEffect, useState } from 'react';
import { X, KeyRound, ShieldCheck, Sparkles } from 'lucide-react';
import { AIProvider, DEFAULT_MODELS, MODEL_PRESETS, ProviderConfig } from '@/lib/types';

interface ProviderSettingsModalProps {
  open: boolean;
  config: ProviderConfig;
  onClose: () => void;
  onSave: (config: ProviderConfig) => void;
}

const PROVIDERS: Array<{ id: AIProvider; label: string; desc: string }> = [
  {
    id: 'demo',
    label: 'Demo Mode',
    desc: 'Zeng et al. (2024) pre-loaded. No key needed.',
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    desc: '1M-token context. Great for full PDFs.',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    desc: 'GPT-4o and o3-mini reasoning.',
  },
  {
    id: 'anthropic',
    label: 'Anthropic',
    desc: 'Claude Sonnet 4.5 & Opus 4.1.',
  },
];

export function ProviderSettingsModal({
  open,
  config,
  onClose,
  onSave,
}: ProviderSettingsModalProps) {
  const [provider, setProvider] = useState<AIProvider>(config.provider);
  const [apiKey, setApiKey] = useState(config.apiKey);
  const [model, setModel] = useState(config.model);

  useEffect(() => {
    if (open) {
      setProvider(config.provider);
      setApiKey(config.apiKey);
      setModel(config.model);
    }
  }, [open, config]);

  if (!open) return null;

  const handleSelectProvider = (next: AIProvider) => {
    setProvider(next);
    if (next !== 'demo') {
      setModel(DEFAULT_MODELS[next]);
    } else {
      setModel('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      provider,
      apiKey: provider === 'demo' ? '' : apiKey.trim(),
      model: provider === 'demo' ? '' : model.trim() || DEFAULT_MODELS[provider],
    });
    onClose();
  };

  const presets = provider === 'demo' ? [] : MODEL_PRESETS[provider];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/35 p-4 backdrop-blur-xs">
      <div className="eink-card w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-stone-700" />
            <h2 className="text-lg font-semibold tracking-tight text-stone-900">Model &amp; API Key</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            aria-label="Close provider settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            {PROVIDERS.map((p) => {
              const selected = provider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectProvider(p.id)}
                  className={`rounded-xl border p-3.5 text-left transition-colors ${
                    selected
                      ? 'border-stone-900 bg-stone-900 text-white'
                      : 'border-stone-200 bg-stone-50/60 text-stone-800 hover:border-stone-300 hover:bg-stone-50'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-sm font-medium">
                    {p.id === 'demo' && <Sparkles className="h-3.5 w-3.5 text-amber-400" />}
                    <span>{p.label}</span>
                  </div>
                  <p
                    className={`mt-1 text-xs leading-snug ${
                      selected ? 'text-stone-300' : 'text-stone-500'
                    }`}
                  >
                    {p.desc}
                  </p>
                </button>
              );
            })}
          </div>

          {provider !== 'demo' && (
            <div className="space-y-3.5 rounded-xl border border-stone-200 bg-stone-50/70 p-4">
              <div>
                <label className="block text-xs font-medium text-stone-600">
                  Preset Model
                </label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {presets.map((preset) => {
                    const active = model === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setModel(preset.id)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'border-stone-900 bg-stone-900 text-white'
                            : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600">
                  Model ID (customizable)
                </label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder={DEFAULT_MODELS[provider]}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600">
                  API Key
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={`Paste your ${provider} API key`}
                  required
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-stone-500">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Keys stay in your browser only. Nothing is stored on a server.</span>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
