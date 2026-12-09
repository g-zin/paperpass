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
  it('loads Vaswani 2017 in Demo Mode, switches Pass 1/2/3 tabs, toggles E-Ink mode, and enforces Pass 2 non-spoiling lock', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        question: 'Why are the dot products divided by √d_k in scaled dot-product attention?',
        ladderStep: 0,
      }),
    } as Response);

    render(<PaperPassWorkspace />);

    // Demo Mode loads Vaswani 2017 on Pass 1
    expect(screen.getByText('Attention Is All You Need')).toBeInTheDocument();
    expect(screen.getByText(/Demo Mode \(Vaswani 2017\)/i)).toBeInTheDocument();

    // E-Ink mode toggles data-eink="true" on document.documentElement
    expect(document.documentElement.getAttribute('data-eink')).toBe('false');
    const einkBtn = screen.getByTitle('Toggle High-Contrast E-Ink Reading Mode');
    fireEvent.click(einkBtn);
    expect(document.documentElement.getAttribute('data-eink')).toBe('true');
    fireEvent.click(einkBtn);
    expect(document.documentElement.getAttribute('data-eink')).toBe('false');

    // Switch to Pass 2 and verify non-spoiling lock is active
    const nav = screen.getByRole('navigation', { name: /Three-pass workflow/i });
    fireEvent.click(within(nav).getByRole('button', { name: /Pass 2/i }));
    expect(screen.getByText(/Strict Non-Spoiling Guardrail Active/i)).toBeInTheDocument();

    // Confirm reading §3.2.1 unlocks Socratic dialogue
    const confirmBtn = screen.getByRole('button', {
      name: /I've read §3\.2\.1 — Ask Me a Question/i,
    });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/Why are the dot products divided by √d_k in scaled dot-product attention\?/i)
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/Strict Non-Spoiling Guardrail Active/i)).not.toBeInTheDocument();

    // Switch to Pass 3 cleanly
    fireEvent.click(within(nav).getByRole('button', { name: /Pass 3/i }));
    expect(screen.getByText(/Stuck\? Hint-Only Coach/i)).toBeInTheDocument();

    // Switch back to Pass 1 cleanly
    fireEvent.click(within(nav).getByRole('button', { name: /Pass 1/i }));
    expect(screen.getByText('Attention Is All You Need')).toBeInTheDocument();
  });
});
