import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  DEMO_PAPER,
  DEMO_PASS1,
  DEMO_PASS2_CONNECTIONS,
  DEMO_PASS2_STORY,
  DEMO_PASS3,
} from '@/lib/demo-data';
import {
  generateNuggetsMarkdown,
  generatePass1Markdown,
  generatePass2Markdown,
} from '@/lib/markdown-export';
import { extractReferencesSection } from '@/lib/library-match';
import { LibraryEntry, Pass2Data } from '@/lib/types';
import { Pass1View } from '@/components/Pass1View';
import { PaperPassWorkspace } from '@/components/PaperPassWorkspace';

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  document.documentElement.removeAttribute('data-eink');
});

describe('Obsidian Markdown exporters', () => {
  it('generates Pass 1 Markdown with Five Cs, wikilinks, highlights, and reading plan', () => {
    const md = generatePass1Markdown(DEMO_PAPER, DEMO_PASS1);
    expect(md).toContain(
      '# Zhili Zeng 2024 - How Trustworthy is Your CI Accelerator? A Comparison of the Trustworthiness of CI Acceleration Products'
    );
    expect(md).toContain('## Five Cs');
    expect(md).toContain(
      '[[Accelerating Continuous Integration by Caching Environments and Inferring Dependencies]]'
    );
    expect(md).toContain('**[RESEARCH_QUESTION]**');
    expect(md).toContain('## Reading plan for Pass 2');
  });

  it('generates Pass 2 Markdown with Q&A quotes, checked summary flags, and connections', () => {
    const pass2: Pass2Data = {
      sectionsRead: ['sec-1'],
      activeSectionId: 'sec-1',
      qaHistory: [
        {
          id: 'q1',
          sectionId: 'sec-1',
          sectionLabel: 'Sec. I',
          role: 'ai',
          content: 'How do PA and ML acceleration products decide which tests to skip?',
          quote: 'Program Analysis (PA) acceleration products rely on rule-based analysis conducted before the build process.',
          location: 'Sec. I',
        },
        {
          id: 'u1',
          sectionId: 'sec-1',
          sectionLabel: 'Sec. I',
          role: 'user',
          content: 'PA uses dependency graphs; ML uses historical commit/test data.',
        },
      ],
      connections: DEMO_PASS2_CONNECTIONS,
      userSummary: '',
      checkedSummary: [
        {
          sentence: 'PA is 100% consistent across every language.',
          citation: 'Sec. II-A, Sec. III',
          flag: '(!) AI: Only evaluates Python/pytest projects and PA aligns 40%–76% of failing builds.',
        },
      ],
    };

    const md = generatePass2Markdown(DEMO_PAPER, pass2);
    expect(md).toContain('## Q&A');
    expect(md).toContain('rule-based analysis conducted before the build process');
    expect(md).toContain('(!) AI: Only evaluates Python/pytest projects');
    expect(md).toContain('[[Gallaba et al. (2021) — Accelerating CI by Caching & Inferring Dependencies]]');
  });

  it('generates Nuggets Markdown only for kept nuggets and accepted links', () => {
    const md = generateNuggetsMarkdown(DEMO_PAPER, DEMO_PASS3);
    expect(md).toContain('# PA aligns +43.83pp more often than ML on failing builds');
    expect(md).toContain('## Accepted Links');
    expect(md).toContain('[[Gallaba 2021 - Accelerating CI]]');
    // Proposed nugget (nug-4) must not be exported
    expect(md).not.toContain('Developers prefer a correct build over a fast one');

    const emptyMd = generateNuggetsMarkdown(DEMO_PAPER, {
      ...DEMO_PASS3,
      nuggets: DEMO_PASS3.nuggets.map((n) => ({ ...n, status: 'proposed' })),
    });
    expect(emptyMd).toContain('No nuggets marked as kept yet');
  });

  it('normalizes legacy § / §§ references to Sec. / Secs. in Pass 1, Pass 2, and Nuggets Markdown exports', () => {
    const pass1WithSymbols = {
      ...DEMO_PASS1,
      fiveCs: {
        ...DEMO_PASS1.fiveCs,
        contributions: 'Evaluates CI alignment across §III–§IV and §II-A.',
      },
      highlights: [
        {
          id: 'hl-sym',
          category: 'evidence' as const,
          quote: 'Results in §§3–4 show strong PA alignment.',
          section: '§III',
        },
      ],
      readingPlan: {
        questions: ['How does §II-A filter repos?'],
        lookups: ['Check Sec. §IV metrics'],
      },
    };
    const md1 = generatePass1Markdown(DEMO_PAPER, pass1WithSymbols);
    expect(md1).not.toContain('§');
    expect(md1).toContain('Secs. III–IV and Sec. II-A');
    expect(md1).toContain('(Sec. III)');
    expect(md1).toContain('Secs. 3–4');
    expect(md1).toContain('Sec. IV metrics');

    const pass2WithSymbols: Pass2Data = {
      sectionsRead: ['sec-1'],
      activeSectionId: 'sec-1',
      qaHistory: [
        {
          id: 'q1',
          sectionId: 'sec-1',
          sectionLabel: '§I',
          role: 'ai',
          content: 'What happens in §II-A–§II-D?',
          quote: 'Quoted from §II-A.',
          location: '§II-A',
        },
      ],
      connections: [],
      userSummary: '',
      checkedSummary: [
        {
          sentence: 'PA aligns better.',
          citation: '§III–§IV',
          flag: '(!) AI: Check §V threats.',
        },
      ],
    };
    const md2 = generatePass2Markdown(DEMO_PAPER, pass2WithSymbols);
    expect(md2).not.toContain('§');
    expect(md2).toContain('AI (Sec. I)');
    expect(md2).toContain('Secs. II-A–II-D');
    expect(md2).toContain('[Secs. III–IV]');
    expect(md2).toContain('Sec. V threats');

    const pass3WithSymbols = {
      ...DEMO_PASS3,
      nuggets: [
        {
          ...DEMO_PASS3.nuggets[0],
          status: 'kept' as const,
          sourceRef: '[[Zeng 2024]] §III–§IV',
          synthesis: 'Demonstrated in §III.',
        },
      ],
    };
    const md3 = generateNuggetsMarkdown(DEMO_PAPER, pass3WithSymbols);
    expect(md3).not.toContain('§');
    expect(md3).toContain('Source: [[Zeng 2024]] Secs. III–IV');
    expect(md3).toContain('Demonstrated in Sec. III.');
  });
});

