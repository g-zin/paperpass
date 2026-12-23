import { PDFDict, PDFDocument, PDFHexString, PDFName, PDFString, StandardFonts, rgb, RGB } from 'pdf-lib';
import {
  HighlightCategory,
  ImportedAnnotation,
  PaperDocument,
  Pass1Data,
} from './types';
import { formatSectionRefs } from './text-format';

/**
 * High-contrast color palette tuned for reMarkable Paper Pro Gallery 3 color E-Ink
 * (also crisp on Onyx Boox, Kindle Scribe, and iPad).
 */
export const REMARKABLE_COLORS: Record<
  HighlightCategory,
  { label: string; rgb: RGB; bgRgb: RGB }
> = {
  research_question: {
    label: 'RESEARCH QUESTION',
    rgb: rgb(0.75, 0.12, 0.18),
    bgRgb: rgb(0.99, 0.91, 0.92),
  },
  claim: {
    label: 'CLAIM',
    rgb: rgb(0.1, 0.32, 0.72),
    bgRgb: rgb(0.91, 0.94, 0.99),
  },
  evidence: {
    label: 'EVIDENCE',
    rgb: rgb(0.08, 0.5, 0.26),
    bgRgb: rgb(0.9, 0.97, 0.92),
  },
  assumption: {
    label: 'ASSUMPTION',
    rgb: rgb(0.68, 0.45, 0.02),
    bgRgb: rgb(0.99, 0.96, 0.84),
  },
};

/**
 * Sanitizes text to WinAnsi-safe ASCII/Latin-1 for pdf-lib StandardFonts.
 */
function toWinAnsiSafe(input: string): string {
  return formatSectionRefs(input)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u221A/g, 'sqrt')
    .replace(/\u00B2/g, '^2')
    .replace(/\u00B7/g, '*')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, ' ');
}

