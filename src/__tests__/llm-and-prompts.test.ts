import { describe, expect, it, vi } from 'vitest';
import { callBYOKModel, parseModelJson } from '@/lib/llm';
import {
  KESHAV_PROMPTS,
  SYSTEM_PRINCIPLES,
  buildPass1Prompt,
  buildPass2EvaluatePrompt,
  buildPass2QuestionPrompt,
  buildPass3HintPrompt,
  buildPass3RebuildDiffPrompt,
  buildSummaryCheckPrompt,
  buildTriagePrompt,
} from '@/lib/prompts';
import { normalizeAndValidatePaperUrl } from '@/app/api/ingest/route';
import { DEFAULT_MODELS, MODEL_PRESETS, ProviderConfig } from '@/lib/types';

describe('parseModelJson', () => {
  it('parses raw JSON cleanly', () => {
    const parsed = parseModelJson<{ ok: boolean; count: number }>('{"ok": true, "count": 3}');
    expect(parsed).toEqual({ ok: true, count: 3 });
  });

  it('strips markdown ```json fences', () => {
    const raw = '```json\n{\n  "question": "Why divide by sqrt(d_k)?",\n  "ladderStep": 1\n}\n```';
    const parsed = parseModelJson<{ question: string; ladderStep: number }>(raw);
    expect(parsed).toEqual({ question: 'Why divide by sqrt(d_k)?', ladderStep: 1 });
  });

  it('extracts JSON wrapped in extra surrounding prose', () => {
    const raw =
      'Sure! Here is the structured JSON you requested:\n{"hint": "Consider the variance of q_i * k_i."}\nLet me know if you need more.';
    const parsed = parseModelJson<{ hint: string }>(raw);
    expect(parsed).toEqual({ hint: 'Consider the variance of q_i * k_i.' });
  });

  it('throws on malformed JSON', () => {
    expect(() => parseModelJson('not valid json at all')).toThrow();
  });
});

describe('callBYOKModel error handling', () => {
  it('rejects demo provider calls', async () => {
    await expect(
      callBYOKModel({ provider: 'demo', apiKey: '', model: '' }, 'hello')
    ).rejects.toThrow(/Demo mode/i);
  });

  it('rejects missing or whitespace-only API key', async () => {
    await expect(
      callBYOKModel({ provider: 'gemini', apiKey: '   ', model: '' }, 'hello')
    ).rejects.toThrow(/Missing API key/i);

    await expect(
      callBYOKModel({ provider: 'openai', apiKey: '', model: '' }, 'hello')
    ).rejects.toThrow(/Missing API key/i);
  });

  it('rejects unsupported provider names', async () => {
    const badConfig = {
      provider: 'unknown-llm',
      apiKey: 'sk-test-123',
      model: 'foo',
    } as unknown as ProviderConfig;

    await expect(callBYOKModel(badConfig, 'hello')).rejects.toThrow(/Unsupported provider/i);
  });
  it('sends Gemini API key in x-goog-api-key header rather than URL query string', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"ok": true}' }] } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const result = await callBYOKModel(
      { provider: 'gemini', apiKey: 'test-secret-gemini-key', model: 'gemini-2.5-flash' },
      'test prompt'
    );

    expect(result.raw).toBe('{"ok": true}');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0];
    expect(String(calledUrl)).not.toContain('key=');
    expect(String(calledUrl)).not.toContain('test-secret-gemini-key');
    expect((calledInit?.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'test-secret-gemini-key'
    );
    fetchMock.mockRestore();
  });

  it('omits temperature when calling OpenAI o-series reasoning models like o3-mini', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"ok": true}' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const result = await callBYOKModel(
      { provider: 'openai', apiKey: 'sk-test-o3', model: 'o3-mini' },
      'test prompt'
    );

    expect(result.raw).toBe('{"ok": true}');
    const [, calledInit] = fetchMock.mock.calls[0];
    const sentBody = JSON.parse(String(calledInit?.body)) as Record<string, unknown>;
    expect(sentBody.model).toBe('o3-mini');
    expect(sentBody).not.toHaveProperty('temperature');
    fetchMock.mockRestore();
  });
});

