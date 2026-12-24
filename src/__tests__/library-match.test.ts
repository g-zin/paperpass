import { describe, expect, it } from 'vitest';
import {
  extractReferencesSection,
  matchLibraryToPaper,
  mergeInnerRing,
} from '@/lib/library-match';
import type { ContextPaper, LibraryEntry, PaperDocument } from '@/lib/types';

function makePaper(
  overrides: Partial<Pick<PaperDocument, 'id' | 'title' | 'rawText' | 'authors' | 'year'>> = {}
): Pick<PaperDocument, 'id' | 'title' | 'rawText'> &
  Partial<Pick<PaperDocument, 'authors' | 'year'>> {
  return {
    id: 'paper-brus-2025',
    title: 'An Empirical Study of Flaky CI Builds in OpenStack Code Reviews',
    rawText: '',
    ...overrides,
  };
}

function makeLibraryEntry(overrides: Partial<LibraryEntry> = {}): LibraryEntry {
  return {
    id: 'lib-1',
    title: 'Sample Related Paper Title on Continuous Integration',
    authors: 'Jane Doe, John Smith',
    year: 2021,
    decision: 'continue',
    nuggetsCount: 3,
    savedAt: '2026-01-15',
    fiveCsSummary: 'Empirical study of CI.',
    ...overrides,
  };
}

