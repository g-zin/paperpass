'use client';

import React, { useEffect, useState } from 'react';
import { X, KeyRound, ShieldCheck, Sparkles } from 'lucide-react';
import { AIProvider, DEFAULT_MODELS, ProviderConfig } from '@/lib/types';

interface ProviderSettingsModalProps {
  open: boolean;
  config: ProviderConfig;
  onClose: () => void;
  onSave: (config: ProviderConfig) => void;
}

const PROVIDERS: Array<{ id: AIProvider; label: string; desc: string }> = [
  {
    id: 'demo',
    label: 'Demo Mode (Zero API Key)',
    desc: 'Instant Vaswani et al. (2017) worked example from Appendix A.',
  },
  {
    id: 'gemini',
    label: 'Google Gemini (BYOK)',
    desc: 'Fast, huge context window for long PDFs (default: gemini-2.5-flash).',
  },
  {
    id: 'openai',
    label: 'OpenAI (BYOK)',
    desc: 'GPT-4o / GPT-4o-mini with strict JSON output mode.',
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude (BYOK)',
    desc: 'Claude 3.5 Sonnet for nuanced Socratic dialogue & rebuild diffs.',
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="eink-card w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-stone-800" />
            <h2 className="font-serif text-xl font-bold text-stone-900">AI Provider (BYOK)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
            aria-label="Close provider settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {PROVIDERS.map((p) => {
              const selected = provider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectProvider(p.id)}
                  className={`rounded-xl border p-3 text-left transition-all ${
                    selected
                      ? 'border-stone-900 bg-stone-900 text-white'
                      : 'border-stone-200 bg-stone-50 text-stone-800 hover:border-stone-400'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    {p.id === 'demo' && <Sparkles className="h-3.5 w-3.5 text-amber-400" />}
                    <span>{p.label}</span>
                  </div>
                  <p
                    className={`mt-1 text-[11px] leading-relaxed ${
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
            <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  API Key ({provider.toUpperCase()})
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={`Paste your ${provider} API key...`}
                  required
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">Model ID</label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder={DEFAULT_MODELS[provider]}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-xs text-stone-900 focus:border-stone-900 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <strong>Local-first privacy:</strong> Your API key is stored only in your browser&apos;s{' '}
              <code>localStorage</code> and forwarded per-request directly to your chosen provider.
              Zero keys are stored on any server.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800"
            >
              Save Provider
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
