import { extractReferencesSection } from './library-match';

export interface PdfMetaInfo {
  Title?: unknown;
  Author?: unknown;
  CreationDate?: unknown;
  ModDate?: unknown;
}

export interface ExtractedPdfMetadata {
  title: string;
  authors: string;
  year: number;
  fiveCsSummary: string;
  referencesText: string;
}

const RUNNING_HEADER_RE =
  /^(?:journal of latex|ieee transactions|proceedings of|acm transactions|proc\.\s*acm|arxiv:|preprint|manuscript|vol\.\s*\d+|copyright|©|\d+\s*$)/i;

const STRICT_METADATA_RE = /(?:@|https?:\/\/|\be-?mail:|\bcorresponding author\b)/i;

const AFFILIATION_OR_META_RE =
  /(?:@|https?:\/\/|\buniversity\b|\binstitute\b|\bdepartment\b|\bfaculty\b|\bdivision\b|\bcollege\b|\bschool of\b|\blaboratory\b|\blab\b|\bubisoft\b|\bgoogle\b|\bmicrosoft\b|\bmeta(?:\s+(?:platforms|ai|inc|research)\b|(?=\s*,|\s*$))|\bcanada\b|\bjapan\b|\baustralia\b|\bunited kingdom\b|\bu\.?s\.?a\.?\b|\bgermany\b|\bfrance\b|\bchina\b|\be-?mail:|\bcorresponding author\b|\bsoftware rebels\b)/i;

const ABSTRACT_START_RE = /^abstract\b[\s:—–-]*/i;

const BAD_META_TITLE_RE =
  /^(?:untitled|document|microsoft word|latex|powerpoint|slide|paper|main|draft|[\w-]+\.(?:pdf|tex|docx?))$/i;