describe('matchLibraryToPaper', () => {
  it('detects Maipradit et al. [11] across wrapped, hyphenated, ligature, and smart-quoted PDF references even with multiline library title or placeholder authors', () => {
    const paper = makePaper({
      rawText: [
        'I. INTRODUCTION',
        'Continuous integration in OpenStack often suffers from repeated rechecks [11].',
        '',
        'VII. REFERENCES',
        '[10] K. Gallaba, M. Lamothe, and S. McIntosh, “Lessons from Eight Years of Operational Data from a Continuous Integration Service,” in Proc. ICSE, 2022.',
        '[11] R. Maipradit, H. Hata, and K. Matsumoto, “Repeated Builds During Code\nReview: An Empirical Study of the Open-\nStack Community,” in Proc. MSR, 2020, pp. 1–11.',
        '[12] Z. Zeng et al., “How Trustworthy is Your CI Accelerator?” IEEE Software, 2024.',
      ].join('\n'),
    });

    const withRealAuthors = makeLibraryEntry({
      id: 'lib-maipradit',
      title: 'Repeated Builds During Code Review:\nAn Empirical Study of the OpenStack Community',
      authors: 'Rungroj Maipradit, Hideaki Hata, Kenichi Matsumoto',
      year: 2020,
    });

    const withPlaceholderAuthors = makeLibraryEntry({
      id: 'lib-maipradit-placeholder',
      title: 'Repeated Builds During Code Review:\nAn Empirical Study of the OpenStack Community',
      authors: 'Extracted from uploaded PDF',
      year: 2020,
    });

    const matchesReal = matchLibraryToPaper(paper, [withRealAuthors]);
    expect(matchesReal).toHaveLength(1);
    expect(matchesReal[0]).toEqual({
      id: 'lib-match-lib-maipradit',
      title: 'Repeated Builds During Code Review: An Empirical Study of the OpenStack Community',
      authors: 'Rungroj Maipradit, Hideaki Hata, Kenichi Matsumoto',
      year: 2020,
      relation: 'Cited in this paper ([11]) — verified from full paper text & your personal library.',
      ring: 'inner',
    });

    const matchesPlaceholder = matchLibraryToPaper(paper, [withPlaceholderAuthors]);
    expect(matchesPlaceholder).toHaveLength(1);
    expect(matchesPlaceholder[0].id).toBe('lib-match-lib-maipradit-placeholder');
    expect(matchesPlaceholder[0].relation).toContain('([11])');
  });

  it('normalizes PDF ligatures (fi, fl, ffi) and diacritics during citation matching', () => {
    const paper = makePaper({
      rawText:
        'REFERENCES\n[7] M. Müller and A. Rossi, “Efﬁcient Workﬂows for Ofﬁne CI Caching,” in Proc. FSE, 2023.',
    });
    const entry = makeLibraryEntry({
      id: 'lib-ligature',
      title: 'Efficient Workflows for Offine CI Caching',
      authors: 'Max Muller, Anna Rossi',
      year: 2023,
    });

    const matches = matchLibraryToPaper(paper, [entry]);
    expect(matches).toHaveLength(1);
    expect(matches[0].id).toBe('lib-match-lib-ligature');
    expect(matches[0].relation).toContain('([7])');
  });

  it('skips self-matches by id, normalized exact title, or >=20-char substring containment', () => {
    const currentTitle = 'How Trustworthy is Your CI Accelerator? A Comparison of CI Products';
    const paper = makePaper({
      id: 'paper-zeng-2024',
      title: currentTitle,
      rawText: `Abstract\n${currentTitle}\n\nREFERENCES\n[1] ${currentTitle}, IEEE Software 2024.`,
    });

    const library: LibraryEntry[] = [
      makeLibraryEntry({
        id: 'paper-zeng-2024',
        title: 'Completely Different Title Stored Under Same ID',
      }),
      makeLibraryEntry({
        id: 'lib-exact-self',
        title: 'How Trustworthy is Your CI Accelerator?\nA Comparison of CI Products',
      }),
      makeLibraryEntry({
        id: 'lib-prefix-self',
        title: 'How Trustworthy is Your CI Accelerator?',
      }),
      makeLibraryEntry({
        id: 'lib-superset-self',
        title: `${currentTitle}: Extended Journal Edition`,
      }),
    ];

    expect(matchLibraryToPaper(paper, library)).toEqual([]);
  });

  it('produces zero false positives for unrelated library entries or near-miss author/year citations', () => {
    const paper = makePaper({
      rawText: [
        'I. INTRODUCTION',
        'We analyze operational CI logs following Gallaba et al. [10].',
        '',
        'REFERENCES',
        '[10] K. Gallaba, M. Lamothe, and S. McIntosh, "Lessons from Eight Years of Operational Data from a Continuous Integration Service," in Proc. ICSE, 2022.',
        '[11] R. Maipradit, H. Hata, and K. Matsumoto, "Repeated Builds During Code Review: An Empirical Study of the OpenStack Community," MSR 2020.',
      ].join('\n'),
    });

    const unrelatedLibrary: LibraryEntry[] = [
      makeLibraryEntry({
        id: 'lib-keshav',
        title: 'How to Read a Paper',
        authors: 'S. Keshav',
        year: 2007,
      }),
      makeLibraryEntry({
        id: 'lib-gallaba-2021',
        title: 'Accelerating Continuous Integration by Caching Environments and Inferring Dependencies',
        authors: 'Keheliya Gallaba, Christian Macho, Martin Pinzger, Shane McIntosh',
        year: 2021,
      }),
      makeLibraryEntry({
        id: 'lib-short-title',
        title: 'CI Logs',
        authors: 'A. Researcher',
        year: 2022,
      }),
      makeLibraryEntry({
        id: 'lib-empty-title',
        title: '   ',
        authors: 'A. Researcher',
        year: 2022,
      }),
    ];

    expect(matchLibraryToPaper(paper, unrelatedLibrary)).toEqual([]);
    expect(matchLibraryToPaper(makePaper({ rawText: '' }), unrelatedLibrary)).toEqual([]);
    expect(matchLibraryToPaper(paper, [])).toEqual([]);
  });

  it('matches via colon main title when distinctive (>=22 chars & >=4 words) AND guarded by nearby author surname or year', () => {
    const entry = makeLibraryEntry({
      id: 'lib-colon',
      title: 'Repeated Builds During Code Review: Subtitle Omitted In Reference List',
      authors: 'Rungroj Maipradit, Hideaki Hata',
      year: 2020,
    });

    const withAuthorGuard = makePaper({
      rawText:
        'REFERENCES\n[15] R. Maipradit et al., "Repeated Builds During Code Review," MSR, unpublished preprint.',
    });
    const matchByAuthor = matchLibraryToPaper(withAuthorGuard, [entry]);
    expect(matchByAuthor).toHaveLength(1);
    expect(matchByAuthor[0].relation).toContain('([15])');

    const withYearGuardOnly = makePaper({
      rawText:
        'REFERENCES\n[16] Anonymous Authors, "Repeated Builds During Code Review," Proc. MSR, 2020.',
    });
    const matchByYear = matchLibraryToPaper(withYearGuardOnly, [entry]);
    expect(matchByYear).toHaveLength(1);
    expect(matchByYear[0].relation).toContain('([16])');

    // Guard blocks match when neither author surname nor year is nearby
    const withoutGuard = makePaper({
      rawText:
        'DISCUSSION\nWe observed repeated builds during code review across several unrelated repositories in 2025.',
    });
    expect(matchLibraryToPaper(withoutGuard, [entry])).toEqual([]);

    // Short main title (< 22 chars) does not trigger colon match alone
    const shortColonEntry = makeLibraryEntry({
      id: 'lib-short-colon',
      title: 'Flaky Tests: A Comprehensive Taxonomy of CI Nondeterminism',
      authors: 'Unknown Authors',
      year: 2020,
    });
    const paperWithShortMain = makePaper({
      rawText: 'REFERENCES\n[4] Someone (2020), "Flaky Tests" in ICSE 2020.',
    });
    expect(matchLibraryToPaper(paperWithShortMain, [shortColonEntry])).toEqual([]);
  });

  it('matches via first-author surname + year + >=2 distinctive keywords fallback, and rejects <2 keywords or short/placeholder surnames', () => {
    const entry = makeLibraryEntry({
      id: 'lib-fallback',
      title: 'Accelerating Continuous Integration by Caching Environments and Inferring Dependencies',
      authors: 'Keheliya Gallaba, Christian Macho, Martin Pinzger, Shane McIntosh',
      year: 2021,
    });

    // Mentioned multiple times in body without year/keywords, then cited in References with reordered title
    const paper = makePaper({
      rawText: [
        'Section 1: Prior work by Gallaba focused on CI reliability.',
        'Section 2: Gallaba also inspected build logs.',
        'REFERENCES',
        '[24] K. Gallaba, C. Macho, and S. McIntosh, "Inferring Dependencies and Caching Environments for Fast CI," IEEE TSE, 2021.',
      ].join('\n'),
    });

    const matches = matchLibraryToPaper(paper, [entry]);
    expect(matches).toHaveLength(1);
    expect(matches[0].id).toBe('lib-match-lib-fallback');
    // Author-year fallback where first 5 words of entry title don't appear in order -> generic verified relation
    expect(matches[0].relation).toBe(
      "Cited in this paper's references — verified from full paper text & your personal library."
    );

    // Only 1 distinctive keyword ("caching"); "empirical", "study", "builds" are stopwords -> must NOT match
    const onlyOneKeywordPaper = makePaper({
      rawText:
        'REFERENCES\n[25] K. Gallaba, "An Empirical Study of Caching in Software Builds," ICSE 2021.',
    });
    expect(matchLibraryToPaper(onlyOneKeywordPaper, [entry])).toEqual([]);

    // Placeholder author cannot use Rule 3 fallback
    const placeholderEntry = makeLibraryEntry({
      ...entry,
      id: 'lib-placeholder-fallback',
      authors: 'Unknown Authors',
    });
    expect(matchLibraryToPaper(paper, [placeholderEntry])).toEqual([]);

    // Very short surname (< 4 chars, e.g., "Li") must not trigger false fallback matches
    const shortSurnameEntry = makeLibraryEntry({
      id: 'lib-short-surname',
      title: 'Automated Flaky Quarantine Scheduling in Distributed Pipelines',
      authors: 'Bo Li',
      year: 2022,
    });
    const paperWithShortSubstring = makePaper({
      rawText:
        'REFERENCES\n[9] A. Smith, "Quarantine Scheduling in Linux Pipelines," 2022.',
    });
    expect(matchLibraryToPaper(paperWithShortSubstring, [shortSurnameEntry])).toEqual([]);
  });

  it('prefers the reference number near the back of the paper when the title appears earlier in prose', () => {
    const paper = makePaper({
      rawText: [
        'I. INTRODUCTION',
        'Following [1], we revisit Repeated Builds During Code Review: An Empirical Study of the OpenStack Community in detail.',
        '',
        'VIII. REFERENCES',
        '[1] S. Keshav, "How to Read a Paper," CCR, 2007.',
        '[11] R. Maipradit, H. Hata, and K. Matsumoto, "Repeated Builds During Code Review: An Empirical Study of the OpenStack Community," MSR, 2020.',
      ].join('\n'),
    });

    const entry = makeLibraryEntry({
      id: 'lib-back-ref',
      title: 'Repeated Builds During Code Review: An Empirical Study of the OpenStack Community',
      authors: 'Rungroj Maipradit, Hideaki Hata, Kenichi Matsumoto',
      year: 2020,
    });

    const matches = matchLibraryToPaper(paper, [entry]);
    expect(matches).toHaveLength(1);
    expect(matches[0].relation).toContain('([11])');
  });

  it('handles "Author et al." and hyphenated surnames in Rule 2 and Rule 3 matching', () => {
    const etAlEntry = makeLibraryEntry({
      id: 'lib-etal',
      title: 'Accelerating Continuous Integration by Caching Environments and Inferring Dependencies',
      authors: 'Gallaba et al.',
      year: 2021,
    });
    const hyphenEntry = makeLibraryEntry({
      id: 'lib-hyphen',
      title: 'Telemetry Drift Signatures for Automated Canary Rollbacks',
      authors: 'Maria García-López',
      year: 2023,
    });
    const paper = makePaper({
      rawText: [
        'REFERENCES',
        '[14] K. Gallaba, C. Macho, "Inferring Dependencies and Caching Environments for Fast CI," 2021.',
        '[29] M. Garcia-Lopez, "Telemetry Signatures and Canary Rollbacks in Practice," 2023.',
      ].join('\n'),
    });

    const matches = matchLibraryToPaper(paper, [etAlEntry, hyphenEntry]);
    expect(matches.map((m) => m.id)).toEqual(['lib-match-lib-etal', 'lib-match-lib-hyphen']);
  });

  it('checks later occurrences in Rule 2 and scans backwards with whole-word surname matching in Rule 3', () => {
    const rule2Entry = makeLibraryEntry({
      id: 'lib-rule2-multi',
      title: 'Repeated Builds During Code Review: Subtitle That Differs Slightly',
      authors: 'Rungroj Maipradit',
      year: 2023,
    });
    const bellEntry = makeLibraryEntry({
      id: 'lib-bell',
      title: 'Flaky Quarantine Isolation Policies for Distributed Builds',
      authors: 'Jonathan Bell',
      year: 2021,
    });
    const manyProseMentions = Array.from(
      { length: 16 },
      (_, i) => `Section ${i + 1}: Manual labelling and Bell heuristics were discussed.`
    ).join('\n');

    const paper = makePaper({
      rawText: [
        'Section 1: We study Repeated Builds During Code Review without citing anyone yet.',
        manyProseMentions,
        'REFERENCES',
        '[11] R. Maipradit, "Repeated Builds During Code Review: An Empirical Study," 2023.',
        '[40] J. Bell, "Quarantine Policies and Isolation for Flaky CI," 2021.',
      ].join('\n'),
    });

    const matches = matchLibraryToPaper(paper, [rule2Entry, bellEntry]);
    expect(matches.map((m) => m.id)).toEqual(['lib-match-lib-rule2-multi', 'lib-match-lib-bell']);

    // "bell" must NOT falsely match inside "labelling"
    const substringOnlyPaper = makePaper({
      rawText:
        'REFERENCES\n[40] A. Smith, "Manual labelling of Quarantine Isolation Policies," 2021.',
    });
    expect(matchLibraryToPaper(substringOnlyPaper, [bellEntry])).toEqual([]);
  });

  it('defensively ignores malformed library entries and missing fields without throwing', () => {
    const paper = makePaper({ rawText: 'REFERENCES\n[1] Some citation text.' });
    const malformed = [
      null,
      undefined,
      {},
      { id: 123, title: 456, authors: null, year: 'bad' },
    ] as unknown as LibraryEntry[];
    expect(matchLibraryToPaper(paper, malformed)).toEqual([]);
    expect(matchLibraryToPaper({ id: 'p', title: 'T', rawText: '' }, malformed)).toEqual([]);
  });

  it('supports bidirectional reverse-citation matching when a newer saved library paper cites the currently open older paper', () => {
    const olderOpenPaper = makePaper({
      id: 'paper-maipradit-2023',
      title: 'Repeated Builds During Code Review: An Empirical Study of the OpenStack Community',
      authors: 'Rungroj Maipradit, Hideaki Hata, Kenichi Matsumoto',
      year: 2023,
      rawText: [
        'I. INTRODUCTION',
        'Code review in OpenStack frequently triggers repeated CI builds.',
        'VII. REFERENCES',
        '[1] A. EarlyAuthor, "Foundational Continuous Integration Study," ICSE, 2018.',
      ].join('\n'),
    });

    const newerLibraryEntry = makeLibraryEntry({
      id: 'lib-brus-2025',
      title: 'An Empirical Study of Flaky CI Builds in OpenStack Code Reviews',
      authors: 'Anna Brus, Shane McIntosh',
      year: 2025,
      referencesText: [
        'VII. REFERENCES',
        '[10] K. Gallaba et al., "Lessons from Eight Years of Operational Data," ICSE, 2022.',
        '[11] R. Maipradit, H. Hata, and K. Matsumoto, “Repeated Builds During Code\nReview: An Empirical Study of the Open-\nStack Community,” in Proc. MSR, 2023, pp. 1–11.',
      ].join('\n'),
    });

    const matches = matchLibraryToPaper(olderOpenPaper, [newerLibraryEntry]);
    expect(matches).toHaveLength(1);
    expect(matches[0]).toEqual({
      id: 'lib-match-lib-brus-2025',
      title: 'An Empirical Study of Flaky CI Builds in OpenStack Code Reviews',
      authors: 'Anna Brus, Shane McIntosh',
      year: 2025,
      relation: "Cites this paper ([11]) — verified from your saved library paper's references.",
      ring: 'inner',
    });

    // Reverse citation without a bracketed citation number falls back to generic reverse relation
    const unnumberedLibraryEntry = makeLibraryEntry({
      id: 'lib-unnumbered-2025',
      title: 'Another Follow-Up Study on OpenStack Rechecks',
      authors: 'B. Followup',
      year: 2025,
      referencesText:
        'REFERENCES\nMaipradit, R., Hata, H., & Matsumoto, K. (2023). Repeated Builds During Code Review: An Empirical Study of the OpenStack Community. MSR.',
    });
    const unnumberedMatches = matchLibraryToPaper(olderOpenPaper, [unnumberedLibraryEntry]);
    expect(unnumberedMatches).toHaveLength(1);
    expect(unnumberedMatches[0].relation).toBe(
      "Cites this paper — verified from your saved library paper's references."
    );

    // Reverse citation via Rule 3 (author surname + year + >=2 distinctive keywords) when title is reordered
    const reorderedRefLibraryEntry = makeLibraryEntry({
      id: 'lib-reordered-2025',
      title: 'CI Build Overhead in Large Open Source Projects',
      authors: 'C. Researcher',
      year: 2025,
      referencesText:
        'REFERENCES\n[4] R. Maipradit et al., "OpenStack Community Repeated Rechecks During Code Review," MSR, 2023.',
    });
    const reorderedMatches = matchLibraryToPaper(olderOpenPaper, [reorderedRefLibraryEntry]);
    expect(reorderedMatches).toHaveLength(1);
    expect(reorderedMatches[0].relation).toBe(
      "Cites this paper — verified from your saved library paper's references."
    );

    // Library paper without referencesText or unrelated referencesText does not falsely match
    const unrelatedRefsEntry = makeLibraryEntry({
      id: 'lib-unrelated-2025',
      title: 'Unrelated Distributed Storage Study',
      authors: 'D. Storage',
      year: 2025,
      referencesText: 'REFERENCES\n[1] L. Lamport, "Time, Clocks, and the Ordering of Events," 1978.',
    });
    expect(matchLibraryToPaper(olderOpenPaper, [unrelatedRefsEntry])).toEqual([]);
  });
});

