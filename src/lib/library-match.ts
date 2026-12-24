import type { ContextPaper, LibraryEntry, PaperDocument } from './types';

const LIB_MATCH_PREFIX = 'lib-match-';

const STOPWORDS = new Set([
  'about',
  'across',
  'after',
  'against',
  'among',
  'analysis',
  'approach',
  'based',
  'between',
  'build',
  'builds',
  'empirical',
  'evaluation',
  'framework',
  'from',
  'into',
  'large',
  'learning',
  'method',
  'model',
  'models',
  'paper',
  'review',
  'scale',
  'software',
  'study',
  'system',
  'systems',
  'their',
  'these',
  'through',
  'towards',
  'under',
  'using',
  'where',
  'which',
  'while',
  'with',
]);

const PLACEHOLDER_AUTHOR_PATTERNS = [
  /^unknown/i,
  /^extracted from uploaded/i,
  /^anonymous/i,
];

function foldPdfText(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\uFB00/g, 'ff')
    .replace(/\uFB01/g, 'fi')
    .replace(/\uFB02/g, 'fl')
    .replace(/\uFB03/g, 'ffi')
    .replace(/\uFB04/g, 'ffl')
    // De-hyphenate PDF line breaks such as "open-\nstack" -> "openstack"
    .replace(/([A-Za-z])-\r?\n\s*([A-Za-z])/g, '$1$2');
}

function normalizeFoldedText(folded: string): string {
  return folded
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeForCitationMatch(text: string): string {
  if (typeof text !== 'string') return '';
  return normalizeFoldedText(foldPdfText(text));
}

function extractFirstAuthorSurname(authors: string): string | null {
  if (typeof authors !== 'string') return null;
  const trimmed = authors.trim();
  if (!trimmed || PLACEHOLDER_AUTHOR_PATTERNS.some((re) => re.test(trimmed))) {
    return null;
  }
  // Strip trailing "et al." before extracting the first author's surname
  const firstAuthor = (trimmed.split(/,|;|\band\b/i)[0] ?? '')
    .replace(/\s+et\s+al\.?$/i, '')
    .trim();
  const tokens = firstAuthor
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) return null;
  const surname = tokens[tokens.length - 1].toLowerCase();
  return surname.length >= 4 ? surname : null;
}

function extractDistinctiveKeywords(title: string): string[] {
  const words = normalizeForCitationMatch(title)
    .split(' ')
    .filter((w) => w.length >= 5 && !STOPWORDS.has(w) && !/^\d+$/.test(w));
  return Array.from(new Set(words));
}

function findCitationNumberNear(foldedRaw: string, searchSnippet: string): string | null {
  const normWords = normalizeForCitationMatch(searchSnippet).split(' ').filter(Boolean);
  if (normWords.length < 3) return null;

  // Build a flexible punctuation/space regex for the first 5 words of the matched title
  const anchorWords = normWords.slice(0, Math.min(5, normWords.length));
  const pattern = anchorWords
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('[^a-z0-9]{1,12}');
  const matches = Array.from(foldedRaw.matchAll(new RegExp(pattern, 'gi')));
  if (matches.length === 0) return null;

  // Prefer matches from the back of the paper (References/Bibliography section) first
  for (let i = matches.length - 1; i >= 0; i--) {
    const idx = matches[i].index;
    if (idx === undefined) continue;
    const lookbackStart = Math.max(0, idx - 260);
    const prefix = foldedRaw.slice(lookbackStart, idx);
    const refs = Array.from(prefix.matchAll(/\[(\d{1,3})\]/g));
    if (refs.length > 0) {
      return `[${refs[refs.length - 1][1]}]`;
    }
  }
  return null;
}

/**
 * Deterministically checks which papers in the user's personal library are cited
 * in the current paper's full raw text (including References/Bibliography).
 */
