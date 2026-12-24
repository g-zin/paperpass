import type { ContextPaper, LibraryEntry, PaperDocument } from './types';

const LIB_MATCH_PREFIX = 'lib-match-';

const REF_HEADING_RE =
  /(?:^|\r?\n)[ \t]*(?:[IVX\d]+\.?[ \t]+)?(?:REFERENCES|BIBLIOGRAPHY)[ \t]*(?=\r?\n|$|[ \t]+\[1\])/gi;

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

export function normalizeForCitationMatch(text: string): string {
  if (typeof text !== 'string') return '';
  return normalizeFoldedText(foldPdfText(text));
}

/**
 * Extracts a compact References/Bibliography slice from a paper's raw text so it can be
 * persisted in localStorage for bidirectional ("cites this paper") library matching.
 */
export function extractReferencesSection(rawText: string, maxChars = 18000): string {
  if (typeof rawText !== 'string' || !rawText.trim() || maxChars <= 0) return '';
  if (rawText.length <= maxChars) return rawText.trim();

  REF_HEADING_RE.lastIndex = 0;
  let lastRefIndex = -1;
  let match: RegExpExecArray | null;
  while ((match = REF_HEADING_RE.exec(rawText)) !== null) {
    if (match.index >= Math.floor(rawText.length * 0.45)) {
      lastRefIndex = match.index;
    }
  }

  if (lastRefIndex !== -1) {
    return rawText.slice(lastRefIndex, lastRefIndex + maxChars).trim();
  }
  return rawText.slice(-Math.min(12000, maxChars)).trim();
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

interface IndexedText {
  folded: string;
  norm: string;
  paddedNorm: string;
  alnum: string;
}

function indexCitationSource(rawText: string): IndexedText {
  const folded = foldPdfText(rawText);
  const norm = normalizeFoldedText(folded);
  return {
    folded,
    norm,
    paddedNorm: ` ${norm} `,
    alnum: norm.replace(/\s+/g, ''),
  };
}

function checkCitationMatch(
  source: IndexedText,
  target: { title: string; authors?: string; year?: number }
): { matched: boolean; citeNum: string | null } {
  const rawTitle = typeof target.title === 'string' ? target.title.trim() : '';
  const targetNormTitle = normalizeForCitationMatch(rawTitle);
  if (!targetNormTitle || targetNormTitle.length < 8) {
    return { matched: false, citeNum: null };
  }

  const targetAlnumTitle = targetNormTitle.replace(/\s+/g, '');
  const authorsStr = typeof target.authors === 'string' ? target.authors : '';
  const surname = extractFirstAuthorSurname(authorsStr);
  const yearNum = typeof target.year === 'number' ? target.year : Number(target.year);
  const yearStr = Number.isFinite(yearNum) && yearNum > 1900 ? String(yearNum) : '';

  let matched = false;
  let anchorForRefLookup = rawTitle;

  // 1. Full normalized title match (word-space or alnum-only to survive PDF hyphenation)
  if (
    (targetNormTitle.length >= 16 && source.norm.includes(targetNormTitle)) ||
    (targetAlnumTitle.length >= 16 && source.alnum.includes(targetAlnumTitle))
  ) {
    matched = true;
  }

  // 2. Main title before colon if distinctive (>= 4 words & >= 22 chars), scanning backwards from References
  if (!matched && rawTitle.includes(':')) {
    const mainTitle = rawTitle.split(':')[0].trim();
    const normMain = normalizeForCitationMatch(mainTitle);
    const mainWordCount = normMain.split(' ').filter(Boolean).length;
    if (normMain.length >= 22 && mainWordCount >= 4) {
      let searchEnd = source.paddedNorm.length;
      for (let attempt = 0; attempt < 12; attempt++) {
        const idx = source.paddedNorm.lastIndexOf(` ${normMain} `, searchEnd);
        if (idx === -1) break;
        const windowText = source.paddedNorm.slice(
          Math.max(0, idx - 260),
          Math.min(source.paddedNorm.length, idx + normMain.length + 262)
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
      let searchEnd = source.paddedNorm.length;
      for (let attempt = 0; attempt < 20; attempt++) {
        const pos = source.paddedNorm.lastIndexOf(paddedSurname, searchEnd);
        if (pos === -1) break;
        const win = source.paddedNorm.slice(
          Math.max(0, pos - 120),
          Math.min(source.paddedNorm.length, pos + 360)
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

  if (!matched) {
    return { matched: false, citeNum: null };
  }
  return {
    matched: true,
    citeNum: findCitationNumberNear(source.folded, anchorForRefLookup),
  };
}

/**
 * Deterministically checks which papers in the user's personal library are bidirectionally
 * linked to the current paper:
 * - Forward: current paper's full text (incl. References) cites the library paper
 * - Reverse: a saved library paper's stored referencesText cites the current paper
 */
export function matchLibraryToPaper(
  paper: Pick<PaperDocument, 'id' | 'title' | 'rawText'> &
    Partial<Pick<PaperDocument, 'authors' | 'year'>>,
  library: LibraryEntry[]
): ContextPaper[] {
  if (
    !paper ||
    typeof paper.rawText !== 'string' ||
    !paper.rawText ||
    !Array.isArray(library) ||
    library.length === 0
  ) {
    return [];
  }

  const currentNormTitle = normalizeForCitationMatch(typeof paper.title === 'string' ? paper.title : '');
  const currentSource = indexCitationSource(paper.rawText);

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

    const authorsStr = typeof entry.authors === 'string' ? entry.authors : '';
    const yearNum = typeof entry.year === 'number' ? entry.year : Number(entry.year);

    // Direction 1: Current paper cites this library entry
    const forward = checkCitationMatch(currentSource, {
      title: rawTitle,
      authors: authorsStr,
      year: yearNum,
    });

    let relation: string | null = null;
    if (forward.matched) {
      relation = forward.citeNum
        ? `Cited in this paper (${forward.citeNum}) — verified from full paper text & your personal library.`
        : `Cited in this paper's references — verified from full paper text & your personal library.`;
    } else if (typeof entry.referencesText === 'string' && entry.referencesText.trim()) {
      // Direction 2: Saved library entry cites the currently open paper
      const entryRefsSource = indexCitationSource(entry.referencesText);
      const reverse = checkCitationMatch(entryRefsSource, {
        title: typeof paper.title === 'string' ? paper.title : '',
        authors: paper.authors,
        year: paper.year,
      });
      if (reverse.matched) {
        relation = reverse.citeNum
          ? `Cites this paper (${reverse.citeNum}) — verified from your saved library paper's references.`
          : `Cites this paper — verified from your saved library paper's references.`;
      }
    }

    if (relation) {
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
    return baseAi.length === safeAi.length &&
      Array.isArray(aiInnerRing) &&
      safeAi.length === aiInnerRing.length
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