function cleanSpaces(text: string): string {
  return text
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toTitleCaseIfAllCaps(name: string): string {
  const letters = name.replace(/[^A-Za-z]/g, '');
  if (letters.length >= 4 && letters === letters.toUpperCase()) {
    return name
      .toLowerCase()
      .replace(/(^|[\s-])([a-z])/g, (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
  }
  return name;
}

function stripAuthorMarkers(text: string): string {
  return text
    .replace(/[∗*‡§†¶]/g, '')
    .replace(/(?<=[A-Za-z])[0-9]+(?:,[0-9]+)*(?=\s|,|$)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function looksLikeAuthorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 160) return false;
  if (ABSTRACT_START_RE.test(trimmed)) return false;
  if (/[?!:;]$/.test(trimmed)) return false;

  // Format: "GENGYI SUN, University of Waterloo, Canada"
  if (/^[A-Z][A-Z\s.-]{3,40},\s+/.test(trimmed) && AFFILIATION_OR_META_RE.test(trimmed)) {
    return true;
  }

  // Footnote/author affiliation symbols on a line with capitalized names
  if (/[∗‡§†]/.test(trimmed) && !AFFILIATION_OR_META_RE.test(trimmed)) {
    return true;
  }

  // Strip author footnote markers before splitting on commas so "Tao Xiao1,2,3" doesn't emit stray numbers
  const preCleaned = stripAuthorMarkers(trimmed);

  // Comma-separated list of 2+ person names (e.g., "Tao Xiao, Dong Wang, Shane McIntosh")
  const parts = preCleaned
    .split(/\s*,\s*|\s+\band\b\s+/i)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    const nameLike = parts.filter((p) =>
      /^[A-Z][A-Za-z'’.-]+(?:\s+[A-Z][A-Za-z'’.-]+){1,3}$/.test(toTitleCaseIfAllCaps(p))
    );
    if (nameLike.length >= Math.ceil(parts.length * 0.6)) {
      return true;
    }
  }

  // Single standalone person name (common in multi-column ACM author blocks)
  if (
    !AFFILIATION_OR_META_RE.test(trimmed) &&
    /^[A-Z][a-z'’.-]+(?:\s+[A-Z]\.?)?\s+[A-Z][a-z'’.-]+$/.test(preCleaned)
  ) {
    return true;
  }

  return false;
}

function extractTitleFromLines(lines: string[]): { title: string; nextIdx: number } {
  let idx = 0;
  while (idx < Math.min(lines.length, 6) && RUNNING_HEADER_RE.test(lines[idx])) {
    idx += 1;
  }

  const titleLines: string[] = [];
  while (idx < Math.min(lines.length, 10) && titleLines.length < 3) {
    const line = lines[idx];
    if (
      ABSTRACT_START_RE.test(line) ||
      STRICT_METADATA_RE.test(line) ||
      (titleLines.length > 0 && (AFFILIATION_OR_META_RE.test(line) || looksLikeAuthorLine(line)))
    ) {
      break;
    }
    // Stop if this looks like a long body prose sentence after we already have a title
    if (titleLines.length > 0 && line.length > 105 && /\.\s+[A-Z]/.test(line)) {
      break;
    }
    titleLines.push(line);
    idx += 1;
  }

  const joined = cleanSpaces(
    titleLines.join(' ').replace(/([A-Za-z])-\s+([a-z])/g, '$1$2')
  );
  return { title: joined, nextIdx: idx };
}

function extractAuthorsFromLines(lines: string[], startIdx: number): string {
  const collected: string[] = [];
  const limit = Math.min(lines.length, startIdx + 36);

  for (let i = startIdx; i < limit; i++) {
    const line = lines[i];
    if (ABSTRACT_START_RE.test(line) || /^I\.\s+INTRODUCTION\b/i.test(line)) {
      break;
    }
    // Stop once body prose starts (e.g., FSE/PACMSE papers without an explicit "Abstract" heading)
    if (line.length > 110 && /\.\s+[A-Z]/.test(line) && !AFFILIATION_OR_META_RE.test(line)) {
      break;
    }

    // Format: "GENGYI SUN, University of Waterloo, Canada"
    const allCapsMatch = line.match(/^([A-Z][A-Z\s.'’-]{3,45}),\s+(.+)$/);
    if (allCapsMatch && AFFILIATION_OR_META_RE.test(allCapsMatch[2])) {
      collected.push(toTitleCaseIfAllCaps(stripAuthorMarkers(allCapsMatch[1])));
      continue;
    }

    if (AFFILIATION_OR_META_RE.test(line)) {
      continue;
    }

    if (looksLikeAuthorLine(line)) {
      const parts = stripAuthorMarkers(line)
        .split(/\s*,\s*|\s+\band\b\s+/i)
        .map((p) => toTitleCaseIfAllCaps(p.trim()))
        .filter((p) => p.length >= 4 && !AFFILIATION_OR_META_RE.test(p));
      collected.push(...parts);
    }
  }

  const deduped = Array.from(new Set(collected)).filter(Boolean);
  return deduped.slice(0, 12).join(', ');
}

function parseYear(
  rawText: string,
  filename: string,
  pdfInfo?: PdfMetaInfo
): number {
  const isValidYear = (y: number) => Number.isFinite(y) && y >= 1980 && y <= 2035;

  // 1. Embedded PDF CreationDate (e.g. "D:20230808163206Z")
  const rawDate = typeof pdfInfo?.CreationDate === 'string' ? pdfInfo.CreationDate : '';
  const metaMatch = rawDate.match(/(?:D:)?(19[89]\d|20[0-3]\d)/);
  if (metaMatch) {
    const y = Number.parseInt(metaMatch[1], 10);
    if (isValidYear(y)) return y;
  }

  // 2. Explicit arXiv identifier in first 2,000 chars or filename (e.g., "1706.03762", "2602.09311")
  const arxivText = `${filename} ${rawText.slice(0, 2000)}`;
  const arxivMatch = arxivText.match(/(?:arxiv[:\s_-]*|_)(0[7-9]|[1-3]\d)(?:0[1-9]|1[0-2])\.\d{4,5}/i);
  if (arxivMatch) {
    const y = 2000 + Number.parseInt(arxivMatch[1], 10);
    if (isValidYear(y)) return y;
  }

  // 3. Filename year (e.g. "ase2023_maipradit.pdf", "tse2026_xiao.pdf")
  const fileYearMatch = filename.match(/(19[89]\d|20[0-3]\d)/);
  if (fileYearMatch) {
    const y = Number.parseInt(fileYearMatch[1], 10);
    if (isValidYear(y)) return y;
  }

  // 4. Copyright / publication year in first 2,500 chars
  const head = rawText.slice(0, 2500);
  const pubMatch = head.match(
    /(?:©|copyright|published|accepted|proceedings of[^\n]{0,60})\s*(19[89]\d|20[0-3]\d)/i
  );
  if (pubMatch) {
    const y = Number.parseInt(pubMatch[1], 10);
    if (isValidYear(y)) return y;
  }

  return new Date().getFullYear();
}

function extractSummarySnippet(rawText: string): string {
  const folded = rawText
    .slice(0, 5000)
    .replace(/([A-Za-z])-\r?\n\s*([A-Za-z])/g, '$1$2');

  const absMatch = folded.match(/(?:^|\r?\n)\s*abstract\b[\s:—–-]*([\s\S]{40,900})/i);
  let candidate = '';
  if (absMatch) {
    candidate =
      absMatch[1].split(
        /(?:\r?\n\s*(?:I\.\s+INTRODUCTION|1\.?\s+INTRODUCTION|CCS CONCEPTS|KEYWORDS|INDEX TERMS)\b)/i
      )[0] ?? '';
  } else {
    // Fallback for papers without an explicit "Abstract" label (e.g., ACM PACMSE): first prose block > 75 chars
    const lines = folded
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const proseStart = lines.findIndex(
      (l) =>
        l.length >= 75 &&
        /\.\s+[A-Z]|^[A-Z][a-z]+.*\.$/.test(l) &&
        !STRICT_METADATA_RE.test(l) &&
        !AFFILIATION_OR_META_RE.test(l)
    );
    if (proseStart !== -1) {
      candidate = lines.slice(proseStart, proseStart + 6).join(' ');
    }
  }

  const cleaned = cleanSpaces(candidate);
  if (cleaned.length < 30) {
    return 'Imported from PDF into Personal Library.';
  }
  if (cleaned.length <= 220) return cleaned;
  const cut = cleaned.slice(0, 220);
  const lastPeriod = cut.lastIndexOf('. ');
  if (lastPeriod >= 90) {
    return cut.slice(0, lastPeriod + 1);
  }
  return `${cut.replace(/\s+\S*$/, '')}…`;
}

/**
 * Extracts clean paper metadata (title, authors, year, summary snippet, and referencesText)
 * from a PDF's extracted text + embedded PDF info without requiring an LLM call.
 */
export function extractPaperMetadataFromPdfText(
  rawText: string,
  filename: string,
  pdfInfo?: PdfMetaInfo
): ExtractedPdfMetadata {
  const safeRaw = typeof rawText === 'string' ? rawText : '';
  const safeFile = typeof filename === 'string' ? filename : 'paper.pdf';
  const lines = safeRaw
    .slice(0, 4000)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const metaTitle =
    typeof pdfInfo?.Title === 'string' ? cleanSpaces(pdfInfo.Title).slice(0, 300) : '';
  const validMetaTitle =
    metaTitle.length >= 8 && !BAD_META_TITLE_RE.test(metaTitle) ? metaTitle : '';

  const headerTitle = extractTitleFromLines(lines);
  const fallbackTitle =
    cleanSpaces(safeFile.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ')) || 'Imported Paper';
  const title = validMetaTitle || (headerTitle.title.length >= 8 ? headerTitle.title : fallbackTitle);

  const metaAuthor =
    typeof pdfInfo?.Author === 'string'
      ? cleanSpaces(pdfInfo.Author.replace(/\s*;\s*/g, ', ')).slice(0, 400)
      : '';
  const parsedAuthors = extractAuthorsFromLines(lines, validMetaTitle ? 1 : headerTitle.nextIdx);
  const authors =
    (metaAuthor.length >= 3 && !BAD_META_TITLE_RE.test(metaAuthor) ? metaAuthor : '') ||
    parsedAuthors ||
    'Unknown Authors';

  const year = parseYear(safeRaw, safeFile, pdfInfo);
  const fiveCsSummary = extractSummarySnippet(safeRaw);
  const referencesText = extractReferencesSection(safeRaw);

  return {
    title,
    authors,
    year,
    fiveCsSummary,
    referencesText,
  };
}