describe('Pass1View PDF-resilient highlighting & Sec. formatting', () => {
  it('renders inline <mark> highlights on wrapped/hyphenated/ligature PDF text, reports unmatched quotes, and strips § badges', () => {
    const pdfPaper = {
      ...DEMO_PAPER,
      rawText: [
        'Abstract',
        'We ﬁnd that automat-\nically detected “flaky” builds undermine developer trust across non-\ndeterministic CI runs.',
        '',
        'Section 1 Introduction',
        'Our evaluation replays failing commits\nunder rule-based and learned accelerators.',
      ].join('\n'),
    };
    const pdfPass1 = {
      ...DEMO_PASS1,
      highlights: [
        {
          id: 'hl-pdf-1',
          category: 'evidence' as const,
          quote:
            'We find that automatically detected "flaky" builds undermine developer trust across non-deterministic CI runs.',
          section: '§I',
        },
        {
          id: 'hl-pdf-2',
          category: 'claim' as const,
          quote: 'Our evaluation replays failing commits under rule-based and learned accelerators.',
          section: '§II-A–§II-D',
        },
        {
          id: 'hl-missing',
          category: 'assumption' as const,
          quote: 'This assumption sentence was paraphrased and is absent from the extracted PDF text.',
          section: '§IV',
        },
      ],
    };

    const { container } = render(
      <Pass1View
        paper={pdfPaper}
        pass1={pdfPass1}
        verifiedCs={{}}
        onToggleVerifyC={vi.fn()}
        onUpdatePass1={vi.fn()}
        onProceedToPass2={vi.fn()}
        onExportMarkdown={vi.fn()}
      />
    );

    // Navigate to Step 3: Highlights
    fireEvent.click(screen.getByRole('button', { name: /3\s*Highlights/i }));
    expect(screen.getByRole('heading', { name: /4-Color Verbatim Highlights/i })).toBeInTheDocument();

    // Verify matched count readout (2 of 3 matched inline)
    expect(screen.getByText(/2 of 3/i)).toBeInTheDocument();

    // Verify inline <mark> spans rendered with normalized Sec. / Secs. titles (no §)
    const marks = container.querySelectorAll('mark');
    expect(marks).toHaveLength(2);
    expect(marks[0].textContent).toContain('automat-\nically');
    expect(marks[0].getAttribute('title')).toBe('Evidence (Sec. I)');
    expect(marks[1].getAttribute('title')).toBe('Claim (Secs. II-A–II-D)');

    // Verify unmatched quote fallback box shows Sec. IV without §
    expect(screen.getByText(/1 quote not matched verbatim in the extracted text/i)).toBeInTheDocument();
    expect(screen.getByText('Sec. IV')).toBeInTheDocument();
    expect(container.textContent).not.toContain('§');
  });
});

