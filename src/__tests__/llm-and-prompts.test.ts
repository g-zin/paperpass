import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ChildProcess } from 'node:child_process';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { spawnMock } = vi.hoisted(() => ({
  spawnMock: vi.fn(),
}));

vi.mock('node:child_process', () => ({
  spawn: spawnMock,
}));

import {
  callBYOKModel,
  extractAntigravityStreamResponse,
  parseModelJson,
  repairModelJson,
  resolveAntigravityBinary,
} from '@/lib/llm';
import {
  KESHAV_PROMPTS,
  SYSTEM_PRINCIPLES,
  buildPass1PaperExcerpt,
  buildPass1Prompt,
  buildPass2ConnectionsPrompt,
  buildPass2EvaluatePrompt,
  buildPass2QuestionPrompt,
  buildPass2StoryPrompt,
  buildPass3HintPrompt,
  buildPass3InsightsPrompt,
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
    expect(() => parseModelJson('{"unterminated": "value"')).toThrow();
    expect(() => parseModelJson('{invalid: unquoted}')).toThrow();
  });

  it('repairs unescaped double quotes inside verbatim academic quotes', () => {
    const raw =
      '{"quote": "Developers issue a "recheck" command for "flaky" builds.", "section": "§I"}';
    const parsed = parseModelJson<{ quote: string; section: string }>(raw);
    expect(parsed).toEqual({
      quote: 'Developers issue a "recheck" command for "flaky" builds.',
      section: '§I',
    });
  });

  it('repairs unescaped inner quotes followed by comma or colon in prose', () => {
    const raw =
      '{"quote": "Often called "recheck", which reruns CI and "flaky": see Table I.", "ok": true}';
    const parsed = parseModelJson<{ quote: string; ok: boolean }>(raw);
    expect(parsed).toEqual({
      quote: 'Often called "recheck", which reruns CI and "flaky": see Table I.',
      ok: true,
    });

    const proseStartingWithTfn =
      '{"note": "We call this "recheck", then "flaky", noting "retry": full details follow.", "flag": false}';
    expect(parseModelJson<{ note: string; flag: boolean }>(proseStartingWithTfn)).toEqual({
      note: 'We call this "recheck", then "flaky", noting "retry": full details follow.',
      flag: false,
    });
  });

  it('repairs raw unescaped newlines, carriage returns, and tabs inside JSON string values', () => {
    const raw = '{"quote": "Line one\nLine two\r\n\tIndented", "section": "§2"}';
    const parsed = parseModelJson<{ quote: string; section: string }>(raw);
    expect(parsed).toEqual({
      quote: 'Line one\nLine two\r\n\tIndented',
      section: '§2',
    });
  });

  it('strips trailing commas before } and ] outside strings while preserving ", ]" and ", }" inside strings', () => {
    const raw =
      '{"items": ["keep , ] inside", "keep , } inside",], "nested": {"a": 1, "b": true,},}';
    const parsed = parseModelJson<{ items: string[]; nested: { a: number; b: boolean } }>(raw);
    expect(parsed).toEqual({
      items: ['keep , ] inside', 'keep , } inside'],
      nested: { a: 1, b: true },
    });
  });

  it('repairs fenced JSON combining unescaped quotes, raw newlines, and trailing commas', () => {
    const raw =
      '```json\n{\n  "highlights": [\n    {"quote": "First "claim"\nSecond line", "section": "§1",},\n  ],\n}\n```';
    const parsed = parseModelJson<{ highlights: Array<{ quote: string; section: string }> }>(raw);
    expect(parsed).toEqual({
      highlights: [{ quote: 'First "claim"\nSecond line', section: '§1' }],
    });
  });
});

