import type { PaperHighlight } from './types';

/**
 * Replaces the academic section symbol (§ / §§) with plain, readable
 * "Sec." / "Secs." notation across section labels, citations, and model outputs.
 */
export function formatSectionRefs(input: string): string {
  if (typeof input !== 'string') {
    return input == null ? '' : String(input);
  }
  if (!input || !input.includes('\u00A7')) {
    return input;
  }

  return input
    // Normalize explicit ranges like "§III–§IV", "Sec. §III–§IV", "§3.1-§3.4", "§II-A–§II-D"
    .replace(
      /(?:\bSecs?\.\s*)?\u00A7+\s*([A-Za-z0-9]+(?:[.\-][A-Za-z0-9]+)*)\s*([\u2013\u2014-])\s*(?:\bSecs?\.\s*)?\u00A7+\s*([A-Za-z0-9]+(?:[.\-][A-Za-z0-9]+)*)/gi,
      'Secs. $1$2$3'
    )
    // Normalize already-prefixed forms like "Sec. §III" or "Secs. §§3–4"
    .replace(/\bSecs\.\s*\u00A7+\s*/gi, 'Secs. ')
    .replace(/\bSec\.\s*\u00A7+\s*/gi, 'Sec. ')
    // Normalize plural "§§" before a section identifier
    .replace(/\u00A7{2,}\s*(?=[A-Za-z0-9])/g, 'Secs. ')
    .replace(/\u00A7{2,}/g, 'Secs.')
    // Normalize single "§" before a section identifier
    .replace(/\u00A7\s*(?=[A-Za-z0-9])/g, 'Sec. ')
    // Fallback for any standalone/dangling "§"
    .replace(/\u00A7/g, 'Sec.');
}

/**
 * Recursively applies formatSectionRefs to all string fields in a plain JSON value.
 */
export function sanitizeSectionRefsDeep<T>(value: T, maxDepth = 12): T {
  if (typeof value === 'string') {
    return formatSectionRefs(value) as T;
  }
  if (maxDepth <= 0 || value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeSectionRefsDeep(item, maxDepth - 1)) as T;
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = sanitizeSectionRefsDeep(v, maxDepth - 1);
  }
  return out as T;
}

const LIGATURE_MAP: Record<string, string> = {
  '\uFB00': 'ff',
  '\uFB01': 'fi',
  '\uFB02': 'fl',
  '\uFB03': 'ffi',
  '\uFB04': 'ffl',
  '\uFB05': 'ft',
  '\uFB06': 'st',
};

const SECTION_SPAN_RE =
  /(?:\bSecs?\.\s*)?\u00A7+\s*([A-Za-z0-9]+(?:[.\-][A-Za-z0-9]+)*)\s*([\u2013\u2014-])\s*(?:\bSecs?\.\s*)?\u00A7+\s*([A-Za-z0-9]+(?:[.\-][A-Za-z0-9]+)*)|(?:\bSecs\.\s*)?\u00A7{2,}|(?:\bSec\.\s*)?\u00A7/gi;

interface AlnumIndex {
  norm: string;
  origStarts: number[];
  origEnds: number[];
}

function appendAlnumRun(
  slice: string,
  origStart: number,
  origEnd: number,
  target: { norm: string; origStarts: number[]; origEnds: number[] }
) {
  for (const rawCh of slice) {
    const expanded = LIGATURE_MAP[rawCh] ?? rawCh.normalize('NFKD');
    for (const c of expanded) {
      if (/[\p{L}\p{N}]/u.test(c)) {
        const lower = c.toLowerCase();
        target.norm += lower;
        for (let u = 0; u < lower.length; u++) {
          target.origStarts.push(origStart);
          target.origEnds.push(origEnd);
        }
      }
    }
  }
}

function appendIndexedChars(
  text: string,
  from: number,
  to: number,
  target: { norm: string; origStarts: number[]; origEnds: number[] }
) {
  for (let i = from; i < to; ) {
    const cp = text.codePointAt(i)!;
    const chLen = cp > 0xffff ? 2 : 1;
    const rawCh = text.slice(i, i + chLen);

    const expanded = LIGATURE_MAP[rawCh] ?? rawCh.normalize('NFKD');
    for (const c of expanded) {
      if (/[\p{L}\p{N}]/u.test(c)) {
        const lower = c.toLowerCase();
        target.norm += lower;
        for (let u = 0; u < lower.length; u++) {
          target.origStarts.push(i);
          target.origEnds.push(i + chLen);
        }
      }
    }

    i += chLen;
  }
}

