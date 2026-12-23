import { describe, expect, it } from 'vitest';
import {
  findHighlightRange,
  formatSectionRefs,
  sanitizeSectionRefsDeep,
  segmentHighlightedText,
} from '@/lib/text-format';
import { DEMO_PAPER, DEMO_PASS1 } from '@/lib/demo-data';
import type { PaperHighlight } from '@/lib/types';

function makeHighlight(
  id: string,
  quote: string,
  category: PaperHighlight['category'] = 'claim',
  section = 'Sec. 1'
): PaperHighlight {
  return { id, category, quote, section };
}

describe('formatSectionRefs', () => {
  it('replaces single section symbols with "Sec. <id>"', () => {
    expect(formatSectionRefs('§1')).toBe('Sec. 1');
    expect(formatSectionRefs('§III')).toBe('Sec. III');
    expect(formatSectionRefs('§ 2.3')).toBe('Sec. 2.3');
    expect(formatSectionRefs('See §II-A for details.')).toBe('See Sec. II-A for details.');
  });

  it('normalizes explicit section ranges with en-dash, em-dash, and hyphen', () => {
    expect(formatSectionRefs('§III–§IV')).toBe('Secs. III–IV');
    expect(formatSectionRefs('§II-A–§II-D')).toBe('Secs. II-A–II-D');
    expect(formatSectionRefs('§3.1-§3.4')).toBe('Secs. 3.1-3.4');
    expect(formatSectionRefs('§1—§3')).toBe('Secs. 1—3');
    expect(formatSectionRefs('Sec. §III–§IV')).toBe('Secs. III–IV');
    expect(formatSectionRefs('Secs. §2.1–Sec. §2.4')).toBe('Secs. 2.1–2.4');
  });

  it('normalizes plural §§ references', () => {
    expect(formatSectionRefs('§§3–4')).toBe('Secs. 3–4');
    expect(formatSectionRefs('§§ 2 and 3')).toBe('Secs. 2 and 3');
    expect(formatSectionRefs('Secs. §§3–4')).toBe('Secs. 3–4');
    expect(formatSectionRefs('See §§ for background.')).toBe('See Secs. for background.');
  });

  it('collapses already-prefixed forms like "Sec. §III" without duplicating "Sec."', () => {
    expect(formatSectionRefs('Sec. §III')).toBe('Sec. III');
    expect(formatSectionRefs('sec. §1.2')).toBe('Sec. 1.2');
    expect(formatSectionRefs('Secs. §II')).toBe('Secs. II');
  });

  it('handles dangling or standalone § gracefully', () => {
    expect(formatSectionRefs('§III–§')).toBe('Sec. III–Sec.');
    expect(formatSectionRefs('§')).toBe('Sec.');
    expect(formatSectionRefs('Check §.')).toBe('Check Sec..');
  });

  it('is idempotent and leaves plain text without § untouched', () => {
    expect(formatSectionRefs('')).toBe('');
    const plain = 'See Sec. I, Sec. II-A, and Secs. III–IV (Table I).';
    expect(formatSectionRefs(plain)).toBe(plain);

    const mixed = 'Compared in §II-A–§II-D, Sec. §III, and §§5–6.';
    const once = formatSectionRefs(mixed);
    expect(once).toBe('Compared in Secs. II-A–II-D, Sec. III, and Secs. 5–6.');
    expect(formatSectionRefs(once)).toBe(once);
  });
});