describe('extractReferencesSection', () => {
  it('returns empty string for empty, whitespace-only, or non-string input', () => {
    expect(extractReferencesSection('')).toBe('');
    expect(extractReferencesSection('   \n\t  ')).toBe('');
    expect(extractReferencesSection(null as unknown as string)).toBe('');
    expect(extractReferencesSection(undefined as unknown as string)).toBe('');
    expect(extractReferencesSection(12345 as unknown as string)).toBe('');
  });

  it('returns trimmed full text when rawText is shorter than or equal to maxChars', () => {
    const shortText = '  I. Intro\nShort paper text.\nREFERENCES\n[1] A. Smith, 2020.  ';
    expect(extractReferencesSection(shortText)).toBe(shortText.trim());
    expect(extractReferencesSection(shortText, shortText.length)).toBe(shortText.trim());
  });

  it('extracts from the back-half REFERENCES heading in long text and caps at maxChars', () => {
    const frontHalf = 'A'.repeat(12000);
    const earlyToc = '\nREFERENCES\n'; // before 45% mark -> must be ignored
    const midBody = 'B'.repeat(12000);
    const refsSection =
      'VII. REFERENCES\n[1] First Ref\n[11] R. Maipradit, "Repeated Builds During Code Review," 2023.\n' +
      'C'.repeat(20000);
    const longPaper = `${frontHalf}${earlyToc}${midBody}\n${refsSection}`;

    const extracted = extractReferencesSection(longPaper, 18000);
    expect(extracted.startsWith('VII. REFERENCES')).toBe(true);
    expect(extracted).toContain('[11] R. Maipradit');
    expect(extracted.length).toBeLessThanOrEqual(18000);
  });

  it('ignores wrapped prose starting with "References in..." and matches real back-half headings or falls back to tail', () => {
    const bodyPrefix = 'Intro '.repeat(2500);
    const wrappedProse =
      '\nReferences in this section summarize earlier empirical findings.\n' +
      'More prose '.repeat(1200);
    const realRefs = '\nBIBLIOGRAPHY\n[2] Real Bibliography Entry, 2024.';
    const withRealRefs = `${bodyPrefix}${wrappedProse}${realRefs}`;

    const extractedWithHeading = extractReferencesSection(withRealRefs, 5000);
    expect(extractedWithHeading.startsWith('BIBLIOGRAPHY')).toBe(true);
    expect(extractedWithHeading).toContain('[2] Real Bibliography Entry');
    expect(extractedWithHeading).not.toContain('References in this section');

    // Without a real heading, wrapped prose "References in..." must NOT anchor extraction; falls back to tail
    const withoutRealRefs = `${bodyPrefix}\nReferences in prior studies are discussed below.\n${'Z'.repeat(15000)}`;
    const extractedFallback = extractReferencesSection(withoutRealRefs, 18000);
    expect(extractedFallback).not.toContain('References in prior studies');
    expect(extractedFallback.length).toBe(12000);
    expect(extractedFallback).toBe('Z'.repeat(12000));
  });

  it('falls back to the tail (capped at min(12000, maxChars)) when no heading is present', () => {
    const longNoHeading = 'X'.repeat(25000) + 'TAIL_MARKER_END';
    const defaultTail = extractReferencesSection(longNoHeading);
    expect(defaultTail.length).toBe(12000);
    expect(defaultTail.endsWith('TAIL_MARKER_END')).toBe(true);

    const smallMaxTail = extractReferencesSection(longNoHeading, 4000);
    expect(smallMaxTail.length).toBe(4000);
    expect(smallMaxTail.endsWith('TAIL_MARKER_END')).toBe(true);
  });
});