/**
 * Builds an alphanumeric-only lowercase index of `text` where every UTF-16 code unit
 * maps back to its exact [origStart, origEnd) slice in the original string.
 * Handles PDF line wraps, hyphenated breaks ("automat-\nically"), smart quotes,
 * ligatures ("ﬁ"), diacritics ("naïve"), astral Unicode letters, and "§" -> "Sec."/"Secs." spans.
 */
function buildAlnumIndex(text: string): AlnumIndex {
  const target: AlnumIndex = { norm: '', origStarts: [], origEnds: [] };

  if (!text.includes('\u00A7')) {
    appendIndexedChars(text, 0, text.length, target);
    return target;
  }

  let cursor = 0;
  SECTION_SPAN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = SECTION_SPAN_RE.exec(text)) !== null) {
    const mStart = match.index;
    const mEnd = mStart + match[0].length;
    if (mStart > cursor) {
      appendIndexedChars(text, cursor, mStart, target);
    }

    let replacement: string;
    if (match[1] !== undefined && match[2] !== undefined && match[3] !== undefined) {
      replacement = `Secs. ${match[1]}${match[2]}${match[3]}`;
    } else if (/\u00A7{2,}/.test(match[0]) || /^secs\./i.test(match[0])) {
      replacement = 'Secs.';
    } else {
      replacement = 'Sec.';
    }

    appendAlnumRun(replacement, mStart, mEnd, target);
    cursor = mEnd;
  }

  if (cursor < text.length) {
    appendIndexedChars(text, cursor, text.length, target);
  }

  return target;
}

function normalizeAlnumQuery(quote: string): string {
  const normalized = formatSectionRefs(quote);
  let out = '';
  for (const rawCh of normalized) {
    const expanded = LIGATURE_MAP[rawCh] ?? rawCh.normalize('NFKD');
    for (const c of expanded) {
      if (/[\p{L}\p{N}]/u.test(c)) {
        out += c.toLowerCase();
      }
    }
  }
  return out;
}

export interface HighlightMatchRange {
  start: number;
  end: number;
}

interface HighlightSearchContext {
  textLower?: string;
  getAlnumIndex?: () => AlnumIndex;
}

/**
 * Finds the character range [start, end) in `text` matching `quote`, tolerant of
 * PDF line breaks, hyphenation across lines, curly vs. straight quotes, ligatures,
 * extra whitespace, "§" vs. "Sec." normalization, and middle ellipses ("...").
 */
