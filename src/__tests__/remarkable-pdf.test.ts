import { describe, expect, it } from 'vitest';
import { PDFDocument, PDFName, PDFString } from 'pdf-lib';
import { DEMO_PAPER, DEMO_PASS1 } from '@/lib/demo-data';
import { exportRemarkablePdf, importAnnotatedPdf } from '@/lib/remarkable-pdf';

describe('remarkable-pdf (4-Color E-Ink Export & Round-Trip Import)', () => {
  it('exports a valid multi-page reMarkable Paper Pro PDF with embedded 4-color annotations', async () => {
    const bytes = await exportRemarkablePdf(DEMO_PAPER, DEMO_PASS1);

    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.byteLength).toBeGreaterThan(1000);

    // Verify PDF magic header %PDF-
    const header = new TextDecoder('ascii').decode(bytes.slice(0, 5));
    expect(header).toBe('%PDF-');

    // Load with pdf-lib and verify page count and embedded annotations
    const loaded = await PDFDocument.load(bytes);
    expect(loaded.getPageCount()).toBeGreaterThanOrEqual(2);
    expect(loaded.getTitle()).toContain('How Trustworthy is Your CI Accelerator');

    const { pageCount, annotations } = await importAnnotatedPdf(bytes);
    expect(pageCount).toBe(loaded.getPageCount());
    expect(annotations.length).toBe(DEMO_PASS1.highlights.length);
  });

  it('merges an original PDF after the generated Pass 1 cover and highlights sheets', async () => {
    const baseBytes = await exportRemarkablePdf(DEMO_PAPER, DEMO_PASS1);
    const baseDoc = await PDFDocument.load(baseBytes);
    const basePages = baseDoc.getPageCount();

    // Build a 2-page original PDF
    const origDoc = await PDFDocument.create();
    origDoc.addPage([612, 792]);
    origDoc.addPage([612, 792]);
    const origBytes = await origDoc.save();

    const mergedBytes = await exportRemarkablePdf(DEMO_PAPER, DEMO_PASS1, origBytes);
    const mergedDoc = await PDFDocument.load(mergedBytes);

    expect(mergedDoc.getPageCount()).toBe(basePages + 2);
  });

  it('still produces a valid study pack if originalPdfBytes is malformed', async () => {
    const badBytes = new Uint8Array([1, 2, 3, 4, 5]);
    const bytes = await exportRemarkablePdf(DEMO_PAPER, DEMO_PASS1, badBytes);

    const header = new TextDecoder('ascii').decode(bytes.slice(0, 5));
    expect(header).toBe('%PDF-');

    const loaded = await PDFDocument.load(bytes);
    expect(loaded.getPageCount()).toBeGreaterThanOrEqual(2);
  });

  it('round-trips all four Keshav highlight categories through importAnnotatedPdf', async () => {
    const bytes = await exportRemarkablePdf(DEMO_PAPER, DEMO_PASS1);
    const { annotations } = await importAnnotatedPdf(bytes);

    const categories = annotations.map((a) => a.category);
    expect(categories).toEqual(
      expect.arrayContaining(['research_question', 'claim', 'evidence', 'assumption'])
    );

    for (const ann of annotations) {
      expect(ann.source).toBe('remarkable');
      expect(ann.page).toBeGreaterThanOrEqual(2);
      expect(ann.text.length).toBeGreaterThan(10);
    }
  });

  it('classifies untagged PDF annotations as margin_note', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([612, 792]);
    const annotRef = doc.context.register(
      doc.context.obj({
        Type: PDFName.of('Annot'),
        Subtype: PDFName.of('Text'),
        Rect: [50, 700, 70, 720],
        Contents: PDFString.of('Check Table 1 complexity assumptions later.'),
      })
    );
    page.node.set(PDFName.of('Annots'), doc.context.obj([annotRef]));
    const saved = await doc.save();

    const { pageCount, annotations } = await importAnnotatedPdf(saved);
    expect(pageCount).toBe(1);
    expect(annotations).toHaveLength(1);
    expect(annotations[0]).toMatchObject({
      page: 1,
      category: 'margin_note',
      text: 'Check Table 1 complexity assumptions later.',
      source: 'remarkable',
    });
  });

  it('normalizes legacy § section references to Sec. / Secs. in exported reMarkable PDF annotations', async () => {
    const legacyPass1 = {
      ...DEMO_PASS1,
      highlights: [
        {
          id: 'hl-legacy',
          category: 'claim' as const,
          quote: 'See §III–§IV and §II-A for build alignment details.',
          section: '§III–§IV',
        },
      ],
    };

    const bytes = await exportRemarkablePdf(DEMO_PAPER, legacyPass1);
    const { annotations } = await importAnnotatedPdf(bytes);
    expect(annotations).toHaveLength(1);
    expect(annotations[0].text).toContain('Secs. III-IV');
    expect(annotations[0].text).toContain('Sec. II-A');
    expect(annotations[0].text).not.toContain('§');
  });
});