export function matchLibraryToPaper(
  paper: Pick<PaperDocument, 'id' | 'title' | 'rawText'>,
  library: LibraryEntry[]
): ContextPaper[] {
  if (!paper || typeof paper.rawText !== 'string' || !paper.rawText || !Array.isArray(library) || library.length === 0) {
    return [];
  }

  const currentNormTitle = normalizeForCitationMatch(typeof paper.title === 'string' ? paper.title : '');
  const foldedRaw = foldPdfText(paper.rawText);
  const normRaw = normalizeFoldedText(foldedRaw);
  const paddedNormRaw = ` ${normRaw} `;
  const alnumRaw = normRaw.replace(/\s+/g, '');

  const matches: ContextPaper[] = [];

  for (const entry of library) {
    if (!entry || typeof entry !== 'object' || typeof entry.title !== 'string') continue;
    const rawTitle = entry.title.trim();
    if (!rawTitle) continue;
    const entryNormTitle = normalizeForCitationMatch(rawTitle);
    if (!entryNormTitle || entryNormTitle.length < 8) continue;

    // Skip self-matches when the current paper is already saved in the library
    if (
      (typeof entry.id === 'string' && entry.id === paper.id) ||
      (currentNormTitle &&
        (entryNormTitle === currentNormTitle ||
          (entryNormTitle.length >= 20 && currentNormTitle.includes(entryNormTitle)) ||
          (currentNormTitle.length >= 20 && entryNormTitle.includes(currentNormTitle))))
    ) {
      continue;
    }

    const entryAlnumTitle = entryNormTitle.replace(/\s+/g, '');
    const authorsStr = typeof entry.authors === 'string' ? entry.authors : '';
    const surname = extractFirstAuthorSurname(authorsStr);
    const yearNum = typeof entry.year === 'number' ? entry.year : Number(entry.year);
    const yearStr = Number.isFinite(yearNum) && yearNum > 1900 ? String(yearNum) : '';

    let matched = false;
    let anchorForRefLookup = rawTitle;

    // 1. Full normalized title match (word-space or alnum-only to survive PDF hyphenation)
    if (
      (entryNormTitle.length >= 16 && normRaw.includes(entryNormTitle)) ||
      (entryAlnumTitle.length >= 16 && alnumRaw.includes(entryAlnumTitle))
    ) {
      matched = true;
    }

    // 2. Main title before colon if distinctive (>= 4 words & >= 22 chars), scanning backwards from References
    if (!matched && rawTitle.includes(':')) {
      const mainTitle = rawTitle.split(':')[0].trim();
      const normMain = normalizeForCitationMatch(mainTitle);
      const mainWordCount = normMain.split(' ').filter(Boolean).length;
      if (normMain.length >= 22 && mainWordCount >= 4) {
        let searchEnd = paddedNormRaw.length;
        for (let attempt = 0; attempt < 12; attempt++) {
          const idx = paddedNormRaw.lastIndexOf(` ${normMain} `, searchEnd);
          if (idx === -1) break;
          const windowText = paddedNormRaw.slice(
            Math.max(0, idx - 260),
            Math.min(paddedNormRaw.length, idx + normMain.length + 262)
          );
          const hasAuthor = surname ? windowText.includes(` ${surname} `) : false;
          const hasYear = yearStr ? windowText.includes(` ${yearStr} `) : false;
          if (hasAuthor || hasYear) {
            matched = true;
            anchorForRefLookup = mainTitle;
            break;
          }
          if (idx === 0) break;
          searchEnd = idx - 1;
        }
      }
    }

    // 3. Whole-word first-author surname + year + >= 2 distinctive keywords, scanning backwards from References
    if (!matched && surname && yearStr) {
      const keywords = extractDistinctiveKeywords(rawTitle);
      if (keywords.length >= 2) {
        const paddedSurname = ` ${surname} `;
        const paddedYear = ` ${yearStr} `;
        let searchEnd = paddedNormRaw.length;
        for (let attempt = 0; attempt < 20; attempt++) {
          const pos = paddedNormRaw.lastIndexOf(paddedSurname, searchEnd);
          if (pos === -1) break;
          const win = paddedNormRaw.slice(
            Math.max(0, pos - 120),
            Math.min(paddedNormRaw.length, pos + 360)
          );
          if (win.includes(paddedYear)) {
            const hits = keywords.filter((kw) => win.includes(` ${kw} `));
            if (hits.length >= 2) {
              matched = true;
              anchorForRefLookup = rawTitle;
              break;
            }
          }
          if (pos === 0) break;
          searchEnd = pos - 1;
        }
      }
    }

    if (matched) {
      const citeNum = findCitationNumberNear(foldedRaw, anchorForRefLookup);
      const relation = citeNum
        ? `Cited in this paper (${citeNum}) — verified from full paper text & your personal library.`
        : `Cited in this paper's references — verified from full paper text & your personal library.`;

      const safeEntryId = typeof entry.id === 'string' && entry.id ? entry.id : entryNormTitle;
      matches.push({
        id: `${LIB_MATCH_PREFIX}${safeEntryId}`,
        title: rawTitle.replace(/\s+/g, ' '),
        authors: authorsStr,
        year: Number.isFinite(yearNum) ? yearNum : new Date().getFullYear(),
        relation,
        ring: 'inner',
      });
    }
  }

  return matches;
}

/**
 * Merges AI-generated innerRing items with live deterministic matches from the user's
 * personal library. Idempotent: preserves original AI item IDs and rich verified relations,
 * upgrades unverified/truncated AI notes, deduplicates by normalized title, and drops
 * stale lib-match entries when removed from the library.
 */
export function mergeInnerRing(
  aiInnerRing: ContextPaper[],
  matchedLibrary: ContextPaper[]
): ContextPaper[] {
  const safeAi = Array.isArray(aiInnerRing)
    ? aiInnerRing.filter(
        (item): item is ContextPaper =>
          !!item &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.title === 'string'
      )
    : [];
  const safeMatched = Array.isArray(matchedLibrary)
    ? matchedLibrary.filter(
        (item): item is ContextPaper =>
          !!item &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.title === 'string'
      )
    : [];

  const baseAi = safeAi.filter((item) => !item.id.startsWith(LIB_MATCH_PREFIX));

  if (safeMatched.length === 0) {
    return baseAi.length === safeAi.length && Array.isArray(aiInnerRing) && safeAi.length === aiInnerRing.length
      ? aiInnerRing
      : baseAi;
  }

  const verifiedByNormTitle = new Map<string, ContextPaper>();
  for (const m of safeMatched) {
    verifiedByNormTitle.set(normalizeForCitationMatch(m.title), m);
  }

  const seenTitles = new Set<string>();
  const result: ContextPaper[] = [];

  // Put verified library citations first, keeping rich AI relations (with their original ID) unless AI couldn't verify
  for (const m of safeMatched) {
    const key = normalizeForCitationMatch(m.title);
    if (!key || seenTitles.has(key)) continue;
    seenTitles.add(key);

    const matchingAi = baseAi.find((a) => normalizeForCitationMatch(a.title) === key);
    const aiRelation = typeof matchingAi?.relation === 'string' ? matchingAi.relation : '';
    const aiCouldNotVerify =
      !aiRelation.trim() || /cannot be verified|truncated|not verified/i.test(aiRelation);

    result.push(matchingAi && !aiCouldNotVerify ? matchingAi : m);
  }

  for (const a of baseAi) {
    const key = normalizeForCitationMatch(a.title);
    if (!key || seenTitles.has(key) || verifiedByNormTitle.has(key)) continue;
    seenTitles.add(key);
    result.push(a);
  }

  return result;
}