describe('repairModelJson', () => {
  it('escapes unescaped inner quotes while keeping already-escaped quotes and backslashes intact', () => {
    const input = '{"quote": "Already \\"escaped\\" and "raw" quote with path C:\\\\tmp", "n": 2}';
    const repaired = repairModelJson(input);
    expect(JSON.parse(repaired)).toEqual({
      quote: 'Already "escaped" and "raw" quote with path C:\\tmp',
      n: 2,
    });
  });

  it('preserves valid JSON arrays containing strings followed by primitives or objects', () => {
    const input = '{"arr": ["a", true, false, null, -3.5, {"k": "v"}, ["x"]]}';
    expect(JSON.parse(repairModelJson(input))).toEqual({
      arr: ['a', true, false, null, -3.5, { k: 'v' }, ['x']],
    });
  });

  it('escapes control whitespace only inside string literals and preserves formatting outside', () => {
    const input = '{\n\t"text": "hello\tworld\nnext",\n\t"ok": true,\n}';
    const repaired = repairModelJson(input);
    expect(repaired).toContain('"hello\\tworld\\nnext"');
    expect(JSON.parse(repaired)).toEqual({
      text: 'hello\tworld\nnext',
      ok: true,
    });
  });

  it('does not strip comma-bracket sequences inside string literals', () => {
    const input = '{"pattern": "a, ] and b, }", "arr": [1, 2, ]}';
    const repaired = repairModelJson(input);
    expect(JSON.parse(repaired)).toEqual({
      pattern: 'a, ] and b, }',
      arr: [1, 2],
    });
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
    const pass1Prompt = buildPass1Prompt('Sample paper text', ['LSTM (1997)']);
    expect(pass1Prompt).toContain(KESHAV_PROMPTS.pass1Background);
    expect(pass1Prompt).toContain(KESHAV_PROMPTS.pass1Context);
    expect(pass1Prompt).toContain(KESHAV_PROMPTS.pass1Highlights);
    expect(pass1Prompt).toContain('RFC 8259 JSON');
    expect(pass1Prompt).toContain('6–10 background items');
    expect(pass1Prompt).toContain('12–20 highest-signal verbatim highlights');
    expect(pass1Prompt).toContain('3–5 per category: research_question, claim, evidence, assumption');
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

  it('uses plain Sec./Secs. notation (never §) across prompt JSON schemas and system instructions', () => {
    expect(SYSTEM_PRINCIPLES).toContain('Sec. X');
    expect(SYSTEM_PRINCIPLES).toContain('Always write "Sec." or "Secs."');

    const schemaPrompts = [
      buildPass1Prompt('Paper text', ['Prior (2022)']),
      buildPass2EvaluatePrompt('Sec. 3.2', 'Why?', 'Answer', 'Paper text'),
      buildSummaryCheckPrompt('Summary.', 'Paper text'),
      buildPass2ConnectionsPrompt('Paper text', ['Prior (2022)']),
      buildPass3RebuildDiffPrompt('Model.', 'Paper text'),
      buildPass3InsightsPrompt('Paper text', 'Notes', ['Prior (2022)']),
    ];

    for (const prompt of schemaPrompts) {
      expect(prompt).toContain('Sec.');
      expect(prompt).not.toContain('§');
    }
  });

  it('buildPass2StoryPrompt enforces high-school story rules, all JSON schema keys, no § in schema, and uses buildPass1PaperExcerpt', () => {
    const shortPrompt = buildPass2StoryPrompt('Sample paper about CI accelerators.');
    expect(shortPrompt).toContain('high-school-level plain-English story brief');
    expect(shortPrompt).toContain('smart high-school student');
    expect(shortPrompt).toContain('everyday "analogy"');
    expect(shortPrompt).toContain('RFC 8259 JSON');
    expect(shortPrompt).toContain('Always write "Sec." / "Secs."');
    expect(shortPrompt).toContain('without spoiling section-by-section Socratic Q&A answers');

    // Verify all required JSON schema keys and zero § symbols inside the JSON schema block
    const schemaStart = shortPrompt.indexOf('{');
    const schemaEnd = shortPrompt.lastIndexOf('}');
    expect(schemaStart).toBeGreaterThan(-1);
    expect(schemaEnd).toBeGreaterThan(schemaStart);
    const schemaBlock = shortPrompt.slice(schemaStart, schemaEnd + 1);
    expect(schemaBlock).not.toContain('§');

    for (const key of [
      '"headline"',
      '"setting"',
      '"problem"',
      '"bigIdea"',
      '"howTested"',
      '"discoveries"',
      '"analogy"',
      '"watchOutFor"',
      '"jargonGlossary"',
      '"term"',
      '"plain"',
    ]) {
      expect(schemaBlock).toContain(key);
    }

    // Verify buildPass1PaperExcerpt(..., 40000) truncation preserves both body head and REFERENCES
    const longPaper =
      'I. INTRODUCTION\nStory intro token.\n' +
      'M'.repeat(45000) +
      '\nREFERENCES\n[1] S. Keshav, "How to Read a Paper," CCR 2007.\n' +
      'R'.repeat(6000);
    const longPrompt = buildPass2StoryPrompt(longPaper);
    expect(longPrompt).toContain('Story intro token.');
    expect(longPrompt).toContain('[... middle section omitted for length; References preserved below ...]');
    expect(longPrompt).toContain('[1] S. Keshav, "How to Read a Paper," CCR 2007.');
    expect(longPrompt.length).toBeLessThan(43000);
  });
});

describe('buildPass1PaperExcerpt', () => {
  it('returns short and exact-boundary paper text untouched', () => {
    const shortPaper = 'I. Introduction\nShort paper text.\n\nREFERENCES\n[1] Keshav (2007).';
    expect(buildPass1PaperExcerpt(shortPaper)).toBe(shortPaper);

    const exactBoundary = 'A'.repeat(56000);
    expect(buildPass1PaperExcerpt(exactBoundary, 56000)).toBe(exactBoundary);
  });

  it('preserves BOTH main body and full REFERENCES section for long (>56k char) papers like Brus et al. ASE 2025', () => {
    const intro = 'I. INTRODUCTION\nBrus et al. ASE 2025 body start. '.padEnd(1200, 'x');
    const middle = '\nII. METHODOLOGY\n' + 'M'.repeat(58000);
    const refs =
      '\nVII. REFERENCES\n' +
      '[10] K. Gallaba et al., "Lessons from Eight Years of Operational Data," ICSE 2022.\n' +
      '[11] R. Maipradit, H. Hata, and K. Matsumoto, "Repeated Builds During Code Review: An Empirical Study of the OpenStack Community," MSR 2020.\n' +
      '[12] Z. Zeng et al., "How Trustworthy is Your CI Accelerator?" IEEE Software 2024.\n' +
      'R'.repeat(12000);
    const longPaper = intro + middle + refs;
    expect(longPaper.length).toBeGreaterThan(70000);

    const excerpt = buildPass1PaperExcerpt(longPaper, 56000);
    expect(excerpt).toContain('Brus et al. ASE 2025 body start.');
    expect(excerpt).toContain('[... middle section omitted for length; References preserved below ...]');
    expect(excerpt).toContain('VII. REFERENCES');
    expect(excerpt).toContain(
      '[11] R. Maipradit, H. Hata, and K. Matsumoto, "Repeated Builds During Code Review: An Empirical Study of the OpenStack Community," MSR 2020.'
    );
    expect(excerpt.length).toBeLessThanOrEqual(56200);
  });

  it('ignores an early mention of "References" in the first half and anchors on the back-half BIBLIOGRAPHY/REFERENCES heading', () => {
    const earlyPart =
      'I. INTRODUCTION\nSee the section titled\nReferences\nlater in this paper.\n' + 'A'.repeat(50000);
    const bibliography =
      '\nBIBLIOGRAPHY\n[11] Maipradit et al., Repeated Builds During Code Review (2020).\n' + 'B'.repeat(10000);
    const fullText = earlyPart + bibliography;

    const excerpt = buildPass1PaperExcerpt(fullText, 56000);
    expect(excerpt).toContain('[... middle section omitted for length; References preserved below ...]');
    expect(excerpt).toContain('BIBLIOGRAPHY');
    expect(excerpt).toContain('[11] Maipradit et al., Repeated Builds During Code Review (2020).');
  });

  it('preserves head and tail when a long paper has no REFERENCES or BIBLIOGRAPHY heading', () => {
    const headMarker = 'HEAD_START_TOKEN ';
    const tailMarker = ' TAIL_END_CITATION_11';
    const longNoRefs = headMarker + 'X'.repeat(65000) + tailMarker;

    const excerpt = buildPass1PaperExcerpt(longNoRefs, 56000);
    expect(excerpt).toContain(headMarker);
    expect(excerpt).toContain('[... middle section omitted for length ...]');
    expect(excerpt).toContain(tailMarker);
    expect(excerpt).not.toContain('References preserved below');
  });

  it('wires buildPass1PaperExcerpt and reference-checking instructions into buildPass1Prompt', () => {
    const longPaper =
      'I. INTRODUCTION\nStart of long paper.\n' +
      'B'.repeat(62000) +
      '\nREFERENCES\n[11] R. Maipradit et al., "Repeated Builds During Code Review: An Empirical Study of the OpenStack Community," 2020.';

    const prompt = buildPass1Prompt(longPaper, [
      'Repeated Builds During Code Review: An Empirical Study of the OpenStack Community — Rungroj Maipradit (2020)',
    ]);
    expect(prompt).toContain('Check the preserved References/Bibliography section carefully');
    expect(prompt).toContain('[11] R. Maipradit et al.');
  });

  it('does not let wrapped prose or reference titles starting with "References" hijack the real REFERENCES heading', () => {
    const longPaper =
      'I. INTRODUCTION\nBody text.\n' +
      'X'.repeat(58000) +
      '\nREFERENCES\n' +
      '[11] R. Maipradit et al., "Repeated Builds During Code Review: An Empirical Study of the OpenStack Community," ASE 2023.\n' +
      '[42] J. Smith, "A Survey of\nReferences in Software Engineering," ICSE 2024.';

    const excerpt = buildPass1PaperExcerpt(longPaper, 56000);
    expect(excerpt).toContain('[11] R. Maipradit et al.');
    expect(excerpt).toContain('[42] J. Smith');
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
      antigravity: 'gemini-4-neon-high',
      gemini: 'gemini-2.5-pro',
      openai: 'gpt-4o',
      anthropic: 'claude-sonnet-4-5',
    });
  });

  it('defines deep and fast model presets for Antigravity, Gemini, OpenAI, and Anthropic', () => {
    expect(MODEL_PRESETS.antigravity.map((p) => p.id)).toEqual([
      'gemini-4-neon-high',
      'gemini-4-carbon-high',
      'gemini-4-hydrogen-high',
    ]);
    expect(MODEL_PRESETS.gemini.map((p) => p.id)).toEqual(['gemini-2.5-pro', 'gemini-2.5-flash']);
    expect(MODEL_PRESETS.openai.map((p) => p.id)).toEqual(['gpt-4o', 'o3-mini', 'gpt-4o-mini']);
    expect(MODEL_PRESETS.anthropic.map((p) => p.id)).toEqual([
      'claude-sonnet-4-5',
      'claude-opus-4-1',
      'claude-3-5-haiku-latest',
    ]);

    for (const provider of ['antigravity', 'gemini', 'openai', 'anthropic'] as const) {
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

interface MockChildProcess extends EventEmitter {
  stdout: EventEmitter;
  stderr: EventEmitter;
  stdin: EventEmitter & {
    write: ReturnType<typeof vi.fn>;
    end: ReturnType<typeof vi.fn>;
    written: string;
  };
  kill: ReturnType<typeof vi.fn>;
}

function createMockChildProcess(): MockChildProcess {
  const child = new EventEmitter() as MockChildProcess;
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  const stdin = new EventEmitter() as MockChildProcess['stdin'];
  stdin.written = '';
  stdin.write = vi.fn((chunk: string) => {
    stdin.written += chunk;
    return true;
  });
  stdin.end = vi.fn();
  child.stdin = stdin;
  child.kill = vi.fn();
  return child;
}

describe('extractAntigravityStreamResponse', () => {
  it('extracts final response from a normal result event with status SUCCESS', () => {
    const stdout = [
      JSON.stringify({ event: 'session_started', session_id: 'abc' }),
      JSON.stringify({
        event: 'step_update',
        step_update: { step_type: 'agent_response', text_delta: '{"partial":' },
      }),
      JSON.stringify({
        event: 'result',
        result: { status: 'SUCCESS', response: '  {"ok": true, "answer": 42}  ' },
      }),
    ].join('\n');

    expect(extractAntigravityStreamResponse(stdout)).toBe('{"ok": true, "answer": 42}');
  });

  it('falls back to accumulated agent_response text_delta chunks when result response is absent', () => {
    const stdout = [
      JSON.stringify({
        event: 'step_update',
        step_update: { step_type: 'thought', text_delta: 'internal thought ignored' },
      }),
      JSON.stringify({
        event: 'step_update',
        step_update: { step_type: 'agent_response', text_delta: '{"hello": ' },
      }),
      JSON.stringify({
        event: 'step_update',
        step_update: { step_type: 'agent_response', text_delta: '"world"}' },
      }),
      JSON.stringify({
        event: 'result',
        result: { status: 'SUCCESS' },
      }),
    ].join('\n');

    expect(extractAntigravityStreamResponse(stdout)).toBe('{"hello": "world"}');
  });

  it('throws a clear error on non-SUCCESS result status with and without explicit error message', () => {
    const withError = JSON.stringify({
      event: 'result',
      result: { status: 'FAILED', error: 'Quota exceeded for model' },
    });
    expect(() => extractAntigravityStreamResponse(withError)).toThrow(
      'Antigravity CLI error: Quota exceeded for model'
    );

    const withoutError = JSON.stringify({
      event: 'result',
      result: { status: 'CANCELLED' },
    });
    expect(() => extractAntigravityStreamResponse(withoutError)).toThrow(
      'Antigravity CLI error: Antigravity CLI finished with status "CANCELLED".'
    );
  });

  it('safely ignores malformed NDJSON lines and non-object JSON values', () => {
    const stdout = [
      'not json at all',
      '{broken json',
      'null',
      '123',
      '["array-line"]',
      JSON.stringify({
        event: 'result',
        result: { status: 'SUCCESS', response: '{"clean": true}' },
      }),
    ].join('\r\n');

    expect(extractAntigravityStreamResponse(stdout)).toBe('{"clean": true}');
  });

  it('throws when output is empty or contains no usable response', () => {
    expect(() => extractAntigravityStreamResponse('')).toThrow(/empty response/i);
    expect(() => extractAntigravityStreamResponse('   \n\n  ')).toThrow(/empty response/i);
    expect(() =>
      extractAntigravityStreamResponse(JSON.stringify({ event: 'heartbeat' }))
    ).toThrow(/empty response/i);
  });
});

describe('resolveAntigravityBinary', () => {
  const originalCliPath = process.env.ANTIGRAVITY_CLI_PATH;
  const originalLocalAppData = process.env.LOCALAPPDATA;

  afterEach(() => {
    if (originalCliPath === undefined) {
      delete process.env.ANTIGRAVITY_CLI_PATH;
    } else {
      process.env.ANTIGRAVITY_CLI_PATH = originalCliPath;
    }
    if (originalLocalAppData === undefined) {
      delete process.env.LOCALAPPDATA;
    } else {
      process.env.LOCALAPPDATA = originalLocalAppData;
    }
    vi.restoreAllMocks();
  });

  it('returns trimmed ANTIGRAVITY_CLI_PATH when set', () => {
    process.env.ANTIGRAVITY_CLI_PATH = '  /custom/bin/agy  ';
    expect(resolveAntigravityBinary()).toBe('/custom/bin/agy');
  });

  it('returns LOCALAPPDATA agy.exe path on win32 when present', () => {
    delete process.env.ANTIGRAVITY_CLI_PATH;
    process.env.LOCALAPPDATA = 'C:\\Users\\Test\\AppData\\Local';
    const existsSpy = vi.spyOn(fs, 'existsSync').mockReturnValue(true);

    const resolved = resolveAntigravityBinary();
    if (process.platform === 'win32') {
      expect(resolved).toBe(path.join('C:\\Users\\Test\\AppData\\Local', 'agy', 'bin', 'agy.exe'));
      expect(existsSpy).toHaveBeenCalledWith(
        path.join('C:\\Users\\Test\\AppData\\Local', 'agy', 'bin', 'agy.exe')
      );
    } else {
      expect(resolved).toBe('agy');
    }
  });

  it('falls back to default "agy" when env override is unset and local binary is not found', () => {
    delete process.env.ANTIGRAVITY_CLI_PATH;
    vi.spyOn(fs, 'existsSync').mockReturnValue(false);
    expect(resolveAntigravityBinary()).toBe('agy');
  });
});

describe('callBYOKModel with Antigravity CLI provider', () => {
  const originalVercel = process.env.VERCEL;
  const originalCliPath = process.env.ANTIGRAVITY_CLI_PATH;

  beforeEach(() => {
    spawnMock.mockReset();
    delete process.env.VERCEL;
    delete process.env.ANTIGRAVITY_CLI_PATH;
    vi.spyOn(fs, 'existsSync').mockReturnValue(false);
  });

  afterEach(() => {
    if (originalVercel === undefined) {
      delete process.env.VERCEL;
    } else {
      process.env.VERCEL = originalVercel;
    }
    if (originalCliPath === undefined) {
      delete process.env.ANTIGRAVITY_CLI_PATH;
    } else {
      process.env.ANTIGRAVITY_CLI_PATH = originalCliPath;
    }
    vi.restoreAllMocks();
  });

  it('works with empty apiKey, spawns agy with strict flags and shell: false, streams NDJSON stdin, and parses stdout', async () => {
    const child = createMockChildProcess();
    spawnMock.mockImplementation(() => {
      queueMicrotask(() => {
        child.stdout.emit(
          'data',
          Buffer.from(
            `${JSON.stringify({
              event: 'result',
              result: { status: 'SUCCESS', response: '{"question":"Why?"}' },
            })}\n`,
            'utf8'
          )
        );
        child.emit('close', 0);
      });
      return child as unknown as ChildProcess;
    });

    const result = await callBYOKModel(
      { provider: 'antigravity', apiKey: '', model: 'gemini-4-carbon-high' },
      'Analyze section 1',
      'Custom system instructions'
    );

    expect(result).toEqual({ raw: '{"question":"Why?"}' });
    expect(spawnMock).toHaveBeenCalledTimes(1);
    expect(spawnMock).toHaveBeenCalledWith(
      'agy',
      [
        '--input-format',
        'stream-json',
        '--output-format',
        'stream-json',
        '--model',
        'gemini-4-carbon-high',
        '--disable-slash-commands',
        '--print-timeout',
        '180s',
      ],
      {
        cwd: os.tmpdir(),
        shell: false,
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      }
    );

    expect(child.stdin.write).toHaveBeenCalledTimes(1);
    expect(child.stdin.end).toHaveBeenCalledTimes(1);
    expect(child.stdin.written.endsWith('\n')).toBe(true);
    const stdinPayload = JSON.parse(child.stdin.written.trim()) as {
      event: string;
      message: { content: string };
    };
    expect(stdinPayload.event).toBe('user');
    expect(stdinPayload.message.content).toContain('Custom system instructions');
    expect(stdinPayload.message.content).toContain('Do NOT call any tools');
    expect(stdinPayload.message.content).toContain('Analyze section 1');
  });

  it('defaults to DEFAULT_MODELS.antigravity when model is empty or whitespace', async () => {
    const child = createMockChildProcess();
    spawnMock.mockImplementation(() => {
      queueMicrotask(() => {
        child.stdout.emit(
          'data',
          Buffer.from(
            `${JSON.stringify({
              event: 'step_update',
              step_update: { step_type: 'agent_response', text_delta: '{"ok":true}' },
            })}\n`,
            'utf8'
          )
        );
        child.emit('close', 0);
      });
      return child as unknown as ChildProcess;
    });

    const result = await callBYOKModel(
      { provider: 'antigravity', apiKey: '', model: '   ' },
      'Prompt'
    );

    expect(result).toEqual({ raw: '{"ok":true}' });
    expect(spawnMock.mock.calls[0][1]).toContain(DEFAULT_MODELS.antigravity);
  });

  it('rejects invalid or shell-injection model IDs without spawning a process', async () => {
    const invalidModels = [
      '--dangerously-skip-permissions',
      '-m',
      'foo; rm -rf /',
      'gemini 4 neon',
      'gemini$(whoami)',
      '../etc/passwd',
      'a'.repeat(81),
    ];

    for (const badModel of invalidModels) {
      await expect(
        callBYOKModel({ provider: 'antigravity', apiKey: '', model: badModel }, 'hello')
      ).rejects.toThrow(/Invalid Antigravity model ID/i);
    }

    expect(spawnMock).not.toHaveBeenCalled();
  });

  it('rejects when running on Vercel (VERCEL=1) without spawning a process', async () => {
    process.env.VERCEL = '1';

    await expect(
      callBYOKModel(
        { provider: 'antigravity', apiKey: '', model: 'gemini-4-neon-high' },
        'hello'
      )
    ).rejects.toThrow(/only available when running PaperPass locally/i);

    expect(spawnMock).not.toHaveBeenCalled();
  });

  it('surfaces a helpful error when agy binary is missing (ENOENT)', async () => {
    const child = createMockChildProcess();
    spawnMock.mockImplementation(() => {
      queueMicrotask(() => {
        const err = new Error('spawn agy ENOENT') as NodeJS.ErrnoException;
        err.code = 'ENOENT';
        child.emit('error', err);
      });
      return child as unknown as ChildProcess;
    });

    await expect(
      callBYOKModel(
        { provider: 'antigravity', apiKey: '', model: 'gemini-4-neon-high' },
        'hello'
      )
    ).rejects.toThrow(/Antigravity CLI \("agy"\) was not found.*ANTIGRAVITY_CLI_PATH/i);
  });

  it('surfaces clear errors on non-zero exit codes with stderr details', async () => {
    const child = createMockChildProcess();
    spawnMock.mockImplementation(() => {
      queueMicrotask(() => {
        child.stderr.emit('data', Buffer.from('Authentication expired. Run agy login.', 'utf8'));
        child.emit('close', 1);
      });
      return child as unknown as ChildProcess;
    });

    await expect(
      callBYOKModel(
        { provider: 'antigravity', apiKey: '', model: 'gemini-4-neon-high' },
        'hello'
      )
    ).rejects.toThrow(/Antigravity CLI exited with code 1: Authentication expired\. Run agy login\./);
  });
});
