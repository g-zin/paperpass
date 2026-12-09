import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/agent/route';

const DEMO_CONFIG = { provider: 'demo' as const, apiKey: '', model: '' };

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

  it('executes Pass 1 in Demo Mode returning Vaswani 2017 Five Cs and 4-color highlights', async () => {
    const res = await POST(
      makeAgentRequest({
        action: 'pass1',
        config: DEMO_CONFIG,
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.title).toBe('Attention Is All You Need');
    expect(data.year).toBe(2017);
    expect(data.pass1.fiveCs.category).toContain('network architecture');
    expect(data.pass1.highlights).toHaveLength(4);
  });

  it('enforces Pass 2 strict non-spoiling guardrail (400 when unconfirmed, 200 when confirmed)', async () => {
    // Blocked when sectionReadConfirmed is false
    const blockedRes = await POST(
      makeAgentRequest({
        action: 'pass2_question',
        config: DEMO_CONFIG,
        sectionId: 'sec-3-2-1',
        sectionLabel: '§3.2.1',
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
        sectionId: 'sec-3-2-1',
        sectionLabel: '§3.2.1',
        sectionReadConfirmed: true,
        ladderStep: 0,
      })
    );
    expect(allowedRes.status).toBe(200);
    const allowedData = await allowedRes.json();
    expect(allowedData.question).toContain('√d_k');
    expect(allowedData.ladderStep).toBe(0);
  });

  it('evaluates Pass 2 answers with verbatim quotes and handles reader questions', async () => {
    // Strong answer hitting >= 2 keywords (softmax, gradient, large)
    const rightRes = await POST(
      makeAgentRequest({
        action: 'pass2_evaluate',
        config: DEMO_CONFIG,
        sectionId: 'sec-3-2-1',
        userAnswer: 'Large dot products push softmax into regions with tiny gradients.',
      })
    );
    expect(rightRes.status).toBe(200);
    const rightData = await rightRes.json();
    expect(rightData.verdict).toBe('right');
    expect(rightData.quote).toContain('softmax');
    expect(rightData.location).toContain('Sec. 3.2.1');

    // Partial answer
    const partialRes = await POST(
      makeAgentRequest({
        action: 'pass2_evaluate',
        config: DEMO_CONFIG,
        sectionId: 'sec-3-2-1',
        userAnswer: 'To keep the numbers small?',
      })
    );
    expect(partialRes.status).toBe(200);
    const partialData = await partialRes.json();
    expect(partialData.verdict).toBe('partial');

    // Reader asks about additive attention
    const qRes = await POST(
      makeAgentRequest({
        action: 'pass2_evaluate',
        config: DEMO_CONFIG,
        sectionId: 'sec-3-2-1',
        userAnswer: 'What is additive attention and why did they not use it?',
      })
    );
    expect(qRes.status).toBe(200);
    const qData = await qRes.json();
    expect(qData.quote).toContain('matrix multiplication');
  });

  it('flags overstated "every sequence task" claim with (!) AI: in Pass 2 summary fact-checker', async () => {
    const summary =
      'Replace recurrence with attention, so every position sees every other in one step. Training then runs in parallel, so it is faster and cheaper. It beats recurrent models on every sequence task.';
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
    expect(data.checked[2].flag).toContain('two machine translation tasks');
  });

  it('provides Pass 3 hint-only coaching and rebuild diff', async () => {
    const hintRes = await POST(
      makeAgentRequest({
        action: 'pass3_hint',
        config: DEMO_CONFIG,
        question: 'How do I show the dot product grows with d_k?',
      })
    );
    expect(hintRes.status).toBe(200);
    const hintData = await hintRes.json();
    expect(hintData.hint).toContain('variance');

    // Reconstruction missing residual / norm triggers additional leftOut item
    const diffRes = await POST(
      makeAgentRequest({
        action: 'pass3_rebuild_diff',
        config: DEMO_CONFIG,
        reconstruction: 'Use multi-head self-attention and learned positional encodings.',
      })
    );
    expect(diffRes.status).toBe(200);
    const diffData = await diffRes.json();
    expect(diffData.leftOut.length).toBeGreaterThanOrEqual(2);
    expect(diffData.leftOut.some((item: string) => item.includes('Residual'))).toBe(true);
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
});