describe('sanitizeSectionRefsDeep', () => {
  it('recursively sanitizes nested objects and arrays without mutating inputs', () => {
    const input = {
      title: 'Evaluation (§I)',
      sections: [
        { id: 's1', label: '§II-A', notes: ['See §III–§IV', 'Also §§5–6'] },
        { id: 's2', label: 'Sec. §V', count: 4, ok: true },
      ],
      meta: {
        empty: null,
        missing: undefined,
      },
    };
    const snapshot = structuredClone({
      title: input.title,
      sections: input.sections,
    });

    const sanitized = sanitizeSectionRefsDeep(input);

    expect(sanitized).toEqual({
      title: 'Evaluation (Sec. I)',
      sections: [
        { id: 's1', label: 'Sec. II-A', notes: ['See Secs. III–IV', 'Also Secs. 5–6'] },
        { id: 's2', label: 'Sec. V', count: 4, ok: true },
      ],
      meta: {
        empty: null,
        missing: undefined,
      },
    });
    // Original input must remain untouched
    expect(input.title).toBe(snapshot.title);
    expect(input.sections).toEqual(snapshot.sections);
  });

  it('handles top-level primitives, null, and undefined', () => {
    expect(sanitizeSectionRefsDeep('§1')).toBe('Sec. 1');
    expect(sanitizeSectionRefsDeep(42)).toBe(42);
    expect(sanitizeSectionRefsDeep(false)).toBe(false);
    expect(sanitizeSectionRefsDeep(null)).toBeNull();
    expect(sanitizeSectionRefsDeep(undefined)).toBeUndefined();
  });

  it('preserves non-plain objects such as Date, Uint8Array, Map, and RegExp untouched', () => {
    const date = new Date('2026-01-01T00:00:00Z');
    const bytes = new Uint8Array([1, 2, 3]);
    const map = new Map([['k', '§1']]);
    const regex = /§\d+/g;

    const result = sanitizeSectionRefsDeep({
      date,
      bytes,
      map,
      regex,
      label: '§2',
    });

    expect(result.date).toBe(date);
    expect(result.bytes).toBe(bytes);
    expect(result.map).toBe(map);
    expect(result.regex).toBe(regex);
    expect(result.label).toBe('Sec. 2');
  });

  it('sanitizes null-prototype plain objects', () => {
    const dict = Object.create(null) as Record<string, string>;
    dict.section = '§III';
    const result = sanitizeSectionRefsDeep(dict);
    expect(result.section).toBe('Sec. III');
  });

  it('stops recursing cleanly at maxDepth without throwing on deep or circular objects', () => {
    const deep = { a: { b: { c: '§1' } } };
    const shallow = sanitizeSectionRefsDeep(deep, 1);
    expect(shallow.a).toBe(deep.a);
    expect(shallow.a.b.c).toBe('§1');

    const full = sanitizeSectionRefsDeep(deep, 4);
    expect(full.a.b.c).toBe('Sec. 1');

    // Circular object should terminate safely via maxDepth instead of stack overflow
    const circular: Record<string, unknown> = { label: '§IV' };
    circular.self = circular;
    const cleaned = sanitizeSectionRefsDeep(circular, 3);
    expect(cleaned.label).toBe('Sec. IV');
    expect((cleaned.self as Record<string, unknown>).label).toBe('Sec. IV');
  });
});