export function findHighlightRange(
  text: string,
  quote: string,
  contextOrIndex?: AlnumIndex | HighlightSearchContext
): HighlightMatchRange | null {
  const cleaned = quote.replace(/^[“"'\s]+|[”"'\s]+$/g, '').replace(/(?:\.\.\.|…)+$/, '').trim();
  if (cleaned.length < 10) return null;

  const ctx: HighlightSearchContext =
    contextOrIndex && 'norm' in contextOrIndex
      ? { getAlnumIndex: () => contextOrIndex }
      : contextOrIndex ?? {};

  // Fast path: exact case-insensitive match, guarded against UTF-16 length expansion (e.g., Turkish 'İ')
  const textLower = ctx.textLower ?? text.toLowerCase();
  const cleanedLower = cleaned.toLowerCase();
  const exactIdx = textLower.indexOf(cleanedLower);
  if (
    exactIdx !== -1 &&
    exactIdx + cleaned.length <= text.length &&
    text.slice(exactIdx, exactIdx + cleaned.length).toLowerCase() === cleanedLower
  ) {
    return { start: exactIdx, end: exactIdx + cleaned.length };
  }

  const index = ctx.getAlnumIndex ? ctx.getAlnumIndex() : buildAlnumIndex(text);
  const normQuote = normalizeAlnumQuery(cleaned);
  if (normQuote.length < 10) return null;

  const mapNormSpan = (normStart: number, normLen: number): HighlightMatchRange | null => {
    if (normStart < 0 || normLen <= 0 || normStart + normLen > index.origEnds.length) {
      return null;
    }
    const start = index.origStarts[normStart];
    let end = index.origEnds[normStart + normLen - 1];
    // Include trailing sentence punctuation if it immediately follows the match (avoid unbalanced ')' / ']')
    if (end < text.length && /[.!?;:,]/.test(text[end])) {
      end += 1;
    }
    return { start, end };
  };

  // Tier 1: full alphanumeric-normalized match (handles \n, automat-\nically, smart quotes, ligatures, §/Sec.)
  const fullIdx = index.norm.indexOf(normQuote);
  if (fullIdx !== -1) {
    return mapNormSpan(fullIdx, normQuote.length);
  }

  // Tier 2: quote containing internal ellipsis ("..." or "…") — bridge first & last chunks if close
  const ellipsisParts = cleaned
    .split(/\s*(?:\.\.\.|…)\s*/)
    .map((part) => normalizeAlnumQuery(part))
    .filter((part) => part.length >= 16);

  if (ellipsisParts.length >= 2) {
    const first = ellipsisParts[0];
    const last = ellipsisParts[ellipsisParts.length - 1];
    const maxSpan = Math.max(normQuote.length * 3, 900);
    let searchFrom = 0;
    for (let attempt = 0; attempt < 5; attempt++) {
      const firstIdx = index.norm.indexOf(first, searchFrom);
      if (firstIdx === -1) break;
      const lastIdx = index.norm.indexOf(last, firstIdx + first.length);
      if (lastIdx !== -1 && lastIdx + last.length - firstIdx <= maxSpan) {
        return mapNormSpan(firstIdx, lastIdx + last.length - firstIdx);
      }
      searchFrom = firstIdx + 1;
    }
    // Otherwise highlight the longest matching chunk from the ellipsis quote
    const sorted = [...ellipsisParts].sort((a, b) => b.length - a.length);
    for (const part of sorted) {
      const pIdx = index.norm.indexOf(part);
      if (pIdx !== -1) {
        return mapNormSpan(pIdx, part.length);
      }
    }
  }

  // Tier 3: anchor prefix + suffix match for long quotes with minor mid-quote OCR/footnote noise
  if (normQuote.length >= 48) {
    const anchorLen = Math.min(32, Math.floor(normQuote.length / 3));
    const head = normQuote.slice(0, anchorLen);
    const tail = normQuote.slice(-anchorLen);
    const maxSpan = Math.ceil(normQuote.length * 1.45);
    let searchFrom = 0;
    for (let attempt = 0; attempt < 5; attempt++) {
      const headIdx = index.norm.indexOf(head, searchFrom);
      if (headIdx === -1) break;
      const tailIdx = index.norm.indexOf(tail, headIdx + head.length);
      if (tailIdx !== -1 && tailIdx + tail.length - headIdx <= maxSpan) {
        return mapNormSpan(headIdx, tailIdx + tail.length - headIdx);
      }
      searchFrom = headIdx + 1;
    }
  }

  return null;
}

export interface HighlightSegment {
  text: string;
  highlight?: PaperHighlight;
}

/**
 * Splits `text` into non-overlapping normal and highlighted segments using PDF-resilient matching.
 */
export function segmentHighlightedText(
  text: string,
  highlights: PaperHighlight[]
): { segments: HighlightSegment[]; matchedIds: string[] } {
  if (!text || highlights.length === 0) {
    return { segments: text ? [{ text }] : [], matchedIds: [] };
  }

  // Compute lowercase text once per block and build AlnumIndex lazily only if needed
  const textLower = text.toLowerCase();
  let cachedIndex: AlnumIndex | null = null;
  const searchContext: HighlightSearchContext = {
    textLower,
    getAlnumIndex: () => {
      if (!cachedIndex) {
        cachedIndex = buildAlnumIndex(text);
      }
      return cachedIndex;
    },
  };

  const candidates: Array<{ start: number; end: number; highlight: PaperHighlight }> = [];

  for (const hl of highlights) {
    const match = findHighlightRange(text, hl.quote, searchContext);
    if (match) {
      candidates.push({ start: match.start, end: match.end, highlight: hl });
    }
  }

  if (candidates.length === 0) {
    return { segments: [{ text }], matchedIds: [] };
  }

  // Sort by start offset, preferring longer spans when starts tie
  candidates.sort((a, b) => (a.start !== b.start ? a.start - b.start : b.end - a.end));

  const segments: HighlightSegment[] = [];
  const matchedIds: string[] = [];
  let cursor = 0;

  for (const cand of candidates) {
    if (cand.start < cursor) {
      // Skip overlapping highlight to keep clean non-nested <mark> spans
      continue;
    }
    if (cand.start > cursor) {
      segments.push({ text: text.slice(cursor, cand.start) });
    }
    segments.push({
      text: text.slice(cand.start, cand.end),
      highlight: cand.highlight,
    });
    matchedIds.push(cand.highlight.id);
    cursor = cand.end;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor) });
  }

  return { segments, matchedIds };
}
