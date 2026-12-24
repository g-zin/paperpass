import { describe, expect, it } from 'vitest';
import { extractPaperMetadataFromPdfText, PdfMetaInfo } from '@/lib/pdf-metadata';

describe('extractPaperMetadataFromPdfText', () => {
  it('extracts title, multi-line authors with footnote symbols, CreationDate year, Abstract summary, and referencesText from an IEEE 2-column paper with empty PDF metadata', () => {
    const rawText = [
      'Repeated Builds During Code Review:',
      'An Empirical Study of the OpenStack Com-',
      'munity',
      'Rungroj Maipradit∗, Hideaki Hata‡',
      'Kenichi Matsumoto§, Tao Xiao1,2, Dong Wang3',
      'Nara Institute of Science and Technology, Japan',
      'Email: {maipradit, hata, matsumoto}@is.naist.jp',
      'Abstract—Continuous integration (CI) systems frequently trigger',
      'repeated builds during code review when developers rebase or',
      'recheck patches. We empirically study 12,400 OpenStack reviews',
      'to quantify wasted compute time and root causes.',
      'I. INTRODUCTION',
      'Modern code review relies heavily on automated CI feedback.',
      'VII. REFERENCES',
      '[1] K. Gallaba, C. Macho, M. Pinzger, and S. McIntosh, "Noise and heterogeneity in historical build data," ESEC/FSE, 2018.',
    ].join('\n');

    const result = extractPaperMetadataFromPdfText(rawText, 'msr_paper.pdf', {
      Title: '',
      Author: '',
      CreationDate: 'D:20230808163206Z',
    });

    expect(result.title).toBe(
      'Repeated Builds During Code Review: An Empirical Study of the OpenStack Community'
    );
    expect(result.authors).toBe(
      'Rungroj Maipradit, Hideaki Hata, Kenichi Matsumoto, Tao Xiao, Dong Wang'
    );
    expect(result.year).toBe(2023);
    expect(result.fiveCsSummary).toContain(
      'Continuous integration (CI) systems frequently trigger repeated builds during code review'
    );
    expect(result.referencesText).toContain('VII. REFERENCES');
    expect(result.referencesText).toContain('K. Gallaba');
  });

  it('extracts ACM PACMSE ALL-CAPS authors, prioritizes valid embedded Title metadata, and falls back to first prose block when Abstract heading is absent', () => {
    const rawText = [
      'Proc. ACM Softw. Eng., Vol. 2, No. FSE, Article 42',
      'Uncovering Hidden Flakiness in Continuous Integration Pipelines',
      'GENGYI SUN, University of Waterloo, Canada',
      'SHANE MCINTOSH, University of Waterloo, Canada',
      'Automated test suites often exhibit intermittent failures that erode developer confidence in continuous integration pipelines. We conduct a mixed-methods investigation across industrial repositories to isolate environmental root causes.',
      '1 INTRODUCTION',
      'Flaky tests waste substantial engineering hours.',
      'REFERENCES',
      '[1] Z. Zeng et al., "How Trustworthy is Your CI Accelerator?," ASE, 2024.',
    ].join('\n');

    const result = extractPaperMetadataFromPdfText(rawText, 'pacmse_fse2025.pdf', {
      Title: 'Uncovering Hidden Flakiness in Continuous Integration Pipelines',
      CreationDate: 'D:20250412090000Z',
    });

    expect(result.title).toBe(
      'Uncovering Hidden Flakiness in Continuous Integration Pipelines'
    );
    expect(result.authors).toBe('Gengyi Sun, Shane Mcintosh');
    expect(result.year).toBe(2025);
    expect(result.fiveCsSummary).toContain(
      'Automated test suites often exhibit intermittent failures'
    );
    expect(result.referencesText).toContain('How Trustworthy is Your CI Accelerator');
  });

  it('extracts 5+ authors from a multi-column ACM author block spanning ~25-35 lines', () => {
    const rawText = [
      'Evaluating Program Analysis and Machine Learning CI Accelerators at Scale',
      'Alice Morgan',
      'University of Waterloo',
      'Waterloo, Canada',
      'amorgan@uwaterloo.ca',
      'Benjamin Cho',
      'Department of Computer Science',
      'Toronto, Canada',
      'bcho@example.edu',
      'Clara Lindqvist',
      'Chalmers University of Technology',
      'Gothenburg, Sweden',
      'clara@chalmers.se',
      'David Okafor',
      'Software Rebels Lab',
      'Waterloo, Canada',
      'dokafor@example.edu',
      'Elena Rossi',
      'Polytechnic Institute',
      'Milan, Italy',
      'erossi@polimi.it',
      'Farid Mansour',
      'Ubisoft La Forge',
      'Montreal, Canada',
      'fmansour@ubisoft.com',
      'Abstract',
      'We benchmark six continuous integration acceleration frameworks across large polyglot repositories to measure build-outcome fidelity and wall-clock savings.',
      '1. INTRODUCTION',
      'CI costs scale rapidly with repository size.',
    ].join('\n');

    const result = extractPaperMetadataFromPdfText(rawText, 'icse2024_ci.pdf');

    expect(result.title).toBe(
      'Evaluating Program Analysis and Machine Learning CI Accelerators at Scale'
    );
    expect(result.authors).toBe(
      'Alice Morgan, Benjamin Cho, Clara Lindqvist, David Okafor, Elena Rossi, Farid Mansour'
    );
    expect(result.year).toBe(2024);
    expect(result.fiveCsSummary).toContain(
      'We benchmark six continuous integration acceleration frameworks'
    );
  });

  it('skips arXiv/running headers, strips NUL and control characters from Author metadata, and extracts year from arXiv ID (2602.09311 -> 2026)', () => {
    const rawText = [
      'arXiv:2602.09311v1 [cs.SE] 11 Feb 2026',
      'Preprint. Under review.',
      'How to Read a Paper Using AI: A Three-Pass Method',
      'S. Keshav, Yashar Ganjali',
      'Abstract',
      'We adapt the classic three-pass paper reading methodology for interactive AI reading coaches that preserve deep comprehension without spoiling active reading.',
    ].join('\n');

    const result = extractPaperMetadataFromPdfText(rawText, 'arxiv_2602.09311.pdf', {
      Author: 'S.\u0000Keshav;\u0000Yashar\u0007Ganjali',
    });

    expect(result.title).toBe('How to Read a Paper Using AI: A Three-Pass Method');
    expect(result.authors).toBe('S. Keshav, Yashar Ganjali');
    expect(result.authors).not.toMatch(/[\u0000-\u001F\u007F]/);
    expect(result.year).toBe(2026);
    expect(result.fiveCsSummary).toContain(
      'We adapt the classic three-pass paper reading methodology'
    );
  });

  it('rejects placeholder PDF metadata titles ("Untitled", "main.pdf") in favor of extracted title or cleaned filename', () => {
    const rawWithTitle = [
      'Deterministic Citation Matching for Personal Research Libraries',
      'Jane Smith, John Doe',
      'Abstract',
      'We introduce a deterministic citation matcher that runs locally in the browser with zero LLM latency.',
    ].join('\n');

    const fromHeaderUntitled = extractPaperMetadataFromPdfText(rawWithTitle, 'fallback_name.pdf', {
      Title: 'Untitled',
    });
    expect(fromHeaderUntitled.title).toBe(
      'Deterministic Citation Matching for Personal Research Libraries'
    );

    const fromHeaderMainPdf = extractPaperMetadataFromPdfText(rawWithTitle, 'fallback_name.pdf', {
      Title: 'main.pdf',
    });
    expect(fromHeaderMainPdf.title).toBe(
      'Deterministic Citation Matching for Personal Research Libraries'
    );

    // When both PDF metadata title is placeholder AND body text has no usable title, fall back to cleaned filename
    const fromFilename = extractPaperMetadataFromPdfText('Short', 'ase2023_maipradit-study.pdf', {
      Title: 'main.pdf',
    });
    expect(fromFilename.title).toBe('ase2023 maipradit study');
  });

  it('applies year extraction priority (CreationDate -> arXiv -> filename -> copyright -> fallback) and handles empty/non-string inputs gracefully', () => {
    const currentYear = new Date().getFullYear();

    // 1. CreationDate wins over arXiv, filename, and copyright
    expect(
      extractPaperMetadataFromPdfText(
        'arXiv:2602.09311\n© 2021 IEEE\nA Study on Build Systems',
        'ase2022_paper.pdf',
        { CreationDate: 'D:20240501120000Z' }
      ).year
    ).toBe(2024);

    // 2. arXiv ID wins over filename and copyright when CreationDate is missing or out-of-range
    expect(
      extractPaperMetadataFromPdfText(
        'arXiv:2602.09311v2\n© 2021 IEEE\nA Study on Build Systems',
        'ase2022_paper.pdf',
        { CreationDate: 'D:19700101000000Z' }
      ).year
    ).toBe(2026);

    // 3. Filename year wins over copyright when CreationDate and arXiv are absent
    expect(
      extractPaperMetadataFromPdfText(
        'Copyright 2021 ACM\nA Study on Build Systems',
        'ase2023_maipradit.pdf'
      ).year
    ).toBe(2023);

    // 4. Copyright / publication year used when CreationDate, arXiv, and filename have no valid year
    expect(
      extractPaperMetadataFromPdfText(
        'Proceedings of ICSE 2022\nA Study on Build Systems',
        'paper_final.pdf'
      ).year
    ).toBe(2022);

    // 5. Fallback to current year when no year source is present
    expect(
      extractPaperMetadataFromPdfText('A Study on Build Systems', 'paper_final.pdf').year
    ).toBe(currentYear);

    // Graceful handling of empty and malformed non-string inputs
    const emptyResult = extractPaperMetadataFromPdfText('', '');
    expect(emptyResult).toEqual({
      title: 'Imported Paper',
      authors: 'Unknown Authors',
      year: currentYear,
      fiveCsSummary: 'Imported from PDF into Personal Library.',
      referencesText: '',
    });

    const malformedInfo: PdfMetaInfo = {
      Title: 12345,
      Author: null,
      CreationDate: { bad: true },
    };
    const nonStringResult = extractPaperMetadataFromPdfText(
      null as unknown as string,
      undefined as unknown as string,
      malformedInfo
    );
    expect(nonStringResult).toEqual({
      title: 'paper',
      authors: 'Unknown Authors',
      year: currentYear,
      fiveCsSummary: 'Imported from PDF into Personal Library.',
      referencesText: '',
    });
  });

  it('does not corrupt titles, authors, or summaries containing "Usage", "Causal", "Meta-Analysis", "Google", or "Susan", and parses pre-2020 arXiv IDs', () => {
    const rawText = [
      'A Meta-Analysis of Causal API Usage at Google',
      'Susan Chen1,2,3, Usama Malik, Musa Al-Mansoor',
      'Department of Computer Science, University of Waterloo, Canada',
      'Abstract—Understanding causal API usage and reusable metadata across large codebases improves usability and reduces build failures.',
      'I. INTRODUCTION',
      'Body text here.',
      'REFERENCES',
      '[1] A. Vaswani et al., "Attention Is All You Need," arXiv:1706.03762, 2017.',
    ].join('\n');

    const result = extractPaperMetadataFromPdfText(rawText, 'arXiv_1706.03762.pdf');
    expect(result.title).toBe('A Meta-Analysis of Causal API Usage at Google');
    expect(result.authors).toBe('Susan Chen, Usama Malik, Musa Al-Mansoor');
    expect(result.year).toBe(2017);
    expect(result.fiveCsSummary).toContain('Understanding causal API usage and reusable metadata');
    expect(result.referencesText).toContain('[1] A. Vaswani et al.');
  });
});
