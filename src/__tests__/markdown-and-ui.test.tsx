import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  DEMO_PAPER,
  DEMO_PASS1,
  DEMO_PASS2_CONNECTIONS,
  DEMO_PASS3,
} from '@/lib/demo-data';
import {
  generateNuggetsMarkdown,
  generatePass1Markdown,
  generatePass2Markdown,
} from '@/lib/markdown-export';
import { Pass2Data } from '@/lib/types';
import { PaperPassWorkspace } from '@/components/PaperPassWorkspace';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  document.documentElement.removeAttribute('data-eink');
});

describe('Obsidian Markdown exporters', () => {
  it('generates Pass 1 Markdown with Five Cs, wikilinks, highlights, and reading plan', () => {
    const md = generatePass1Markdown(DEMO_PAPER, DEMO_PASS1);
    expect(md).toContain('# Ashish Vaswani 2017 - Attention Is All You Need');
    expect(md).toContain('## Five Cs');
    expect(md).toContain('[[Long Short-Term Memory (LSTM)]]');
    expect(md).toContain('**[RESEARCH_QUESTION]**');
    expect(md).toContain('## Reading plan for Pass 2');
  });

  it('generates Pass 2 Markdown with Q&A quotes, checked summary flags, and connections', () => {
    const pass2: Pass2Data = {
      sectionsRead: ['sec-3-2-1'],
      activeSectionId: 'sec-3-2-1',
      qaHistory: [
        {
          id: 'q1',
          sectionId: 'sec-3-2-1',
          sectionLabel: '§3.2.1',
          role: 'ai',
          content: 'Why divide by sqrt(d_k)?',
          quote: 'pushing the softmax function into regions where it has extremely small gradients.',
          location: '§3.2.1',
        },
        {
          id: 'u1',
          sectionId: 'sec-3-2-1',
          sectionLabel: '§3.2.1',
          role: 'user',
          content: 'To avoid softmax saturation.',
        },
      ],
      connections: DEMO_PASS2_CONNECTIONS,
      userSummary: '',
      checkedSummary: [
        {
          sentence: 'It beats recurrent models on every sequence task.',
          citation: 'Sec. 6',
          flag: '(!) AI: Only tested on two translation tasks and parsing.',
        },
      ],
    };

    const md = generatePass2Markdown(DEMO_PAPER, pass2);
    expect(md).toContain('## Q&A');
    expect(md).toContain('pushing the softmax function');
    expect(md).toContain('(!) AI: Only tested on two translation tasks');
    expect(md).toContain('[[Bahdanau et al. (2015) — Attention for Translation]]');
  });

  it('generates Nuggets Markdown only for kept nuggets and accepted links', () => {
    const md = generateNuggetsMarkdown(DEMO_PAPER, DEMO_PASS3);
    expect(md).toContain('# Self-attention connects any two positions in one step');
    expect(md).toContain('## Accepted Links');
    expect(md).toContain('[[Hochreiter 1997 - LSTM]]');
    // Proposed nugget (nug-4) must not be exported
    expect(md).not.toContain('Decoder self-attention is masked');
    // Pending link (lnk-3) must not be exported
    expect(md).not.toContain('[[Gehring 2017 - Convolutional seq2seq]]');

    const emptyMd = generateNuggetsMarkdown(DEMO_PAPER, {
      ...DEMO_PASS3,
      nuggets: DEMO_PASS3.nuggets.map((n) => ({ ...n, status: 'proposed' })),
    });
    expect(emptyMd).toContain('No nuggets marked as kept yet');
  });
});

