// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { POST } from '@/app/api/agent/route';
import { POST as INGEST_POST } from '@/app/api/ingest/route';
import { DEMO_PAPER, DEMO_PASS2_STORY } from '@/lib/demo-data';

const DEMO_CONFIG = { provider: 'demo' as const, apiKey: '', model: '' };

afterEach(() => {
  vi.restoreAllMocks();
});

function makeAgentRequest(body: Record<string, unknown>) {
  return new NextRequest('http://localhost:3000/api/agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('/api/agent POST handler (Demo Mode & Guardrails)', () => {
  it('returns 400 when action or config is missing', async () => {
    const res = await POST(makeAgentRequest({ action: 'pass1' }));
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toMatch(/Missing action or provider config/i);
  });

  it('executes Pass 1 in Demo Mode returning Zeng et al. (2024) with all 9 sections and 16 verbatim 4-color highlights', async () => {
    const res = await POST(
      makeAgentRequest({
        action: 'pass1',
        config: DEMO_CONFIG,
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.title).toBe(
      'How Trustworthy is Your CI Accelerator? A Comparison of the Trustworthiness of CI Acceleration Products'
    );
    expect(data.year).toBe(2024);
    expect(data.sections).toHaveLength(9);
    expect(data.pass1.fiveCs.category).toContain('CI acceleration');
    expect(data.pass1.highlights).toHaveLength(16);

    const byCategory = (cat: string) =>
      data.pass1.highlights.filter((h: { category: string }) => h.category === cat);
    expect(byCategory('research_question')).toHaveLength(4);
    expect(byCategory('claim')).toHaveLength(4);
    expect(byCategory('evidence')).toHaveLength(4);
    expect(byCategory('assumption')).toHaveLength(4);
  });

  it('analyzes custom paperText locally in Demo Mode instead of overwriting with the Demo Paper', async () => {
    const customText = `
Abstract
We investigate how quantum error correction codes behave under correlated noise bottlenecks.
We propose a lightweight decoder architecture that outperforms baseline matching decoders.
Our benchmark experiments show a 34.5% reduction in logical error rate across 10,000 trials.
We assume noise is locally bounded and focus on surface codes as a limitation of this study.
`;
    const res = await POST(
      makeAgentRequest({
        action: 'pass1',
        config: DEMO_CONFIG,
        paperTitle: 'Correlated Noise in Surface Codes',
        paperText: customText,
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.title).toBe('Correlated Noise in Surface Codes');
    expect(data.title).not.toContain('CI Accelerator');
    expect(data.pass1.highlights.length).toBeGreaterThanOrEqual(4);
    expect(
      data.pass1.highlights.some((h: { quote: string }) => h.quote.includes('34.5% reduction'))
    ).toBe(true);
    expect(
      data.pass1.highlights.every((h: { quote: string }) => !h.quote.includes('43.83'))
    ).toBe(true);
  });

  it('enforces Pass 2 strict non-spoiling guardrail (400 when unconfirmed, 200 when confirmed)', async () => {
    // Blocked when sectionReadConfirmed is false
    const blockedRes = await POST(
      makeAgentRequest({
        action: 'pass2_question',
        config: DEMO_CONFIG,
        sectionId: 'sec-1',
        sectionLabel: 'Sec. I',
        sectionReadConfirmed: false,
      })
    );
    expect(blockedRes.status).toBe(400);
    const blockedData = await blockedRes.json();
    expect(blockedData.error).toMatch(/Pass 2 Guardrail/i);

    // Allowed when sectionReadConfirmed is true
    const allowedRes = await POST(
      makeAgentRequest({
        action: 'pass2_question',
        config: DEMO_CONFIG,
        sectionId: 'sec-1',
        sectionLabel: 'Sec. I',
        sectionReadConfirmed: true,
        ladderStep: 0,
      })
    );
    expect(allowedRes.status).toBe(200);
    const allowedData = await allowedRes.json();
    expect(allowedData.question).toContain('PA and ML');
    expect(allowedData.ladderStep).toBe(0);
  });

  it('evaluates Pass 2 answers with verbatim quotes for Zeng et al. (2024)', async () => {
    // Strong answer hitting >= 2 keywords (dependency, graph, rule, historical, classifier)
    const rightRes = await POST(
      makeAgentRequest({
        action: 'pass2_evaluate',
        config: DEMO_CONFIG,
        sectionId: 'sec-1',
        userAnswer:
          'PA uses rule-based dependency graphs while ML relies on historical data to train a classifier.',
      })
    );
    expect(rightRes.status).toBe(200);
    const rightData = await rightRes.json();
    expect(rightData.verdict).toBe('right');
    expect(rightData.quote).toContain('Program Analysis (PA)');
    expect(rightData.location).toContain('Sec. I');

    // Partial answer
    const partialRes = await POST(
      makeAgentRequest({
        action: 'pass2_evaluate',
        config: DEMO_CONFIG,
        sectionId: 'sec-1',
        userAnswer: 'They both skip tests to go faster.',
      })
    );
    expect(partialRes.status).toBe(200);
    const partialData = await partialRes.json();
    expect(partialData.verdict).toBe('partial');
  });

  it('flags overstated claims with (!) AI: in Pass 2 summary fact-checker', async () => {
    const summary =
      'PA-accelerated builds align 43.83 percentage points more often than ML on failing builds. Both techniques speed up CI pipelines. PA is 100% consistent across every language.';
    const res = await POST(
      makeAgentRequest({
        action: 'pass2_check_summary',
        config: DEMO_CONFIG,
        summary,
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.checked).toHaveLength(3);
    expect(data.checked[0].flag).toBeUndefined();
    expect(data.checked[1].flag).toBeUndefined();
    expect(data.checked[2].flag).toMatch(/^\(!\) AI:/);
    expect(data.checked[2].flag).toContain('Python/pytest');
  });

  it('provides Pass 3 hint-only coaching and rebuild diff', async () => {
    const hintRes = await POST(
      makeAgentRequest({
        action: 'pass3_hint',
        config: DEMO_CONFIG,
        question: 'Why did ML alignment look so low on airflow?',
      })
    );
    expect(hintRes.status).toBe(200);
    const hintData = await hintRes.json();
    expect(hintData.hint).toContain('Equation (1)');

    // Reconstruction missing manual / scott triggers additional leftOut item
    const diffRes = await POST(
      makeAgentRequest({
        action: 'pass3_rebuild_diff',
        config: DEMO_CONFIG,
        reconstruction: 'Filter Python pytest projects and replay 50 failing commits under PA and ML.',
      })
    );
    expect(diffRes.status).toBe(200);
    const diffData = await diffRes.json();
    expect(diffData.leftOut.length).toBeGreaterThanOrEqual(3);
    expect(diffData.leftOut.some((item: string) => item.includes('Manual CI-outcome verification'))).toBe(true);
    expect(diffData.added.length).toBeGreaterThanOrEqual(1);
    expect(diffData.notChallenged.length).toBeGreaterThanOrEqual(1);
  });

  it('returns ranked papers and 5 outliers for Multi-Paper Triage', async () => {
    const res = await POST(
      makeAgentRequest({
        action: 'triage',
        config: DEMO_CONFIG,
        papersList: 'Paper A\nPaper B',
        interests: 'AI reading tools',
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ranked.length).toBeGreaterThanOrEqual(3);
    expect(data.outliers).toHaveLength(5);
  });

  it('supports pass2_connections, pass3_insights, and pass3_handout for custom and demo papers', async () => {
    const connRes = await POST(
      makeAgentRequest({
        action: 'pass2_connections',
        config: DEMO_CONFIG,
        paperTitle: 'Custom Compiler Paper',
        paperText: 'We introduce a novel compiler optimization that achieves 40% speedup.',
        relatedPaperTitles: ['Prior Compiler (2022)'],
      })
    );
    expect(connRes.status).toBe(200);
    const connData = await connRes.json();
    expect(connData.connections.length).toBeGreaterThanOrEqual(1);

    const insightsRes = await POST(
      makeAgentRequest({
        action: 'pass3_insights',
        config: DEMO_CONFIG,
        paperTitle: 'Custom Compiler Paper',
        paperText: 'We introduce a novel compiler optimization that achieves 40% speedup.',
      })
    );
    expect(insightsRes.status).toBe(200);
    const insightsData = await insightsRes.json();
    expect(insightsData.nuggets.length).toBeGreaterThanOrEqual(1);
    expect(insightsData.openProblems.length).toBeGreaterThanOrEqual(1);

    const handoutRes = await POST(
      makeAgentRequest({
        action: 'pass3_handout',
        config: DEMO_CONFIG,
        paperTitle: 'Custom Compiler Paper',
        paperText: 'We introduce a novel compiler optimization that achieves 40% speedup.',
        summary: 'A fast compiler pass.',
      })
    );
    expect(handoutRes.status).toBe(200);
    const handoutData = await handoutRes.json();
    expect(handoutData.handoutMarkdown).toContain('Custom Compiler Paper');
  });

  it('strips § symbols into Sec. / Secs. from live LLM JSON responses across /api/agent actions', async () => {
    const LIVE_GEMINI_CONFIG = {
      provider: 'gemini' as const,
      apiKey: 'test-key-123',
      model: 'gemini-2.5-flash',
    };

    const mockGeminiResponse = (payload: unknown) =>
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        mockGeminiResponse({
          title: 'Live Paper',
          sections: [
            { id: 'sec-1', label: '§I', title: 'Intro', excerpt: 'Described in §I–§II.' },
          ],
          pass1: {
            highlights: [
              {
                id: 'hl-1',
                category: 'claim',
                quote: 'See §II-A–§II-D for full methodology.',
                section: '§II-A',
              },
            ],
            fiveCs: {
              category: 'Empirical study',
              context: 'Builds on §§3–4',
              correctness: 'Checked in Sec. §III',
              contributions: 'Main result in §IV',
              clarity: 'Clear',
            },
          },
        })
      )
      .mockResolvedValueOnce(
        mockGeminiResponse({
          feedback: 'Right — supported by §III–§IV.',
          verdict: 'right',
          quote: 'Exact verbatim quote.',
          location: '§III, Table I',
        })
      )
      .mockResolvedValueOnce(
        mockGeminiResponse({
          leftOut: ['Missed filtering step in §II-A'],
          added: ['Assumed extra cache layer not in §§2–3'],
          notChallenged: ['Single-language threat in §V'],
        })
      );

    const pass1Res = await POST(
      makeAgentRequest({
        action: 'pass1',
        config: LIVE_GEMINI_CONFIG,
        paperText: 'Sample live paper text.',
      })
    );
    expect(pass1Res.status).toBe(200);
    const pass1Data = await pass1Res.json();
    expect(JSON.stringify(pass1Data)).not.toContain('§');
    expect(pass1Data.sections[0].label).toBe('Sec. I');
    expect(pass1Data.sections[0].excerpt).toBe('Described in Secs. I–II.');
    expect(pass1Data.pass1.highlights[0].section).toBe('Sec. II-A');
    expect(pass1Data.pass1.highlights[0].quote).toBe('See Secs. II-A–II-D for full methodology.');
    expect(pass1Data.pass1.fiveCs.context).toBe('Builds on Secs. 3–4');
    expect(pass1Data.pass1.fiveCs.correctness).toBe('Checked in Sec. III');

    const evalRes = await POST(
      makeAgentRequest({
        action: 'pass2_evaluate',
        config: LIVE_GEMINI_CONFIG,
        sectionLabel: 'Sec. III',
        question: 'What is measured?',
        userAnswer: 'Build alignment.',
        paperText: 'Sample live paper text.',
      })
    );
    expect(evalRes.status).toBe(200);
    const evalData = await evalRes.json();
    expect(evalData.feedback).toBe('Right — supported by Secs. III–IV.');
    expect(evalData.location).toBe('Sec. III, Table I');

    const diffRes = await POST(
      makeAgentRequest({
        action: 'pass3_rebuild_diff',
        config: LIVE_GEMINI_CONFIG,
        reconstruction: 'My reconstruction.',
        paperText: 'Sample live paper text.',
      })
    );
    expect(diffRes.status).toBe(200);
    const diffData = await diffRes.json();
    expect(diffData.leftOut).toEqual(['Missed filtering step in Sec. II-A']);
    expect(diffData.added).toEqual(['Assumed extra cache layer not in Secs. 2–3']);
    expect(diffData.notChallenged).toEqual(['Single-language threat in Sec. V']);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('handles action pass2_story in Demo Mode for both the built-in demo paper and custom papers', async () => {
    // 1. Built-in demo paper -> returns DEMO_PASS2_STORY
    const demoRes = await POST(
      makeAgentRequest({
        action: 'pass2_story',
        config: DEMO_CONFIG,
        paperTitle: DEMO_PAPER.title,
        paperText: DEMO_PAPER.rawText,
      })
    );
    expect(demoRes.status).toBe(200);
    const demoData = await demoRes.json();
    expect(demoData).toEqual(DEMO_PASS2_STORY);
    expect(JSON.stringify(demoData)).not.toContain('§');

    // 2. Custom paper with multiple sentences -> returns grounded local sentence preview
    const customPaperText = [
      'Modern edge routers inspect millions of encrypted packets per second across heterogeneous links.',
      'Traditional deep packet inspection breaks down when traffic is fully encrypted and latency budgets are strict.',
      'We design a lightweight header-timing classifier that runs directly inside programmable switch pipelines.',
      'We evaluate our prototype on three campus traffic traces totaling 42 million flows against four baselines.',
      'Our switch classifier identifies anomalous bursts with 96.4% F1 score at line rate.',
      'Memory overhead stays under 1.8 MB of SRAM per switch port across all workloads.',
      'Latency increases by less than 120 nanoseconds compared to stock forwarding tables.',
    ].join(' ');

    const customRes = await POST(
      makeAgentRequest({
        action: 'pass2_story',
        config: DEMO_CONFIG,
        paperTitle: 'Line-Rate Switch Telemetry',
        paperText: customPaperText,
      })
    );
    expect(customRes.status).toBe(200);
    const customData = await customRes.json();
    expect(customData.headline).toBe('Line-Rate Switch Telemetry — local conceptual preview before Pass 2.');
    expect(customData.setting).toContain('Modern edge routers inspect millions');
    expect(customData.problem).toContain('Traditional deep packet inspection breaks down');
    expect(customData.bigIdea).toContain('lightweight header-timing classifier');
    expect(customData.howTested).toContain('42 million flows');
    expect(customData.discoveries).toHaveLength(3);
    expect(customData.discoveries[0]).toContain('96.4% F1 score');
    expect(customData.analogy).toContain('Connect an AI model in Settings');
    expect(customData.watchOutFor).toHaveLength(3);
    expect(customData.jargonGlossary).toEqual([
      {
        term: 'Local Preview Mode',
        plain:
          'Offline demo mode is active; switch to Antigravity CLI or a BYOK model for a full conceptual overview and key term definitions.',
      },
    ]);

    // 3. Custom paper with minimal text -> falls back cleanly to default guidance strings
    const minimalRes = await POST(
      makeAgentRequest({
        action: 'pass2_story',
        config: DEMO_CONFIG,
        paperTitle: 'Tiny Draft',
        paperText: 'Short note only.',
      })
    );
    expect(minimalRes.status).toBe(200);
    const minimalData = await minimalRes.json();
    expect(minimalData.headline).toBe('Tiny Draft — local conceptual preview before Pass 2.');
    expect(minimalData.setting).toContain('investigates a technical problem');
    expect(minimalData.discoveries).toHaveLength(1);
    expect(minimalData.discoveries[0]).toContain('Connect Antigravity CLI');
  });

  it('handles action pass2_story in Live Mode and sanitizes § / §§ into Sec. / Secs.', async () => {
    const LIVE_GEMINI_CONFIG = {
      provider: 'gemini' as const,
      apiKey: 'test-key-story',
      model: 'gemini-2.5-flash',
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      headline: 'Shortcuts in §I–§IV can hide broken builds.',
                      setting: 'Explained in §I using everyday CI pipelines.',
                      problem: 'Teams skip tests as detailed in §§2–3.',
                      bigIdea: 'Compare PA and ML directly in §II-A.',
                      howTested: 'Replayed 1,000 commits across §II-B–§II-D.',
                      discoveries: ['PA won by 43.83 points in §III.', 'Threats appear in §V.'],
                      analogy: 'Like airport security rules vs. guesses (§I).',
                      watchOutFor: ['Check filtering in §II-A.', 'Review threats in §§V–VI.'],
                      jargonGlossary: [
                        { term: 'Build Alignment (§III)', plain: 'Matching the full test run in Sec. §III.' },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const res = await POST(
      makeAgentRequest({
        action: 'pass2_story',
        config: LIVE_GEMINI_CONFIG,
        paperTitle: 'Live Story Paper',
        paperText: 'I. Introduction\nLive paper body text.',
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(data)).not.toContain('§');
    expect(data.headline).toBe('Shortcuts in Secs. I–IV can hide broken builds.');
    expect(data.setting).toBe('Explained in Sec. I using everyday CI pipelines.');
    expect(data.problem).toBe('Teams skip tests as detailed in Secs. 2–3.');
    expect(data.howTested).toBe('Replayed 1,000 commits across Secs. II-B–II-D.');
    expect(data.discoveries).toEqual(['PA won by 43.83 points in Sec. III.', 'Threats appear in Sec. V.']);
    expect(data.watchOutFor).toEqual(['Check filtering in Sec. II-A.', 'Review threats in Secs. V–VI.']);
    expect(data.jargonGlossary).toEqual([
      { term: 'Build Alignment (Sec. III)', plain: 'Matching the full test run in Sec. III.' },
    ]);
  });
});

describe('/api/ingest POST handler (IEEE & Academic Section Parsing)', () => {
  it('splits pasted paper text using IEEE Roman numerals, lettered subsections, Arabic numerals, and named headings', async () => {
    const rawText = [
      'Abstract',
      'We evaluate CI accelerators across ten Python projects.',
      'I. Introduction',
      'Continuous integration provides rapid feedback to developers.',
      'II. Study Design',
      'We filter repositories using Google BigQuery.',
      'A. Data Filtering',
      'Only Python projects using pytest are selected.',
      'B. Project Ranking',
      'Projects are ranked by commits, files, and tests.',
      '3.1 Experimental Setup',
      'Each failing commit is replayed under baseline, PA, and ML.',
      'Conclusion',
      'Program analysis currently provides higher trustworthiness.',
    ].join('\n');

    const req = new NextRequest('http://localhost:3000/api/ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'IEEE Sample Paper', rawText }),
    });

    const res = await INGEST_POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.title).toBe('IEEE Sample Paper');
    expect(data.sections.map((s: { label: string }) => s.label)).toEqual([
      'Abstract',
      'Sec. I',
      'Sec. II',
      'Sec. A',
      'Sec. B',
      'Sec. 3.1',
      'Conclusion',
    ]);
    expect(data.sections[3].title).toBe('Data Filtering');
    expect(data.sections[3].excerpt).toContain('pytest');
  });

  it('returns lightweight metadata JSON without pdfBase64, rawText, or sections when multipart PDF upload uses mode=library', async () => {
    const pdfDoc = await PDFDocument.create();
    pdfDoc.setTitle('Accelerating Continuous Integration by Caching Environments');
    pdfDoc.setAuthor('Kezia Gallaba; Shane McIntosh');
    pdfDoc.setCreationDate(new Date('2021-05-10T12:00:00Z'));

    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const page = pdfDoc.addPage([612, 792]);
    const lines = [
      'Accelerating Continuous Integration by Caching Environments',
      'Kezia Gallaba, Shane McIntosh',
      'Abstract',
      'Continuous integration builds frequently spend significant time reconstructing',
      'unchanged build environments and downloading dependencies from scratch.',
      'VII. REFERENCES',
      '[1] M. Hilton et al., Usage, costs, and benefits of CI, ASE 2016.',
    ];
    lines.forEach((line, idx) => {
      page.drawText(line, { x: 50, y: 740 - idx * 20, size: 11, font });
    });

    const pdfBytes = await pdfDoc.save();
    const pdfFile = new File([Buffer.from(pdfBytes)], 'gallaba_2021.pdf', {
      type: 'application/pdf',
    });

    const formData = new FormData();
    formData.append('file', pdfFile);
    formData.append('mode', 'library');

    const req = new NextRequest('http://localhost:3000/api/ingest', {
      method: 'POST',
      body: formData,
    });

    const res = await INGEST_POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();

    expect(data.title).toBe('Accelerating Continuous Integration by Caching Environments');
    expect(data.authors).toBe('Kezia Gallaba, Shane McIntosh');
    expect(data.year).toBe(2021);
    expect(data.fiveCsSummary).toContain('Continuous integration builds frequently spend');
    expect(data.referencesText).toContain('M. Hilton');
    expect(data).not.toHaveProperty('pdfBase64');
    expect(data).not.toHaveProperty('rawText');
    expect(data).not.toHaveProperty('sections');
  });
});