describe('mergeInnerRing', () => {
  const aiVerified: ContextPaper = {
    id: 'in-1',
    title: 'Accelerating Continuous Integration by Caching Environments',
    authors: 'Gallaba et al.',
    year: 2021,
    relation: 'Direct predecessor cited in Sec. II for rule-based CI dependency caching.',
    ring: 'inner',
  };

  const aiTruncated: ContextPaper = {
    id: 'in-2',
    title: 'Repeated Builds During Code Review: An Empirical Study of the OpenStack Community',
    authors: 'Maipradit et al.',
    year: 2020,
    relation: 'In reader library; citation cannot be verified because references were truncated.',
    ring: 'inner',
  };

  const matchedMaipradit: ContextPaper = {
    id: 'lib-match-lib-11',
    title: 'Repeated Builds During Code Review: An Empirical Study of the OpenStack Community',
    authors: 'Rungroj Maipradit, Hideaki Hata, Kenichi Matsumoto',
    year: 2020,
    relation: 'Cited in this paper ([11]) — verified from full paper text & your personal library.',
    ring: 'inner',
  };

  const matchedGallaba: ContextPaper = {
    id: 'lib-match-lib-gallaba',
    title: 'Accelerating Continuous Integration by Caching Environments',
    authors: 'Keheliya Gallaba et al.',
    year: 2021,
    relation: 'Cited in this paper ([3]) — verified from full paper text & your personal library.',
    ring: 'inner',
  };

  it('returns the exact same aiInnerRing reference when no library matches exist and no stale lib-match entries are present', () => {
    const aiRing = [aiVerified];
    const merged = mergeInnerRing(aiRing, []);
    expect(merged).toBe(aiRing);
  });

  it('drops stale lib-match-* entries when removed from the library while retaining AI entries', () => {
    const withStale: ContextPaper[] = [matchedMaipradit, aiVerified];
    const merged = mergeInnerRing(withStale, []);
    expect(merged).toEqual([aiVerified]);
  });

  it('upgrades unverified/truncated AI relations with verified deterministic matches and deduplicates by normalized title', () => {
    const aiWithVariantPunctuation: ContextPaper = {
      ...aiTruncated,
      title: 'Repeated Builds During Code Review — An Empirical Study of the OpenStack Community',
    };

    const merged = mergeInnerRing(
      [aiWithVariantPunctuation],
      [matchedMaipradit, { ...matchedMaipradit, id: 'lib-match-dup' }]
    );

    expect(merged).toHaveLength(1);
    expect(merged[0]).toEqual(matchedMaipradit);
  });

  it('preserves rich verified AI relations with their original ID and is idempotent across repeated merges', () => {
    const mergedOnce = mergeInnerRing([aiVerified, aiTruncated], [matchedGallaba, matchedMaipradit]);

    expect(mergedOnce).toHaveLength(2);
    expect(mergedOnce[0]).toEqual(aiVerified);
    expect(mergedOnce[1]).toEqual(matchedMaipradit);

    // Repeating mergeInnerRing (e.g. after Pass 1 UI state updates) must not degrade aiVerified
    const mergedTwice = mergeInnerRing(mergedOnce, [matchedGallaba, matchedMaipradit]);
    expect(mergedTwice).toEqual(mergedOnce);
  });

  it('handles non-array or malformed AI innerRing items defensively without throwing', () => {
    const malformedAi = [
      null,
      { id: 'broken-only-id' },
      { title: 'missing-id' },
      aiVerified,
    ] as unknown as ContextPaper[];
    expect(mergeInnerRing(malformedAi, [matchedMaipradit])).toEqual([matchedMaipradit, aiVerified]);
    expect(mergeInnerRing(undefined as unknown as ContextPaper[], [matchedMaipradit])).toEqual([
      matchedMaipradit,
    ]);
  });

  it('places verified library matches first and keeps remaining distinct AI inner-ring items afterwards', () => {
    const merged = mergeInnerRing([aiVerified], [matchedMaipradit]);
    expect(merged).toEqual([matchedMaipradit, aiVerified]);
  });

  it('returns empty string from extractReferencesSection when maxChars <= 0', () => {
    expect(extractReferencesSection('Some body\nREFERENCES\n[1] Paper A.', 0)).toBe('');
    expect(extractReferencesSection('Some body without heading.', -10)).toBe('');
  });
});