describe('PaperPassWorkspace UI integration', () => {
  it('loads Vaswani 2017 in Demo Mode, toggles E-Ink mode, and navigates Pass 1 step-by-step', () => {
    render(<PaperPassWorkspace />);

    // Demo Mode loads Vaswani 2017 on Pass 1
    expect(screen.getByText('Attention Is All You Need')).toBeInTheDocument();
    expect(screen.getByTitle('Change AI Model or API Key')).toHaveTextContent(/Demo/i);

    // E-Ink mode toggles data-eink="true" on document.documentElement
    expect(document.documentElement.getAttribute('data-eink')).toBe('false');
    const einkBtn = screen.getByTitle('Toggle E-Ink Reading Mode');
    expect(einkBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(einkBtn);
    expect(document.documentElement.getAttribute('data-eink')).toBe('true');
    expect(einkBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(einkBtn);
    expect(document.documentElement.getAttribute('data-eink')).toBe('false');

    // Pass 1 Step 1: Background
    expect(screen.getByRole('heading', { name: /Assumed Background/i })).toBeInTheDocument();

    // Step 1 -> Step 2: Context
    fireEvent.click(screen.getByRole('button', { name: /Next: Context/i }));
    expect(screen.getByRole('heading', { name: /Place in Context/i })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Two-Ring Context Diagram/i })).toBeInTheDocument();

    // Step 2 -> Step 3: Highlights
    fireEvent.click(screen.getByRole('button', { name: /Next: Highlights/i }));
    expect(screen.getByRole('heading', { name: /4-Color Verbatim Highlights/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Claim/i })).toBeInTheDocument();

    // Step 3 -> Step 4: Five Cs
    fireEvent.click(screen.getByRole('button', { name: /Next: Five Cs/i }));
    expect(screen.getByRole('heading', { name: /Five Cs & Decision/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue to Pass 2/i })).toBeInTheDocument();

    // Back navigation works cleanly
    fireEvent.click(screen.getByRole('button', { name: /^Back$/i }));
    expect(screen.getByRole('heading', { name: /4-Color Verbatim Highlights/i })).toBeInTheDocument();
  });

  it('enforces Pass 2 non-spoiling lock -> unlock -> Compare -> Summary', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const body = JSON.parse(String(init?.body ?? '{}'));
      if (body.action === 'pass2_question') {
        return {
          ok: true,
          json: async () => ({
            question: 'Why are the dot products divided by √d_k in scaled dot-product attention?',
            ladderStep: 0,
          }),
        } as Response;
      }
      if (body.action === 'pass2_check_summary') {
        return {
          ok: true,
          json: async () => ({
            checked: [
              {
                sentence: 'It beats recurrent models on every sequence task.',
                citation: 'Sec. 6',
                flag: '(!) AI: Only tested on two translation tasks and parsing.',
              },
            ],
          }),
        } as Response;
      }
      return { ok: true, json: async () => ({}) } as Response;
    });

    render(<PaperPassWorkspace />);

    // Switch to Pass 2 and verify inline Reading Pane is shown before unlocking Q&A
    const nav = screen.getByRole('navigation', { name: /Three-pass workflow/i });
    fireEvent.click(within(nav).getByRole('button', { name: /Pass 2/i }));
    expect(screen.getByText(/Reading Pane · Sec\. 3\.2\.1/i)).toBeInTheDocument();
    expect(screen.getByText(/^Read First$/i)).toBeInTheDocument();

    // Confirm reading Sec. 3.2.1 hides reading pane and unlocks Socratic dialogue
    const confirmBtn = screen.getByRole('button', {
      name: /I've read Sec\. 3\.2\.1 — Hide Text & Ask Question/i,
    });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/Why are the dot products divided by √d_k in scaled dot-product attention\?/i)
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/Reading Pane · Sec\. 3\.2\.1/i)).not.toBeInTheDocument();
    expect(screen.getByText(/^Q&A Active$/i)).toBeInTheDocument();

    // Step 1 -> Step 2: Compare
    fireEvent.click(screen.getByRole('button', { name: /Next: Compare/i }));
    expect(screen.getByRole('heading', { name: /Compare with Related Papers/i })).toBeInTheDocument();
    expect(screen.getByText(/Bahdanau et al\. \(2015\)/i)).toBeInTheDocument();

    // Step 2 -> Step 3: Summary
    fireEvent.click(screen.getByRole('button', { name: /Next: Summary/i }));
    expect(screen.getByRole('heading', { name: /Check Your Summary/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Try sample summary/i }));
    fireEvent.click(screen.getByRole('button', { name: /Check Against Paper/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/\(!\) AI: Only tested on two translation tasks and parsing\./i)
      ).toBeInTheDocument();
    });
  });

  it('navigates Pass 3 Rebuild & Diff -> Insights & Links -> Handout', () => {
    render(<PaperPassWorkspace />);

    const nav = screen.getByRole('navigation', { name: /Three-pass workflow/i });
    fireEvent.click(within(nav).getByRole('button', { name: /Pass 3/i }));

    // Step 1: Rebuild & Diff + GitHub Repo Link mode
    expect(screen.getByRole('heading', { name: /Your Reconstruction/i })).toBeInTheDocument();
    expect(screen.getByText(/Hint Only \(No Spoilers\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /GitHub Repo Link/i }));
    expect(screen.getByPlaceholderText(/github\.com\/your-name/i)).toBeInTheDocument();

    // Step 1 -> Step 2: Insights & Links
    fireEvent.click(screen.getByRole('button', { name: /Next: Insights & Links/i }));
    expect(screen.getByRole('heading', { name: /Insights Worth Remembering/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Links & Open Problems/i })).toBeInTheDocument();

    // Step 2 -> Step 3: Handout
    fireEvent.click(screen.getByRole('button', { name: /Next: Handout/i }));
    expect(
      screen.getByRole('heading', { name: /One-Page Reading-Group Handout/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copy Markdown/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Save Paper to Library/i })).toBeInTheDocument();
  });

  it('supports ProviderSettingsModal default models and MODEL_PRESETS selection', () => {
    render(<PaperPassWorkspace />);

    fireEvent.click(screen.getByTitle('Change AI Model or API Key'));
    expect(screen.getByRole('heading', { name: /Model & API Key/i })).toBeInTheDocument();

    // Gemini defaults to gemini-2.5-pro and allows switching to Gemini 2.5 Flash
    fireEvent.click(screen.getByRole('button', { name: /Google Gemini/i }));
    const getModelInput = () =>
      screen.getByPlaceholderText(/gemini-2\.5-pro|gpt-4o|claude-sonnet-4-5/i) as HTMLInputElement;
    expect(getModelInput().value).toBe('gemini-2.5-pro');
    fireEvent.click(screen.getByRole('button', { name: /Gemini 2\.5 Flash \(Fast\)/i }));
    expect(getModelInput().value).toBe('gemini-2.5-flash');

    // OpenAI defaults to gpt-4o and allows switching to o3-mini
    fireEvent.click(screen.getByRole('button', { name: /OpenAI/i }));
    expect(getModelInput().value).toBe('gpt-4o');
    fireEvent.click(screen.getByRole('button', { name: /o3-mini \(Reasoning\)/i }));
    expect(getModelInput().value).toBe('o3-mini');

    // Anthropic defaults to claude-sonnet-4-5 and allows switching to Claude Opus 4.1
    fireEvent.click(screen.getByRole('button', { name: /Anthropic/i }));
    expect(getModelInput().value).toBe('claude-sonnet-4-5');
    fireEvent.click(screen.getByRole('button', { name: /Claude Opus 4\.1 \(Max Reasoning\)/i }));
    expect(getModelInput().value).toBe('claude-opus-4-1');

    // Enter API key and save -> TopBar displays selected model
    const apiKeyInput = screen.getByPlaceholderText(/Paste your anthropic API key/i);
    fireEvent.change(apiKeyInput, { target: { value: 'sk-ant-test-key' } });
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));

    expect(screen.queryByRole('heading', { name: /Model & API Key/i })).not.toBeInTheDocument();
    expect(screen.getByTitle('Change AI Model or API Key')).toHaveTextContent('claude-opus-4-1');
  });
});