describe('findHighlightRange', () => {
  it('matches exact and case-insensitive quotes and strips outer quotes/trailing ellipses', () => {
    const text = 'We evaluate two CI accelerators across ten Python repositories.';
    const range = findHighlightRange(
      text,
      '“we evaluate two CI accelerators across ten Python...”'
    );
    expect(range).not.toBeNull();
    expect(text.slice(range!.start, range!.end)).toBe(
      'We evaluate two CI accelerators across ten Python'
    );
  });

  it('returns null for quotes shorter than 10 characters or with fewer than 10 alnum chars', () => {
    const text = 'Short text with punctuation --- !!! and words.';
    expect(findHighlightRange(text, 'Short')).toBeNull();
    expect(findHighlightRange(text, '--- !!! ... ???')).toBeNull();
  });

  it('matches quotes across PDF single newline line wraps', () => {
    const pdfText =
      'Program Analysis acceleration products rely on\nrule-based static dependency analysis\nconducted before the build starts.';
    const quote =
      'Program Analysis acceleration products rely on rule-based static dependency analysis conducted before the build starts.';
    const range = findHighlightRange(pdfText, quote);
    expect(range).not.toBeNull();
    expect(pdfText.slice(range!.start, range!.end)).toBe(pdfText);
  });

  it('matches hyphenated PDF line breaks for both split words and compound hyphenated words', () => {
    const pdfText =
      'Our system automat-\nically detects non-\ndeterministic build failures in continuous integration.';
    const quote =
      'Our system automatically detects non-deterministic build failures in continuous integration.';
    const range = findHighlightRange(pdfText, quote);
    expect(range).not.toBeNull();
    expect(pdfText.slice(range!.start, range!.end)).toBe(pdfText);
  });

  it('matches across curly/smart quotes vs straight quotes', () => {
    const pdfText = 'Developers issue a “recheck” command when encountering “flaky” builds.';
    const quote = 'Developers issue a "recheck" command when encountering "flaky" builds.';
    const range = findHighlightRange(pdfText, quote);
    expect(range).not.toBeNull();
    expect(pdfText.slice(range!.start, range!.end)).toBe(pdfText);
  });

  it('matches across PDF ligatures (ﬁ, ﬂ, ﬃ, ﬀ, ﬄ)', () => {
    const pdfText =
      'We ﬁnd that an eﬃcient workﬂow reduces oﬀline build overhead in ﬂaky suites.';
    const quote =
      'We find that an efficient workflow reduces offline build overhead in flaky suites.';
    const range = findHighlightRange(pdfText, quote);
    expect(range).not.toBeNull();
    expect(pdfText.slice(range!.start, range!.end)).toBe(pdfText);
  });

  it('matches across diacritics via NFKD normalization', () => {
    const pdfText = 'A naïve baseline cannot handle résumé parsing reliably.';
    const quote = 'A naive baseline cannot handle resume parsing reliably.';
    const range = findHighlightRange(pdfText, quote);
    expect(range).not.toBeNull();
    expect(pdfText.slice(range!.start, range!.end)).toBe(pdfText);
  });

  it('bridges middle ellipses ("..." and "…") when chunks are close and falls back to longest chunk otherwise', () => {
    const text =
      'First we filter active Python repositories using BigQuery, then we discard repositories with fewer than fifty failing commits, and finally we replay each failing commit under three configurations.';

    const bridged = findHighlightRange(
      text,
      'First we filter active Python repositories... replay each failing commit under three configurations.'
    );
    expect(bridged).not.toBeNull();
    expect(text.slice(bridged!.start, bridged!.end)).toBe(text);

    // Fallback when one side of the ellipsis is not present in the paragraph
    const partial = findHighlightRange(
      text,
      'Nonexistent introductory clause here … we replay each failing commit under three configurations'
    );
    expect(partial).not.toBeNull();
    expect(text.slice(partial!.start, partial!.end)).toBe(
      'we replay each failing commit under three configurations.'
    );
  });

  it('uses anchor prefix + suffix matching (Tier 3) for long quotes with mid-quote OCR/footnote noise', () => {
    const pdfText =
      'Program analysis based continuous integration accelerators achieve markedly higher build alignment [12, 13] across ten diverse Python repositories when replaying historical failures.';
    const llmQuote =
      'Program analysis based continuous integration accelerators achieve markedly higher build alignment across ten diverse Python repositories when replaying historical failures.';

    const range = findHighlightRange(pdfText, llmQuote);
    expect(range).not.toBeNull();
    expect(pdfText.slice(range!.start, range!.end)).toBe(pdfText);
  });

  it('returns null when the quote does not appear in the text', () => {
    const text = 'This paragraph only discusses compiler register allocation strategies.';
    expect(
      findHighlightRange(text, 'Quantum error correction reduces logical failure rates by 40%.')
    ).toBeNull();
  });

  it('maintains exact UTF-16 slices when astral Unicode letters (surrogate pairs) precede the quote', () => {
    const pdfText =
      'Symbol 𠀀 and 𐐀 appear in appendix notes. Our model automat-\nically skips 86.49% of failed rechecks.';
    const quote = 'Our model automatically skips 86.49% of failed rechecks.';
    const range = findHighlightRange(pdfText, quote);
    expect(range).not.toBeNull();
    expect(pdfText.slice(range!.start, range!.end)).toBe(
      'Our model automat-\nically skips 86.49% of failed rechecks.'
    );
  });

  it('maintains exact UTF-16 slices when Turkish İ (U+0130, expands on toLowerCase) precedes the quote', () => {
    const pdfText =
      'Affiliation: İstanbul Technical University, İbrahim et al. Our classifier achieves an AUROC of 0.736.';
    const quote = 'Our classifier achieves an AUROC of 0.736.';
    const range = findHighlightRange(pdfText, quote);
    expect(range).not.toBeNull();
    expect(pdfText.slice(range!.start, range!.end)).toBe(quote);
  });

  it('matches sanitized Sec./Secs. quotes against raw PDF prose containing § symbols', () => {
    const pdfText =
      'As we detail in §3.2 and evaluate in §III–§IV, past job history dominates static patch features.';
    const sanitizedQuote =
      'As we detail in Sec. 3.2 and evaluate in Secs. III–IV, past job history dominates static patch features.';
    const range = findHighlightRange(pdfText, sanitizedQuote);
    expect(range).not.toBeNull();
    expect(pdfText.slice(range!.start, range!.end)).toBe(pdfText);
  });

  it('does not swallow unbalanced closing parentheses around a parenthesized quote', () => {
    const pdfText =
      'Prior work notes (we fit statistical models that discriminate between successful and failing rechecks) in CI.';
    const quote = 'we fit statistical models that discriminate between successful and failing rechecks';
    const range = findHighlightRange(pdfText, quote);
    expect(range).not.toBeNull();
    expect(pdfText.slice(range!.start, range!.end)).toBe(quote);
  });

  it('safely handles non-string runtime inputs in formatSectionRefs', () => {
    expect(formatSectionRefs(3 as unknown as string)).toBe('3');
    expect(formatSectionRefs(null as unknown as string)).toBe('');
    expect(formatSectionRefs(undefined as unknown as string)).toBe('');
  });
});