describe('Keshav & Ganjali (2026) exact prompts and builders', () => {
  it('includes all Appendix A exact prompt texts and core system principles', () => {
    expect(SYSTEM_PRINCIPLES).toContain('AI Complementarity');
    expect(SYSTEM_PRINCIPLES).toContain('AI-Aided Context Management');
    expect(SYSTEM_PRINCIPLES).toContain('VERBATIM quotes');

    expect(KESHAV_PROMPTS.pass1Background).toContain('List the concepts, terms and prior results');
    expect(KESHAV_PROMPTS.pass1Context).toContain('Using my library and Semantic Scholar');
    expect(KESHAV_PROMPTS.pass1Highlights).toContain("Don't paraphrase.");
    expect(KESHAV_PROMPTS.pass1Triage).toContain('5 well-cited papers far from my interests');
    expect(KESHAV_PROMPTS.pass2QA).toContain("Don't summarize it.");
    expect(KESHAV_PROMPTS.pass2Connections).toContain('agrees, extends or contradicts');
    expect(KESHAV_PROMPTS.pass3Hint).toContain('Give me a hint, not the answer.');
    expect(KESHAV_PROMPTS.pass3RebuildDiff).toContain("which assumptions I didn't challenge");
    expect(KESHAV_PROMPTS.pass3Links).toContain('suggest links to my own notes and projects');
    expect(KESHAV_PROMPTS.pass3OpenProblems).toContain('draft five open problems');
    expect(KESHAV_PROMPTS.pass3Handout).toContain('one-page handout');
  });

  it('builds structured prompts incorporating the exact Keshav instructions', () => {
    expect(buildPass1Prompt('Sample paper text', ['LSTM (1997)'])).toContain(
      KESHAV_PROMPTS.pass1Highlights
    );
    expect(buildPass2QuestionPrompt('§3.2.1', 'Scaled Dot-Product', 'Paper text', 0, '')).toContain(
      "Don't summarize it."
    );
    expect(buildPass2EvaluatePrompt('§3.2.1', 'Why?', 'Because softmax saturates.', 'Text')).toContain(
      'Wait for me before moving on.'
    );
    expect(buildSummaryCheckPrompt('My summary.', 'Text')).toContain('(!) AI:');
    expect(buildPass3HintPrompt('How does variance grow?', 'Text')).toContain(
      'NEVER reveal the full derivation'
    );
    expect(buildPass3RebuildDiffPrompt('My model.', 'Text')).toContain('notChallenged');
    expect(buildTriagePrompt('Paper A\nPaper B', 'Systems')).toContain('outliers');
  });
});

describe('normalizeAndValidatePaperUrl (SSRF protection & arXiv normalization)', () => {
  it('converts arXiv abstract URLs to direct PDF URLs', () => {
    expect(normalizeAndValidatePaperUrl('https://arxiv.org/abs/1706.03762')).toBe(
      'https://arxiv.org/pdf/1706.03762.pdf'
    );
    expect(normalizeAndValidatePaperUrl('https://arxiv.org/abs/2401.12345v2')).toBe(
      'https://arxiv.org/pdf/2401.12345v2.pdf'
    );
  });

  it('preserves valid external https paper URLs', () => {
    expect(normalizeAndValidatePaperUrl('https://aclanthology.org/N19-1423.pdf')).toBe(
      'https://aclanthology.org/N19-1423.pdf'
    );
  });

  it('blocks localhost, loopback, link-local, RFC1918 private IPs, and non-http protocols', () => {
    const blockedUrls = [
      'http://localhost:3000/secret.pdf',
      'http://127.0.0.1/admin',
      'http://127.0.0.2/admin',
      'http://[::1]/secret.pdf',
      'http://[fc00::1]/internal.pdf',
      'http://[fe80::1]/link-local.pdf',
      'http://[::ffff:127.0.0.1]/mapped.pdf',
      'http://192.168.1.10/paper.pdf',
      'http://10.0.0.1/internal.pdf',
      'http://172.16.0.5/internal.pdf',
      'http://169.254.169.254/latest/meta-data/',
      'http://printer.local/doc.pdf',
      'file:///etc/passwd',
      'ftp://example.com/paper.pdf',
    ];

    for (const url of blockedUrls) {
      expect(() => normalizeAndValidatePaperUrl(url), `Expected ${url} to be blocked`).toThrow();
    }
  });
});

describe('MODEL_PRESETS and upgraded DEFAULT_MODELS', () => {
  it('defaults each provider to its flagship deep research model', () => {
    expect(DEFAULT_MODELS).toEqual({
      gemini: 'gemini-2.5-pro',
      openai: 'gpt-4o',
      anthropic: 'claude-sonnet-4-5',
    });
  });

  it('defines deep and fast model presets for Gemini, OpenAI, and Anthropic', () => {
    expect(MODEL_PRESETS.gemini.map((p) => p.id)).toEqual(['gemini-2.5-pro', 'gemini-2.5-flash']);
    expect(MODEL_PRESETS.openai.map((p) => p.id)).toEqual(['gpt-4o', 'o3-mini', 'gpt-4o-mini']);
    expect(MODEL_PRESETS.anthropic.map((p) => p.id)).toEqual([
      'claude-sonnet-4-5',
      'claude-opus-4-1',
      'claude-3-5-haiku-latest',
    ]);

    for (const provider of ['gemini', 'openai', 'anthropic'] as const) {
      const presets = MODEL_PRESETS[provider];
      expect(presets.some((p) => p.id === DEFAULT_MODELS[provider])).toBe(true);
      expect(presets.some((p) => p.tier === 'deep')).toBe(true);
      expect(presets.some((p) => p.tier === 'fast')).toBe(true);
    }
  });

  it('uses upgraded DEFAULT_MODELS when config.model is omitted', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"ok": true}' }] } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    await callBYOKModel({ provider: 'gemini', apiKey: 'test-key', model: '' }, 'prompt');
    expect(String(fetchMock.mock.calls[0][0])).toContain('/models/gemini-2.5-pro:generateContent');
    fetchMock.mockRestore();
  });
});