function wrapText(text: string, maxCharsPerLine: number): string[] {
  const safe = toWinAnsiSafe(text);
  const words = safe.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if ((current + ' ' + word).trim().length <= maxCharsPerLine) {
      current = (current + ' ' + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Exports a reMarkable Paper Pro / Color E-Ink ready PDF containing:
 * 1. Pass 1 Five Cs + Background & Reading Plan Cover Sheet
 * 2. 4-Color Keshav Highlights Sheet (Red/Blue/Green/Yellow)
 * 3. Optional original paper PDF pages appended right after
 * Also embeds PDF Text annotations so re-importing into PaperPass works losslessly.
 */
export async function exportRemarkablePdf(
  paper: PaperDocument,
  pass1: Pass1Data,
  originalPdfBytes?: Uint8Array
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${paper.title} — PaperPass (reMarkable Pro Edition)`);
  pdfDoc.setAuthor(paper.authors || 'PaperPass');
  pdfDoc.setSubject('PaperPass Keshav & Ganjali (2026) 4-Color Annotated Study Pack');
  pdfDoc.setKeywords(['paperpass:v1', 'remarkable-pro', 'keshav-3-pass', 'e-ink']);

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Page 1: Pass 1 Cover Sheet (Five Cs + Background + Reading Plan)
  const page1 = pdfDoc.addPage([612, 792]);
  const margin = 48;
  let y = 744;

  // Header bar
  page1.drawRectangle({
    x: margin,
    y: y - 4,
    width: 612 - margin * 2,
    height: 22,
    color: rgb(0.11, 0.13, 0.18),
  });
  page1.drawText('PAPERPASS  |  KESHAV & GANJALI (2026)  |  REMARKABLE PAPER PRO EDITION', {
    x: margin + 8,
    y: y + 3,
    size: 8.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  y -= 28;

  // Title
  for (const line of wrapText(paper.title, 62)) {
    page1.drawText(line, { x: margin, y, size: 16, font: fontBold, color: rgb(0.08, 0.08, 0.1) });
    y -= 20;
  }

  for (const line of wrapText(`${paper.authors} (${paper.year}) - ${paper.venue}`, 88)) {
    page1.drawText(line, { x: margin, y, size: 9, font: fontRegular, color: rgb(0.32, 0.34, 0.4) });
    y -= 13;
  }
  y -= 10;

  // Five Cs Section
  page1.drawText('PASS 1: THE FIVE Cs', {
    x: margin,
    y,
    size: 11,
    font: fontBold,
    color: rgb(0.1, 0.25, 0.55),
  });
  y -= 16;

  const fiveCRows: Array<[string, string]> = [
    ['Category', pass1.fiveCs.category],
    ['Context', pass1.fiveCs.context],
    ['Correctness', pass1.fiveCs.correctness],
    ['Contributions', pass1.fiveCs.contributions],
    ['Clarity', pass1.fiveCs.clarity],
  ];

  for (const [label, value] of fiveCRows) {
    const lines = wrapText(`${label}: ${value}`, 86);
    for (let i = 0; i < lines.length; i++) {
      if (y < 70) break;
      page1.drawText(lines[i], {
        x: margin + (i === 0 ? 0 : 12),
        y,
        size: 9.5,
        font: i === 0 ? fontBold : fontRegular,
        color: rgb(0.12, 0.12, 0.14),
      });
      y -= 13;
    }
    y -= 3;
  }

  y -= 8;
  page1.drawText('PASS 2 READING PLAN & CHECKLIST (USE STYLUS TO CHECK OFF)', {
    x: margin,
    y,
    size: 10.5,
    font: fontBold,
    color: rgb(0.1, 0.25, 0.55),
  });
  y -= 16;

  for (const q of pass1.readingPlan.questions) {
    for (const line of wrapText(`[ ] Q: ${q}`, 84)) {
      if (y < 70) break;
      page1.drawText(line, { x: margin + 4, y, size: 9.5, font: fontRegular, color: rgb(0.12, 0.12, 0.14) });
      y -= 13;
    }
  }
  for (const lookup of pass1.readingPlan.lookups) {
    for (const line of wrapText(`[ ] Look up: ${lookup}`, 84)) {
      if (y < 70) break;
      page1.drawText(line, { x: margin + 4, y, size: 9.5, font: fontRegular, color: rgb(0.12, 0.12, 0.14) });
      y -= 13;
    }
  }

  // Margin notes box for stylus
  if (y > 140) {
    y -= 12;
    page1.drawRectangle({
      x: margin,
      y: 48,
      width: 612 - margin * 2,
      height: y - 54,
      borderColor: rgb(0.75, 0.77, 0.8),
      borderWidth: 1,
      color: rgb(0.99, 0.99, 0.98),
    });
    page1.drawText('STYLUS NOTES (Pass 1 & Pass 2 Impressions):', {
      x: margin + 10,
      y: y - 20,
      size: 8.5,
      font: fontBold,
      color: rgb(0.45, 0.48, 0.52),
    });
  }

  // Page 2: 4-Color Keshav Verbatim Highlights Sheet
  let hlPage = pdfDoc.addPage([612, 792]);
  let hy = 744;

  hlPage.drawText('PASS 1: 4-COLOR VERBATIM HIGHLIGHTS (KESHAV & GANJALI 2026)', {
    x: margin,
    y: hy,
    size: 11,
    font: fontBold,
    color: rgb(0.1, 0.12, 0.18),
  });
  hy -= 16;
  hlPage.drawText('Red = Research Question  |  Blue = Claim  |  Green = Evidence  |  Yellow = Assumption', {
    x: margin,
    y: hy,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.35, 0.37, 0.42),
  });
  hy -= 22;

  for (const hl of pass1.highlights) {
    const palette = REMARKABLE_COLORS[hl.category] ?? REMARKABLE_COLORS.claim;
    const quoteLines = wrapText(`"${hl.quote}"`, 80);
    const boxHeight = Math.max(46, 24 + quoteLines.length * 13);

    if (hy - boxHeight < 52) {
      hlPage = pdfDoc.addPage([612, 792]);
      hy = 744;
    }

    // Color-coded highlight card
    hlPage.drawRectangle({
      x: margin,
      y: hy - boxHeight,
      width: 612 - margin * 2,
      height: boxHeight,
      color: palette.bgRgb,
    });
    // Left color accent bar
    hlPage.drawRectangle({
      x: margin,
      y: hy - boxHeight,
      width: 5,
      height: boxHeight,
      color: palette.rgb,
    });

    hlPage.drawText(`${palette.label}  (${toWinAnsiSafe(hl.section)})`, {
      x: margin + 12,
      y: hy - 14,
      size: 8.5,
      font: fontBold,
      color: palette.rgb,
    });

    let lineY = hy - 28;
    for (const ql of quoteLines) {
      hlPage.drawText(ql, {
        x: margin + 12,
        y: lineY,
        size: 9.2,
        font: fontRegular,
        color: rgb(0.1, 0.1, 0.12),
      });
      lineY -= 13;
    }

    // Embed real PDF Text annotation so reMarkable / Boox / PaperPass import sees it natively
    const annotRef = pdfDoc.context.register(
      pdfDoc.context.obj({
        Type: PDFName.of('Annot'),
        Subtype: PDFName.of('Text'),
        Rect: [margin, hy - boxHeight, margin + 18, hy - boxHeight + 18],
        Contents: PDFString.of(`[${hl.category}] (${toWinAnsiSafe(hl.section)}) ${toWinAnsiSafe(hl.quote)}`),
        T: PDFString.of('PaperPass'),
      })
    );
    const existingAnnots = hlPage.node.Annots();
    if (existingAnnots) {
      existingAnnots.push(annotRef);
    } else {
      hlPage.node.set(PDFName.of('Annots'), pdfDoc.context.obj([annotRef]));
    }

    hy -= boxHeight + 12;
  }

  // Append original uploaded PDF pages if provided
  if (originalPdfBytes && originalPdfBytes.byteLength > 0) {
    try {
      const sourceDoc = await PDFDocument.load(originalPdfBytes, { ignoreEncryption: true });
      const copiedPages = await pdfDoc.copyPages(sourceDoc, sourceDoc.getPageIndices());
      for (const copied of copiedPages) {
        pdfDoc.addPage(copied);
      }
    } catch {
      // If original PDF cannot be merged, keep the generated study pack valid
    }
  }

  return pdfDoc.save();
}

/**
 * Imports annotations (Highlights, FreeText, Sticky Notes, reMarkable exported comments)
 * from an annotated PDF back into PaperPass.
 */
export async function importAnnotatedPdf(
  pdfBytes: Uint8Array
): Promise<{ pageCount: number; annotations: ImportedAnnotation[] }> {
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const annotations: ImportedAnnotation[] = [];

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const annots = page.node.Annots();
    if (!annots) continue;

    for (let j = 0; j < annots.size(); j++) {
      const dict = annots.lookup(j);
      if (!(dict instanceof PDFDict)) continue;

      const rawContents = dict.lookup(PDFName.of('Contents'));
      if (!rawContents) continue;

      let text = '';
      if (rawContents instanceof PDFString || rawContents instanceof PDFHexString) {
        text = rawContents.decodeText().trim();
      } else {
        text = String(rawContents).replace(/^\(|\)$/g, '').trim();
      }
      if (!text) continue;

      let category: ImportedAnnotation['category'] = 'margin_note';
      const tagMatch = text.match(/^\[(research_question|claim|evidence|assumption)\]\s*/i);
      if (tagMatch) {
        category = tagMatch[1].toLowerCase() as HighlightCategory;
        text = text.slice(tagMatch[0].length).trim();
      }

      annotations.push({
        id: `imp-${i + 1}-${j + 1}`,
        page: i + 1,
        category,
        text,
        source: 'remarkable',
      });
    }
  }

  return { pageCount: pages.length, annotations };
}