describe('segmentHighlightedText', () => {
  it('handles empty text and empty highlights cleanly', () => {
    expect(segmentHighlightedText('', [makeHighlight('h1', 'some long quote here')])).toEqual({
      segments: [],
      matchedIds: [],
    });
    expect(segmentHighlightedText('Hello world.', [])).toEqual({
      segments: [{ text: 'Hello world.' }],
      matchedIds: [],
    });
  });

  it('segments multiple non-overlapping highlights in document order and preserves full text losslessly', () => {
    const text =
      'Intro sentence. We ﬁnd automat-\nically detected “flaky” tests hurt trust. Middle glue. Our study assumes Python pytest suites represent CI workloads. Closing note.';
    const highlights = [
      // Deliberately out of document order
      makeHighlight(
        'h2',
        'Our study assumes Python pytest suites represent CI workloads.',
        'assumption',
        'Sec. IV'
      ),
      makeHighlight(
        'h1',
        'We find automatically detected "flaky" tests hurt trust.',
        'evidence',
        'Sec. III'
      ),
      makeHighlight('h3', 'This quote does not exist anywhere in the paper.', 'claim', 'Sec. II'),
    ];

    const { segments, matchedIds } = segmentHighlightedText(text, highlights);

    expect(matchedIds).toEqual(['h1', 'h2']);
    expect(segments.map((s) => s.text).join('')).toBe(text);

    const highlighted = segments.filter((s) => s.highlight);
    expect(highlighted).toHaveLength(2);
    expect(highlighted[0].highlight?.id).toBe('h1');
    expect(highlighted[0].text).toBe('We ﬁnd automat-\nically detected “flaky” tests hurt trust.');
    expect(highlighted[1].highlight?.id).toBe('h2');
    expect(highlighted[1].text).toBe('Our study assumes Python pytest suites represent CI workloads.');
  });

  it('resolves overlapping highlights without nesting and prefers longer span on equal start offsets', () => {
    const text =
      'Continuous integration accelerators skip unaffected test suites to reduce feedback latency for developers.';
    const shorterSameStart = makeHighlight(
      'short',
      'Continuous integration accelerators skip unaffected',
      'claim'
    );
    const longerSameStart = makeHighlight(
      'long',
      'Continuous integration accelerators skip unaffected test suites to reduce',
      'evidence'
    );
    const overlappingMiddle = makeHighlight(
      'overlap',
      'unaffected test suites to reduce feedback latency',
      'assumption'
    );

    const { segments, matchedIds } = segmentHighlightedText(text, [
      shorterSameStart,
      overlappingMiddle,
      longerSameStart,
    ]);

    expect(matchedIds).toEqual(['long']);
    expect(segments.map((s) => s.text).join('')).toBe(text);
    const marks = segments.filter((s) => s.highlight);
    expect(marks).toHaveLength(1);
    expect(marks[0].highlight?.id).toBe('long');
  });

  it('matches all built-in demo highlights against DEMO_PAPER rawText paragraphs', () => {
    const paragraphs = DEMO_PAPER.rawText
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);

    const matched = new Set<string>();
    for (const para of paragraphs) {
      const { matchedIds } = segmentHighlightedText(para, DEMO_PASS1.highlights);
      matchedIds.forEach((id) => matched.add(id));
    }

    expect(matched.size).toBe(DEMO_PASS1.highlights.length);
  });
});