describe('PaperPassWorkspace UI integration', () => {
  it('loads Zeng et al. (2024) in Demo Mode, toggles E-Ink mode, and navigates Pass 1 step-by-step', () => {
    render(<PaperPassWorkspace />);

    // Demo Mode loads Zeng et al. (2024) on Pass 1
    expect(
      screen.getByText(
        'How Trustworthy is Your CI Accelerator? A Comparison of the Trustworthiness of CI Acceleration Products'
      )
    ).toBeInTheDocument();
    expect(screen.getByTitle('Change AI Model or API Key')).toHaveTextContent(/Demo/i);

    // E-Ink mode toggles data-eink="true" via the Tools dropdown menu
    expect(document.documentElement.getAttribute('data-eink')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: /Tools/i }));
    const einkBtn = screen.getByRole('button', { name: /E-Ink Reading Mode/i });
    expect(einkBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(einkBtn);
    expect(document.documentElement.getAttribute('data-eink')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /Tools/i }));
    fireEvent.click(screen.getByRole('button', { name: /E-Ink Reading Mode/i }));
    expect(document.documentElement.getAttribute('data-eink')).toBe('false');

    // Pass 1 Step 1: Background (Look up reveals concise Scholar link, Skip dims row)
    expect(screen.getByRole('heading', { name: /Assumed Background/i })).toBeInTheDocument();
    const scholarLink = screen.getByRole('link', { name: /Search on Scholar/i });
    expect(scholarLink).toHaveAttribute('target', '_blank');
    expect(scholarLink).toHaveAttribute('rel', 'noopener noreferrer');
    const href = scholarLink.getAttribute('href') || '';
    expect(href).toContain('https://scholar.google.com/scholar?q=');
    expect(href).not.toContain('ESEC');
    expect(href).not.toContain('SANER');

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
            question:
              'What is the fundamental difference between how PA and ML acceleration products decide which tests to skip?',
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
                sentence: 'PA is 100% consistent across every language.',
                citation: 'Sec. II-A, Sec. III',
                flag: '(!) AI: Only evaluates Python/pytest projects and PA aligns 40%–76% of failing builds.',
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
    expect(screen.getByText(/Reading Pane · Sec\. I/i)).toBeInTheDocument();
    expect(screen.getByText(/^Read First$/i)).toBeInTheDocument();

    // Confirm reading Sec. I hides reading pane and unlocks Socratic dialogue
    const confirmBtn = screen.getByRole('button', {
      name: /I've read Sec\. I — Hide Text & Ask Question/i,
    });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(
        screen.getByText(
          /What is the fundamental difference between how PA and ML acceleration products decide which tests to skip\?/i
        )
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/Reading Pane · Sec\. I/i)).not.toBeInTheDocument();
    expect(screen.getByText(/^Q&A Active$/i)).toBeInTheDocument();

    // Step 1 -> Step 2: Compare
    fireEvent.click(screen.getByRole('button', { name: /Next: Compare/i }));
    expect(screen.getByRole('heading', { name: /Compare with Related Papers/i })).toBeInTheDocument();
    expect(screen.getByText(/Gallaba et al\. \(2021\)/i)).toBeInTheDocument();

    // Step 2 -> Step 3: Summary
    fireEvent.click(screen.getByRole('button', { name: /Next: Summary/i }));
    expect(screen.getByRole('heading', { name: /Check Your Summary/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Try sample summary/i }));
    fireEvent.click(screen.getByRole('button', { name: /Check Against Paper/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/\(!\) AI: Only evaluates Python\/pytest projects/i)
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

  it('supports selecting Antigravity CLI, switching presets, saving without API key, and displaying model in TopBar', () => {
    render(<PaperPassWorkspace />);

    fireEvent.click(screen.getByTitle('Change AI Model or API Key'));
    expect(screen.getByRole('heading', { name: /Model & API Key/i })).toBeInTheDocument();

    // Select Antigravity CLI -> defaults to gemini-4-neon-high and hides API key input
    fireEvent.click(screen.getByRole('button', { name: /Antigravity CLI/i }));
    const modelInput = screen.getByLabelText(/Model ID/i) as HTMLInputElement;
    expect(modelInput.value).toBe('gemini-4-neon-high');
    expect(screen.queryByLabelText(/^API Key$/i)).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/Paste your .* API key/i)).not.toBeInTheDocument();
    expect(screen.getByText(/no API key required/i)).toBeInTheDocument();

    // Switch between Antigravity presets
    fireEvent.click(screen.getByRole('button', { name: /Gemini Carbon High \(Frontier\)/i }));
    expect(modelInput.value).toBe('gemini-4-carbon-high');

    fireEvent.click(screen.getByRole('button', { name: /Gemini Hydrogen High \(Fast\)/i }));
    expect(modelInput.value).toBe('gemini-4-hydrogen-high');

    // Saving works WITHOUT an API key and persists cleanly with empty apiKey
    fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));
    expect(screen.queryByRole('heading', { name: /Model & API Key/i })).not.toBeInTheDocument();

    const providerBtn = screen.getByTitle('Change AI Model or API Key');
    expect(providerBtn).toHaveTextContent('gemini-4-hydrogen-high');
    expect(providerBtn).toHaveTextContent('AGY');

    const stored = JSON.parse(localStorage.getItem('paperpass_provider_v1') || '{}') as {
      provider?: string;
      apiKey?: string;
      model?: string;
    };
    expect(stored).toEqual({
      provider: 'antigravity',
      apiKey: '',
      model: 'gemini-4-hydrogen-high',
    });
  });

  it('sends library authors to Pass 1 API and live-displays deterministically matched library references in Pass 1 Step 2', async () => {
    localStorage.setItem(
      'paperpass_library_v1',
      JSON.stringify([
        {
          id: 'lib-maipradit-2020',
          title: 'Repeated Builds During Code Review:\nAn Empirical Study of the OpenStack Community',
          authors: 'Rungroj Maipradit, Hideaki Hata, Kenichi Matsumoto',
          year: 2020,
          decision: 'continue',
          nuggetsCount: 2,
          savedAt: '2026-02-01',
          fiveCsSummary: 'Analyzes repeated builds in OpenStack code review.',
        },
      ])
    );

    const paperBodyWithRefs = [
      'I. INTRODUCTION',
      'We investigate repeated CI rechecks in OpenStack code reviews [11].',
      '',
      'VII. REFERENCES',
      '[11] R. Maipradit, H. Hata, and K. Matsumoto, "Repeated Builds During Code Review: An Empirical Study of the OpenStack Community," in Proc. MSR, 2020.',
    ].join('\n');

    let capturedLibraryTitles: string[] | undefined;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const target = String(url);
      if (target === '/api/ingest') {
        return {
          ok: true,
          json: async () => ({
            title: 'Brus et al. ASE 2025 Study',
            rawText: paperBodyWithRefs,
            sections: [
              { id: 'sec-1', label: 'Sec. I', title: 'Introduction', excerpt: 'We investigate repeated CI rechecks.' },
            ],
          }),
        } as Response;
      }
      if (target === '/api/agent') {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          action?: string;
          libraryTitles?: string[];
        };
        if (body.action === 'pass1') {
          capturedLibraryTitles = body.libraryTitles;
          return {
            ok: true,
            json: async () => ({
              title: 'Brus et al. ASE 2025 Study',
              authors: 'Brus et al.',
              year: 2025,
              venue: 'ASE 2025',
              abstract: 'We investigate repeated CI rechecks in OpenStack code reviews.',
              sections: [
                { id: 'sec-1', label: 'Sec. I', title: 'Introduction', excerpt: 'We investigate repeated CI rechecks.' },
              ],
              pass1: {
                ...DEMO_PASS1,
                innerRing: [
                  {
                    id: 'in-ai-truncated',
                    title: 'Repeated Builds During Code Review: An Empirical Study of the OpenStack Community',
                    authors: 'Maipradit et al.',
                    year: 2020,
                    relation: 'Citation cannot be verified because references were truncated.',
                    ring: 'inner',
                  },
                ],
              },
            }),
          } as Response;
        }
      }
      return { ok: true, json: async () => ({}) } as Response;
    });

    render(<PaperPassWorkspace />);

    // Allow microtask localStorage hydration to settle before ingesting
    fireEvent.click(screen.getByRole('button', { name: /Tools/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Personal Library/i })).toHaveTextContent('1');
    });
    fireEvent.click(screen.getByRole('button', { name: /Tools/i }));

    fireEvent.click(screen.getByRole('button', { name: /Load Paper/i }));
    fireEvent.click(screen.getByRole('button', { name: /Paste Text/i }));
    fireEvent.change(screen.getByPlaceholderText(/How to Read a Paper Using AI/i), {
      target: { value: 'Brus et al. ASE 2025 Study' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Paste abstract and sections here/i), {
      target: { value: paperBodyWithRefs },
    });
    fireEvent.click(screen.getByRole('button', { name: /Run Pass 1/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Brus et al\. ASE 2025 Study/i })).toBeInTheDocument();
    });

    expect(capturedLibraryTitles).toEqual([
      'Repeated Builds During Code Review: An Empirical Study of the OpenStack Community — Rungroj Maipradit, Hideaki Hata, Kenichi Matsumoto (2020)',
    ]);

    // Step 1 -> Step 2: Context should display the upgraded deterministic [11] inner-ring match
    fireEvent.click(screen.getByRole('button', { name: /Next: Context/i }));
    expect(screen.getByRole('heading', { name: /Place in Context/i })).toBeInTheDocument();
    expect(
      screen.getByText(/Repeated Builds During Code Review: An Empirical Study of the OpenStack Community/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Cited in this paper \(\[11\]\) — verified from full paper text & your personal library\./i)
    ).toBeInTheDocument();
  });

  it('saves the open paper from the header Save to Library button, toggles to In Library, and persists referencesText to localStorage', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    render(<PaperPassWorkspace />);

    const paperHeader = screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement;
    const saveBtn = within(paperHeader).getByRole('button', { name: /Save to Library/i });
    fireEvent.click(saveBtn);

    // Immediately displays saved confirmation
    expect(within(paperHeader).getByRole('button', { name: /Saved to Library!/i })).toBeInTheDocument();

    // Persists entry with referencesText into localStorage
    const stored = JSON.parse(localStorage.getItem('paperpass_library_v1') || '[]') as LibraryEntry[];
    const savedDemo = stored.find((entry) => entry.id === DEMO_PAPER.id);
    expect(savedDemo).toBeDefined();
    expect(savedDemo?.title).toBe(DEMO_PAPER.title);
    expect(savedDemo?.referencesText).toBe(extractReferencesSection(DEMO_PAPER.rawText));
    expect(savedDemo?.referencesText).toContain('Section IV: Conclusion');

    // After the brief notice timeout, button settles on "In Library"
    act(() => {
      vi.advanceTimersByTime(2500);
    });
    expect(within(paperHeader).getByRole('button', { name: /^In Library$/i })).toBeInTheDocument();

    // Clicking again deduplicates instead of creating duplicate entries
    fireEvent.click(within(paperHeader).getByRole('button', { name: /^In Library$/i }));
    const storedAfterSecondClick = JSON.parse(
      localStorage.getItem('paperpass_library_v1') || '[]'
    ) as LibraryEntry[];
    expect(storedAfterSecondClick.filter((entry) => entry.id === DEMO_PAPER.id)).toHaveLength(1);
  });

  it('falls back to compact localStorage persistence without referencesText when storage quota is exceeded', () => {
    render(<PaperPassWorkspace />);

    const originalSetItem = Storage.prototype.setItem;
    let firstLibraryWrite = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
      this: Storage,
      key: string,
      value: string
    ) {
      if (key === 'paperpass_library_v1' && firstLibraryWrite) {
        firstLibraryWrite = false;
        throw new DOMException('QuotaExceededError', 'QuotaExceededError');
      }
      return originalSetItem.call(this, key, value);
    });

    const paperHeader = screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement;
    fireEvent.click(within(paperHeader).getByRole('button', { name: /Save to Library/i }));

    const stored = JSON.parse(localStorage.getItem('paperpass_library_v1') || '[]') as LibraryEntry[];
    const savedDemo = stored.find((entry) => entry.id === DEMO_PAPER.id);
    expect(savedDemo).toBeDefined();
    expect(savedDemo?.referencesText).toBeUndefined();
  });

  it('adds a paper manually via Tools -> Personal Library and immediately surfaces it in Pass 1 Step 2 (In Your Library)', async () => {
    const paperBodyWithRefs = [
      'I. INTRODUCTION',
      'We analyze repeated CI builds in OpenStack following prior work [11].',
      '',
      'VII. REFERENCES',
      '[11] R. Maipradit, H. Hata, and K. Matsumoto, "Repeated Builds During Code Review: An Empirical Study of the OpenStack Community," in Proc. MSR, 2020.',
    ].join('\n');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const target = String(url);
      if (target === '/api/ingest') {
        return {
          ok: true,
          json: async () => ({
            title: 'Brus et al. ASE 2025 Study',
            rawText: paperBodyWithRefs,
            sections: [
              { id: 'sec-1', label: 'Sec. I', title: 'Introduction', excerpt: 'We analyze repeated CI builds.' },
            ],
          }),
        } as Response;
      }
      if (target === '/api/agent') {
        const body = JSON.parse(String(init?.body ?? '{}')) as { action?: string };
        if (body.action === 'pass1') {
          return {
            ok: true,
            json: async () => ({
              title: 'Brus et al. ASE 2025 Study',
              authors: 'Brus et al.',
              year: 2025,
              venue: 'ASE 2025',
              abstract: 'We analyze repeated CI builds in OpenStack.',
              sections: [
                { id: 'sec-1', label: 'Sec. I', title: 'Introduction', excerpt: 'We analyze repeated CI builds.' },
              ],
              pass1: {
                ...DEMO_PASS1,
                innerRing: [],
              },
            }),
          } as Response;
        }
      }
      return { ok: true, json: async () => ({}) } as Response;
    });

    render(<PaperPassWorkspace />);

    // Load a paper whose references cite Maipradit et al. [11], with no initial inner-ring matches
    fireEvent.click(screen.getByRole('button', { name: /Load Paper/i }));
    fireEvent.click(screen.getByRole('button', { name: /Paste Text/i }));
    fireEvent.change(screen.getByPlaceholderText(/How to Read a Paper Using AI/i), {
      target: { value: 'Brus et al. ASE 2025 Study' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Paste abstract and sections here/i), {
      target: { value: paperBodyWithRefs },
    });
    fireEvent.click(screen.getByRole('button', { name: /Run Pass 1/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Brus et al\. ASE 2025 Study/i })).toBeInTheDocument();
    });

    // Navigate to Pass 1 Step 2 (Place in Context) — initially no library matches
    fireEvent.click(screen.getByRole('button', { name: /Next: Context/i }));
    expect(screen.getByRole('heading', { name: /Place in Context/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /In Your Library/i })).toBeInTheDocument();
    expect(screen.getByText(/No linked papers in your library yet\./i)).toBeInTheDocument();

    // Open Tools -> Personal Library and add the cited paper via the inline form
    fireEvent.click(screen.getByRole('button', { name: /Tools/i }));
    fireEvent.click(screen.getByRole('button', { name: /Personal Library/i }));

    const dialog = screen.getByRole('dialog', { name: /Personal Library/i });
    fireEvent.click(within(dialog).getByRole('button', { name: /Add Paper to Library/i }));

    fireEvent.change(within(dialog).getByLabelText(/Paper title/i), {
      target: {
        value: 'Repeated Builds During Code Review: An Empirical Study of the OpenStack Community',
      },
    });
    fireEvent.change(within(dialog).getByLabelText(/Authors/i), {
      target: { value: 'Rungroj Maipradit, Hideaki Hata, Kenichi Matsumoto' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Publication year/i), {
      target: { value: '2020' },
    });
    fireEvent.change(within(dialog).getByLabelText(/One-line takeaway/i), {
      target: { value: 'Empirical study of repeated CI builds in OpenStack.' },
    });

    fireEvent.click(within(dialog).getByRole('button', { name: /^Save to Library$/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /Close library drawer/i }));

    // Immediately appears in Pass 1 Step 2 -> In Your Library without re-running Pass 1
    expect(screen.queryByText(/No linked papers in your library yet\./i)).not.toBeInTheDocument();
    const inYourLibraryHeading = screen.getByRole('heading', { name: /In Your Library/i });
    const inYourLibrarySection = inYourLibraryHeading.parentElement as HTMLElement;
    expect(
      within(inYourLibrarySection).getByText(
        /Repeated Builds During Code Review: An Empirical Study of the OpenStack Community \(2020\)/i
      )
    ).toBeInTheDocument();
    expect(
      within(inYourLibrarySection).getByText(
        /Cited in this paper \(\[11\]\) — verified from full paper text & your personal library\./i
      )
    ).toBeInTheDocument();
  });

  it('preserves distinct non-Latin titles in Personal Library without false empty-key deduplication', () => {
    render(<PaperPassWorkspace />);

    fireEvent.click(screen.getByRole('button', { name: /Tools/i }));
    fireEvent.click(screen.getByRole('button', { name: /Personal Library/i }));

    const dialog = screen.getByRole('dialog', { name: /Personal Library/i });

    // Add first non-Latin title (Arabic)
    fireEvent.click(within(dialog).getByRole('button', { name: /Add Paper to Library/i }));
    fireEvent.change(within(dialog).getByLabelText(/Paper title/i), {
      target: { value: 'تحليل أخطاء التكامل المستمر' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /^Save to Library$/i }));

    // Add second distinct non-Latin title (CJK)
    fireEvent.click(within(dialog).getByRole('button', { name: /Add Paper to Library/i }));
    fireEvent.change(within(dialog).getByLabelText(/Paper title/i), {
      target: { value: '継続的インテグレーションの最適化' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /^Save to Library$/i }));

    expect(within(dialog).getByText(/تحليل أخطاء التكامل المستمر/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/継続的インテグレーションの最適化/i)).toBeInTheDocument();
  });

  it('supports multi-PDF / folder import in LibraryDrawer: filters non-PDFs, respects unchecked files, tolerates partial failure, deduplicates, and surfaces cited PDFs in Pass 1 Step 2', async () => {
    const paperBodyWithRefs = [
      'I. INTRODUCTION',
      'We analyze repeated CI builds in OpenStack following prior work [11].',
      '',
      'VII. REFERENCES',
      '[11] R. Maipradit, H. Hata, and K. Matsumoto, "Repeated Builds During Code Review: An Empirical Study of the OpenStack Community," in Proc. MSR, 2020.',
    ].join('\n');

    // Seed an existing entry with referencesText to verify batch deduplication preserves referencesText
    localStorage.setItem(
      'paperpass_library_v1',
      JSON.stringify([
        {
          id: 'lib-existing-gallaba',
          title: 'Accelerating Continuous Integration by Caching Environments',
          authors: 'Kezia Gallaba',
          year: 2021,
          decision: 'continue',
          nuggetsCount: 3,
          savedAt: '2026-01-10',
          fiveCsSummary: 'Old summary',
          referencesText: 'REFERENCES\n[1] Existing preserved reference text.',
        },
      ])
    );

    const uploadedLibraryFiles: Array<{ name: string; mode: FormDataEntryValue | null }> = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const target = String(url);
      if (target === '/api/ingest') {
        if (init?.body instanceof FormData) {
          const uploadedFile = init.body.get('file') as File;
          const mode = init.body.get('mode');
          uploadedLibraryFiles.push({ name: uploadedFile.name, mode });

          if (uploadedFile.name === 'scanned_broken.pdf') {
            return {
              ok: false,
              status: 422,
              json: async () => ({
                error: 'Could not extract text from this PDF (it may be scanned/image-only).',
              }),
            } as Response;
          }
          if (uploadedFile.name === 'maipradit_2020.pdf') {
            return {
              ok: true,
              json: async () => ({
                title: 'Repeated Builds During Code Review: An Empirical Study of the OpenStack Community',
                authors: 'Rungroj Maipradit, Hideaki Hata, Kenichi Matsumoto',
                year: 2020,
                fiveCsSummary: 'Empirical study of repeated CI builds in OpenStack.',
                referencesText: 'REFERENCES\n[1] Hilton et al.',
              }),
            } as Response;
          }
          if (uploadedFile.name === 'gallaba_dup.pdf') {
            return {
              ok: true,
              json: async () => ({
                title: 'Accelerating Continuous Integration by Caching Environments',
                authors: 'Kezia Gallaba, Shane McIntosh',
                year: 2021,
                fiveCsSummary: 'Updated summary from folder import.',
              }),
            } as Response;
          }
        }
        return {
          ok: true,
          json: async () => ({
            title: 'Brus et al. ASE 2025 Study',
            rawText: paperBodyWithRefs,
            sections: [
              { id: 'sec-1', label: 'Sec. I', title: 'Introduction', excerpt: 'We analyze repeated CI builds.' },
            ],
          }),
        } as Response;
      }
      if (target === '/api/agent') {
        const body = JSON.parse(String(init?.body ?? '{}')) as { action?: string };
        if (body.action === 'pass1') {
          return {
            ok: true,
            json: async () => ({
              title: 'Brus et al. ASE 2025 Study',
              authors: 'Brus et al.',
              year: 2025,
              venue: 'ASE 2025',
              abstract: 'We analyze repeated CI builds in OpenStack.',
              sections: [
                { id: 'sec-1', label: 'Sec. I', title: 'Introduction', excerpt: 'We analyze repeated CI builds.' },
              ],
              pass1: {
                ...DEMO_PASS1,
                innerRing: [],
              },
            }),
          } as Response;
        }
      }
      return { ok: true, json: async () => ({}) } as Response;
    });

    render(<PaperPassWorkspace />);

    // Wait for localStorage hydration
    fireEvent.click(screen.getByRole('button', { name: /Tools/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Personal Library/i })).toHaveTextContent('1');
    });
    fireEvent.click(screen.getByRole('button', { name: /Tools/i }));

    // Load a paper whose references cite Maipradit et al. [11]
    fireEvent.click(screen.getByRole('button', { name: /Load Paper/i }));
    fireEvent.click(screen.getByRole('button', { name: /Paste Text/i }));
    fireEvent.change(screen.getByPlaceholderText(/How to Read a Paper Using AI/i), {
      target: { value: 'Brus et al. ASE 2025 Study' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Paste abstract and sections here/i), {
      target: { value: paperBodyWithRefs },
    });
    fireEvent.click(screen.getByRole('button', { name: /Run Pass 1/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Brus et al\. ASE 2025 Study/i })).toBeInTheDocument();
    });

    // Open Pass 1 Step 2 (Context) — initially no library matches
    fireEvent.click(screen.getByRole('button', { name: /Next: Context/i }));
    expect(screen.getByText(/No linked papers in your library yet\./i)).toBeInTheDocument();

    // Open Tools -> Personal Library
    fireEvent.click(screen.getByRole('button', { name: /Tools/i }));
    fireEvent.click(screen.getByRole('button', { name: /Personal Library/i }));

    const dialog = screen.getByRole('dialog', { name: /Personal Library/i });
    const folderInput = within(dialog).getByLabelText(/Select folder of PDF files/i);

    const pdfGood = new File(['%PDF-1.4 good'], 'maipradit_2020.pdf', { type: 'application/pdf' });
    const pdfFail = new File(['%PDF-1.4 scan'], 'scanned_broken.pdf', { type: 'application/pdf' });
    const pdfSkip = new File(['%PDF-1.4 skip'], 'unchecked_paper.pdf', { type: 'application/pdf' });
    const pdfDup = new File(['%PDF-1.4 dup'], 'gallaba_dup.pdf', { type: 'application/pdf' });
    const nonPdfTxt = new File(['readme notes'], 'notes.txt', { type: 'text/plain' });
    const nonPdfPng = new File(['png'], 'diagram.png', { type: 'image/png' });

    fireEvent.change(folderInput, {
      target: { files: [pdfGood, pdfFail, pdfSkip, pdfDup, nonPdfTxt, nonPdfPng] },
    });

    // Non-PDFs are filtered out and reported
    expect(within(dialog).getByText(/4 PDFs ready to import/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Skipped 2 non-PDF file\(s\)\./i)).toBeInTheDocument();
    expect(within(dialog).queryByText('notes.txt')).not.toBeInTheDocument();

    // Uncheck 1 staged PDF
    const skipCheckbox = within(dialog).getByLabelText(/unchecked_paper\.pdf/i);
    fireEvent.click(skipCheckbox);
    expect(within(dialog).getByRole('button', { name: /Import 3 PDFs to Library/i })).toBeInTheDocument();

    // Run sequential batch import
    fireEvent.click(within(dialog).getByRole('button', { name: /Import 3 PDFs to Library/i }));

    await waitFor(() => {
      expect(
        within(dialog).getByText(
          /Imported 2 papers \(1 skipped: unreadable, scanned, or >18 MB PDF\)\./i
        )
      ).toBeInTheDocument();
    });

    // Confirm sequential uploads used mode=library and omitted the unchecked PDF
    expect(uploadedLibraryFiles).toEqual([
      { name: 'maipradit_2020.pdf', mode: 'library' },
      { name: 'scanned_broken.pdf', mode: 'library' },
      { name: 'gallaba_dup.pdf', mode: 'library' },
    ]);

    // Verify batch deduplication updated Gallaba in place without creating duplicates and preserved referencesText
    const stored = JSON.parse(localStorage.getItem('paperpass_library_v1') || '[]') as LibraryEntry[];
    expect(stored).toHaveLength(2);
    const gallabaEntries = stored.filter((e) =>
      e.title.includes('Accelerating Continuous Integration by Caching Environments')
    );
    expect(gallabaEntries).toHaveLength(1);
    expect(gallabaEntries[0].authors).toBe('Kezia Gallaba, Shane McIntosh');
    expect(gallabaEntries[0].nuggetsCount).toBe(3);
    expect(gallabaEntries[0].referencesText).toBe('REFERENCES\n[1] Existing preserved reference text.');

    // Close drawer -> imported cited paper immediately surfaces in Pass 1 Step 2 (In Your Library)
    fireEvent.click(within(dialog).getByRole('button', { name: /Close library drawer/i }));
    expect(screen.queryByText(/No linked papers in your library yet\./i)).not.toBeInTheDocument();
    const inYourLibrarySection = screen.getByRole('heading', { name: /In Your Library/i })
      .parentElement as HTMLElement;
    expect(
      within(inYourLibrarySection).getByText(
        /Repeated Builds During Code Review: An Empirical Study of the OpenStack Community \(2020\)/i
      )
    ).toBeInTheDocument();
    expect(
      within(inYourLibrarySection).getByText(
        /Cited in this paper \(\[11\]\) — verified from full paper text & your personal library\./i
      )
    ).toBeInTheDocument();
  });

  it('displays an error banner in LibraryDrawer when only non-PDF files are selected', () => {
    render(<PaperPassWorkspace />);

    fireEvent.click(screen.getByRole('button', { name: /Tools/i }));
    fireEvent.click(screen.getByRole('button', { name: /Personal Library/i }));

    const dialog = screen.getByRole('dialog', { name: /Personal Library/i });
    const filesInput = within(dialog).getByLabelText(/Select multiple PDF files/i);

    const txtFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    const mdFile = new File(['# doc'], 'readme.md', { type: 'text/markdown' });

    fireEvent.change(filesInput, {
      target: { files: [txtFile, mdFile] },
    });

    expect(
      within(dialog).getByText(/No PDF files were found in your selection\./i)
    ).toBeInTheDocument();
    expect(within(dialog).queryByText(/ready to import/i)).not.toBeInTheDocument();
  });

  it('renders Pass 2 Plain-English Story Mode sections, analogy, glossary, watch-outs, Hide/Show toggle, Regenerate, and paper-switch reset', async () => {
    let storyCallCount = 0;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const target = String(url);
      if (target === '/api/agent') {
        const body = JSON.parse(String(init?.body ?? '{}')) as { action?: string };
        if (body.action === 'pass2_story') {
          storyCallCount += 1;
          if (storyCallCount === 1) {
            return {
              ok: true,
              json: async () => ({
                ...DEMO_PASS2_STORY,
                headline: 'First Story: CI shortcuts in §I–§IV explained simply.',
                discoveries: [...DEMO_PASS2_STORY.discoveries, '', 123],
                jargonGlossary: [
                  ...DEMO_PASS2_STORY.jargonGlossary,
                  { term: 'Broken entry' },
                  null,
                ],
              }),
            } as Response;
          }
          return {
            ok: true,
            json: async () => ({
              ...DEMO_PASS2_STORY,
              headline: 'Regenerated Story: Fresh plain-English walkthrough.',
            }),
          } as Response;
        }
        if (body.action === 'pass1') {
          return {
            ok: true,
            json: async () => ({
              title: 'Switched Paper Title',
              authors: 'Jane Doe',
              year: 2025,
              venue: 'ICSE 2025',
              abstract: 'Switched paper abstract.',
              sections: [
                { id: 'sec-new-1', label: 'Sec. I', title: 'Intro', excerpt: 'Switched excerpt.' },
              ],
              pass1: DEMO_PASS1,
            }),
          } as Response;
        }
      }
      if (target === '/api/ingest') {
        return {
          ok: true,
          json: async () => ({
            title: 'Switched Paper Title',
            rawText: 'I. Intro\nSwitched paper text.',
            sections: [
              { id: 'sec-new-1', label: 'Sec. I', title: 'Intro', excerpt: 'Switched excerpt.' },
            ],
          }),
        } as Response;
      }
      return { ok: true, json: async () => ({}) } as Response;
    });

    render(<PaperPassWorkspace />);

    // Open Pass 2 and verify Before Pass 2 Conceptual Overview prompt
    const nav = screen.getByRole('navigation', { name: /Three-pass workflow/i });
    fireEvent.click(within(nav).getByRole('button', { name: /Pass 2/i }));
    expect(screen.getByText(/Before Pass 2 · Conceptual Overview/i)).toBeInTheDocument();

    const explainBtn = screen.getByRole('button', { name: /Generate Overview/i });
    fireEvent.click(explainBtn);

    // Wait for overview sections, intuitive framing, key terms, and reading lenses to render
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /First Story: CI shortcuts in Secs\. I–IV explained simply\./i,
        })
      ).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: /1\. Context/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /2\. Core Problem/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /3\. Key Approach/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /4\. Empirical Setup/i })).toBeInTheDocument();
    expect(screen.getByText(/^Intuitive Framing$/i)).toBeInTheDocument();
    expect(screen.getByText(/airport security trying to move lines faster/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /5\. Key Findings/i })).toBeInTheDocument();
    expect(screen.getByText(/43\.83 percentage points more often/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Key Terms/i })).toBeInTheDocument();
    expect(screen.getByText('Continuous Integration (CI)')).toBeInTheDocument();
    expect(screen.queryByText('Broken entry')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Pass 2 Reading Lenses/i })).toBeInTheDocument();
    expect(screen.getByText(/manually label failing commits/i)).toBeInTheDocument();

    // Hide Overview -> collapses body and swaps button to Show Overview
    const hideBtn = screen.getByRole('button', { name: /Hide Overview/i });
    expect(hideBtn).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(hideBtn);
    expect(screen.queryByRole('heading', { name: /1\. Context/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/^Intuitive Framing$/i)).not.toBeInTheDocument();

    // Show Overview -> re-expands body
    const showBtn = screen.getByRole('button', { name: /Show Overview/i });
    expect(showBtn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(showBtn);
    expect(screen.getByRole('heading', { name: /1\. Context/i })).toBeInTheDocument();
    expect(screen.getByText(/^Intuitive Framing$/i)).toBeInTheDocument();

    // Regenerate -> fetches updated overview
    fireEvent.click(screen.getByRole('button', { name: /Regenerate/i }));
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Regenerated Story: Fresh plain-English walkthrough\./i,
        })
      ).toBeInTheDocument();
    });
    expect(storyCallCount).toBe(2);

    // Switching papers resets storyBrief back to null
    fireEvent.click(screen.getByRole('button', { name: /Load Paper/i }));
    fireEvent.click(screen.getByRole('button', { name: /Paste Text/i }));
    fireEvent.change(screen.getByPlaceholderText(/How to Read a Paper Using AI/i), {
      target: { value: 'Switched Paper Title' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Paste abstract and sections here/i), {
      target: { value: 'I. Intro\nSwitched paper text.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Run Pass 1/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Switched Paper Title/i })).toBeInTheDocument();
    });

    fireEvent.click(within(nav).getByRole('button', { name: /Pass 2/i }));
    expect(screen.getByRole('button', { name: /Generate Overview/i })).toBeInTheDocument();
    expect(
      screen.queryByText(/Regenerated Story: Fresh plain-English walkthrough\./i)
    ).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalled();
  });

  it('preserves generated Pass 2 Overview when an overlapping pass2_question request resolves afterward', async () => {
    let resolveQuestion!: (res: Response) => void;
    const pendingQuestion = new Promise<Response>((resolve) => {
      resolveQuestion = resolve;
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      if (body.action === 'pass2_question') {
        return pendingQuestion;
      }
      if (body.action === 'pass2_story') {
        return {
          ok: true,
          json: async () => ({
            headline: 'Concurrent Overview Headline Preserved.',
            setting: 'CI context.',
            problem: 'Skipping tests.',
            bigIdea: 'Compare PA vs ML.',
            howTested: '1,000 commits.',
            discoveries: ['PA outperforms ML by 43.83 percentage points.'],
            analogy: 'Rule-based check vs statistical heuristic.',
            watchOutFor: ['Python-only scope.'],
            jargonGlossary: [
              { term: 'PA', plain: 'Program Analysis' },
              { term: '   ', plain: 'Blank term should be filtered' },
            ],
          }),
        } as Response;
      }
      return { ok: true, json: async () => ({}) } as Response;
    });

    render(<PaperPassWorkspace />);

    const nav = screen.getByRole('navigation', { name: /Three-pass workflow/i });
    fireEvent.click(within(nav).getByRole('button', { name: /Pass 2/i }));

    // Trigger pass2_question first (stays pending), then trigger pass2_story (resolves immediately)
    fireEvent.click(screen.getByRole('button', { name: /I've read Sec\. I/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate Overview/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Concurrent Overview Headline Preserved\./i })
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/Blank term should be filtered/i)).not.toBeInTheDocument();

    // Now resolve the earlier in-flight pass2_question — overview MUST stay intact
    resolveQuestion({
      ok: true,
      json: async () => ({ question: 'What is the core problem in Sec. I?', ladderStep: 0 }),
    } as Response);

    await waitFor(() => {
      expect(screen.getByText(/What is the core problem in Sec\. I\?/i)).toBeInTheDocument();
    });
    expect(
      screen.getByRole('heading', { name: /Concurrent Overview Headline Preserved\./i })
    ).toBeInTheDocument();
  });

  it('handles failed Pass 2 Overview response gracefully with an error banner and retry capability', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({ error: 'Overview generation rate limit exceeded.' }),
    } as Response);

    render(<PaperPassWorkspace />);

    const nav = screen.getByRole('navigation', { name: /Three-pass workflow/i });
    fireEvent.click(within(nav).getByRole('button', { name: /Pass 2/i }));

    fireEvent.click(screen.getByRole('button', { name: /Generate Overview/i }));

    await waitFor(() => {
      expect(screen.getByText(/Overview generation rate limit exceeded\./i)).toBeInTheDocument();
    });
    expect(screen.queryByRole('heading', { name: /1\. Context/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Generate Overview/i })).not.toBeDisabled();
  });
});
