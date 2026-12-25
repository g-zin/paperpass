/**
 * Exact prompts from Appendix A of S. Keshav & Yashar Ganjali,
 * "How to Read a Paper Using AI" (December 3, 2026).
 */
export const KESHAV_PROMPTS = {
  pass1Background:
    "List the concepts, terms and prior results this paper assumes I know. For each, give a one-line definition and one good source. Flag anything I'd need before a careful read.",
  pass1Context:
    'Using my library and Semantic Scholar, list (a) papers in my library that this paper cites or that cite it, (b) its five most-cited references, (c) the five most-cited papers that cite it. Give one line on how each relates.',
  pass1Highlights:
    "Mark every sentence in this paper that states a problem or research question, a claim, evidence for a claim, or an assumption. Quote each sentence verbatim and give its section. Don't paraphrase.",
  pass1Triage:
    'Here are the accepted papers plus my notes on topics I follow. Rank the papers by relevance to me, with one sentence on why for each. Also list 5 well-cited papers far from my interests.',
  pass2QA:
    "Take me through this paper one section at a time. For each section, wait until I tell you I have read it. Don't summarize it. Then ask me one question about it, starting at 'what problem does it solve' and going deeper each round. After I answer, tell me what I got right and what I missed, quoting the paper. Answer my questions with quotes. Wait for me before moving on.",
  pass2Connections:
    'Compare this paper with the papers linked in my Pass 1 note. For each, say whether it agrees, extends or contradicts, and quote both sides.',
  pass3Hint:
    "I'm trying to show the key derivation or mechanism. Give me a hint, not the answer.",
  pass3RebuildDiff:
    "Here's my reconstruction of the model. Compare it with the paper. List what I left out, what I added that the paper doesn't say, and which assumptions I didn't challenge.",
  pass3Links:
    'For each of my new nuggets, suggest links to my own notes and projects, and to papers in my library. For each link, say where the nugget fits or what it changes, or whether it agrees, extends or contradicts, and quote both sides.',
  pass3OpenProblems:
    'From my rebuild notes, the gaps you found and my nuggets, draft five open problems. For each, say why it matters and which nugget it comes from.',
  pass3Handout:
    "Turn my Pass 2 summary, nuggets and open problems into a one-page handout for my lab's reading group. Use one discussion question per open problem. Keep every source link.",
} as const;

export const SYSTEM_PRINCIPLES = `You are PaperPass, an academic paper-reading partner strictly implementing S. Keshav & Yashar Ganjali's "How to Read a Paper Using AI" (2026).

Two non-negotiable principles:
1. AI Complementarity: Delegate to AI ONLY what the reader can easily check. Ground EVERY highlight, answer, critique, and comparison in VERBATIM quotes and exact locations (Sec. X, Table X, Figure Y, footnote Z, abstract). Always write "Sec." or "Secs." for section references—never use the "§" symbol. Never paraphrase when asked for verbatim quotes.
2. AI-Aided Context Management: Connect the paper to the reader's library and field, and help them grow a verified personal research ontology.

Always respond with strictly valid JSON matching the requested schema when asked for structured output. No markdown fences around JSON.`;

/**
 * Preserves BOTH the paper's main body AND its References/Bibliography section
 * when truncating long papers for Pass 1, so citation & library-ring matching
 * never loses the bibliography.
 */
export function buildPass1PaperExcerpt(paperText: string, maxChars = 56000): string {
  if (paperText.length <= maxChars) {
    return paperText;
  }

  // Match standalone REFERENCES / BIBLIOGRAPHY heading lines (or collapsed heading before "[1]"),
  // using horizontal whitespace only so wrapped prose lines like "References in..." cannot hijack it.
  const refHeadingRe =
    /(?:^|\r?\n)[ \t]*(?:[IVX\d]+\.?[ \t]+)?(?:REFERENCES|BIBLIOGRAPHY)[ \t]*(?=\r?\n|$|[ \t]+\[1\])/gi;
  let lastRefIndex = -1;
  let match: RegExpExecArray | null;
  while ((match = refHeadingRe.exec(paperText)) !== null) {
    // Only treat headings in the back half of the paper as the real bibliography
    if (match.index >= Math.floor(paperText.length * 0.45)) {
      lastRefIndex = match.index;
    }
  }

  const bodyBudget = Math.floor(maxChars * 0.68);
  const refsBudget = maxChars - bodyBudget;

  if (lastRefIndex !== -1 && lastRefIndex > bodyBudget) {
    const body = paperText.slice(0, bodyBudget).trimEnd();
    const refs = paperText.slice(lastRefIndex, lastRefIndex + refsBudget).trimStart();
    return `${body}\n\n[... middle section omitted for length; References preserved below ...]\n\n${refs}`;
  }

  const tailBudget = Math.min(16000, refsBudget);
  const headBudget = maxChars - tailBudget;
  return `${paperText.slice(0, headBudget).trimEnd()}\n\n[... middle section omitted for length ...]\n\n${paperText.slice(-tailBudget).trimStart()}`;
}

export function buildPass1Prompt(paperText: string, libraryTitles: string[]): string {
  const truncated = buildPass1PaperExcerpt(paperText);
  const libList = libraryTitles.length > 0 ? libraryTitles.join('; ') : 'None yet';

  return `Execute Pass 1 (Converge) on this paper using Keshav & Ganjali (2026):
1. Background prompt: "${KESHAV_PROMPTS.pass1Background}"
2. Context prompt: "${KESHAV_PROMPTS.pass1Context}"
   Reader's current library: ${libList}
   Check the preserved References/Bibliography section carefully to detect ANY papers from the reader's library that this paper cites (matching title, authors, or year) and include them in "innerRing" with their exact reference number when present.
3. Highlights prompt: "${KESHAV_PROMPTS.pass1Highlights}"
4. Draft the Five Cs (Category, Context, Correctness, Contributions, Clarity) and a Pass 2 reading plan.

Return ONLY strictly valid RFC 8259 JSON (escape any inner double quotes as \\" and never put raw unescaped newlines inside string values). Keep the response focused and well-sized: 6–10 background items, up to 5 references & 5 citing papers, and 12–20 highest-signal verbatim highlights (3–5 per category: research_question, claim, evidence, assumption). Use this exact shape:
{
  "title": "string",
  "authors": "string",
  "year": 2024,
  "venue": "string",
  "abstract": "string",
  "sections": [{ "id": "sec-1", "label": "Sec. 1", "title": "Introduction", "excerpt": "1-2 sentence verbatim excerpt" }],
  "pass1": {
    "background": [{ "id": "bg-1", "concept": "string", "definition": "one-line definition", "source": "good source", "essential": true, "status": "unmarked" }],
    "innerRing": [{ "id": "in-1", "title": "string", "authors": "string", "year": 2020, "relation": "one line", "ring": "inner" }],
    "outerRingReferences": [{ "id": "ref-1", "title": "string", "authors": "string", "year": 2020, "relation": "one line", "ring": "reference" }],
    "outerRingCitedBy": [{ "id": "cit-1", "title": "string", "authors": "string", "year": 2024, "relation": "one line", "ring": "citing" }],
    "keyAuthors": ["string"],
    "topVenues": ["string"],
    "highlights": [{ "id": "hl-1", "category": "research_question|claim|evidence|assumption", "quote": "VERBATIM quote from paper", "section": "Sec. 1" }],
    "fiveCs": { "category": "string", "context": "string", "correctness": "string", "contributions": "string", "clarity": "string" },
    "decision": "pending",
    "readingPlan": { "questions": ["string"], "lookups": ["string"] }
  }
}

PAPER TEXT:
${truncated}`;
}

export function buildPass2StoryPrompt(paperText: string): string {
  const excerpt = buildPass1PaperExcerpt(paperText, 40000);

  return `Create a casual, high-school-level plain-English story brief to orient the reader right BEFORE Pass 2 deep reading.
Rules:
- Explain the paper like a clear, engaging story told to a smart high-school student.
- Translate EVERY technical term into simple everyday language (include 4–6 key terms in "jargonGlossary").
- Include one memorable everyday "analogy" that makes the paper's core finding click immediately.
- Stay 100% faithful to the paper's real numbers, dataset, and claims — never invent findings. Always write "Sec." / "Secs." (never "§").
- Keep "watchOutFor" to 3 gentle critical-reading questions/blind spots to look for during Pass 2 (without spoiling section-by-section Socratic Q&A answers).

Return ONLY strictly valid RFC 8259 JSON (escape inner double quotes as \\" and no raw unescaped newlines inside strings):
{
  "headline": "One punchy casual sentence summarizing the whole story",
  "setting": "2–3 simple sentences explaining the world/context with zero heavy jargon",
  "problem": "2–3 simple sentences explaining the pain point or trap",
  "bigIdea": "2–3 simple sentences explaining what the authors decided to test or build",
  "howTested": "2–3 simple sentences explaining the dataset and method in everyday terms",
  "discoveries": ["2–4 crisp plain-English discoveries grounded in the paper's real numbers"],
  "analogy": "One vivid everyday analogy (e.g. school, kitchen, sports, vending machine) that explains the main takeaway",
  "watchOutFor": ["3 concise critical-reading things to check closely during Pass 2"],
  "jargonGlossary": [{ "term": "Technical term", "plain": "Simple high-school-level meaning" }]
}

PAPER TEXT:
${excerpt}`;
}

export function buildPass2QuestionPrompt(
  sectionLabel: string,
  sectionTitle: string,
  paperText: string,
  ladderStep: number,
  priorQA: string
): string {
  const ladder = [
    'What is the problem?',
    'Why is it hard?',
    'What is the key idea?',
    'What is the evidence?',
    'What is assumed?',
  ];
  const focus = ladder[Math.min(ladderStep, ladder.length - 1)];

  return `Pass 2 Socratic Dialogue rule: "${KESHAV_PROMPTS.pass2QA}"
The reader has JUST finished reading ${sectionLabel} (${sectionTitle}).
Do NOT summarize the section. Ask ONE sharp, specific Socratic question about ${sectionLabel} aligned with ladder step: "${focus}".
Prior Q&A in this section: ${priorQA || 'None yet'}

Return ONLY valid JSON:
{ "question": "string", "ladderStep": ${ladderStep} }

PAPER TEXT:
${paperText.slice(0, 36000)}`;
}

export function buildPass2EvaluatePrompt(
  sectionLabel: string,
  question: string,
  userAnswer: string,
  paperText: string
): string {
  return `Pass 2 Socratic Evaluation rule: "${KESHAV_PROMPTS.pass2QA}"
Section: ${sectionLabel}
Question asked: ${question}
Reader's answer (or reader's own question): ${userAnswer}

If the reader answered your question: tell them clearly what they got right and what they missed, quoting the paper verbatim with exact location.
If the reader asked their own question: answer it with a verbatim quote and exact location, filling in background if helpful.
Do NOT move on to the next section automatically; wait for the reader.

Return ONLY valid JSON:
{
  "feedback": "concise evaluation or answer",
  "verdict": "right|partial|missed",
  "quote": "verbatim quote from paper",
  "location": "Sec. X.Y, Table/Footnote"
}

PAPER TEXT:
${paperText.slice(0, 36000)}`;
}

export function buildSummaryCheckPrompt(summary: string, paperText: string): string {
  return `Check the reader's own summary of the paper sentence by sentence against the paper text.
For each sentence:
- Provide the supporting section citation(s) if supported.
- If ANY claim is unsupported, exaggerated, or overstated by the paper, set "flag" to a concise correction starting with "(!) AI: ...". Otherwise set "flag" to null.

Return ONLY valid JSON:
{
  "checked": [
    { "sentence": "exact sentence from reader", "citation": "Sec. X", "flag": null }
  ]
}

READER SUMMARY:
${summary}

PAPER TEXT:
${paperText.slice(0, 36000)}`;
}

export function buildPass3HintPrompt(userQuestion: string, paperText: string): string {
  return `Pass 3 Rebuild Hint rule: "${KESHAV_PROMPTS.pass3Hint}"
CRITICAL: Give ONLY a Socratic guiding hint. NEVER reveal the full derivation or final answer.

Reader says: ${userQuestion}

Return ONLY valid JSON:
{ "hint": "concise guiding hint without spoiling the answer" }

PAPER TEXT:
${paperText.slice(0, 32000)}`;
}

export function buildPass3RebuildDiffPrompt(reconstruction: string, paperText: string): string {
  return `Pass 3 Rebuild Comparison rule: "${KESHAV_PROMPTS.pass3RebuildDiff}"

Compare the reader's reconstruction against the paper and return ONLY valid JSON:
{
  "leftOut": ["items in the paper that the reader omitted, with Sec. refs"],
  "added": ["things the reader assumed or added that the paper does not say, with Sec. refs"],
  "notChallenged": ["paper assumptions that went unchallenged, with Sec. refs"]
}

READER RECONSTRUCTION:
${reconstruction}

PAPER TEXT:
${paperText.slice(0, 36000)}`;
}

export function buildTriagePrompt(papersList: string, interests: string): string {
  return `Multi-Paper Triage rule: "${KESHAV_PROMPTS.pass1Triage}"
Reader's interests and library topics: ${interests || 'Machine Learning, Systems, AI-assisted research'}

PAPERS LIST:
${papersList.slice(0, 24000)}

Return ONLY valid JSON:
{
  "ranked": [{ "title": "string", "score": 95, "reason": "one sentence on relevance" }],
  "outliers": [{ "title": "string", "reason": "well-cited or intriguing outlier outside reader's usual focus to avoid echo chamber" }]
}`;
}

export function buildPass2ConnectionsPrompt(
  paperText: string,
  relatedPaperTitles: string[]
): string {
  const neighbors =
    relatedPaperTitles.length > 0
      ? relatedPaperTitles.join('; ')
      : 'the key references cited in this paper';

  return `Pass 2 Connections rule: "${KESHAV_PROMPTS.pass2Connections}"
Related papers from Pass 1: ${neighbors}

Compare this paper with 2–4 of its most relevant related papers. For each, state whether this paper agrees, extends, contradicts, or agrees_and_extends, and quote BOTH sides.

Return ONLY valid JSON:
{
  "connections": [
    {
      "id": "conn-1",
      "paperTitle": "Author (Year) — Title",
      "relation": "agrees|extends|contradicts|agrees_and_extends",
      "otherPaperQuote": "verbatim quote or cited statement from related paper",
      "currentPaperQuote": "verbatim quote from this paper with Sec. location",
      "explanation": "1-2 sentence explanation"
    }
  ]
}

PAPER TEXT:
${paperText.slice(0, 36000)}`;
}

export function buildPass3InsightsPrompt(
  paperText: string,
  rebuildNotes: string,
  libraryTitles: string[]
): string {
  const libList = libraryTitles.length > 0 ? libraryTitles.join('; ') : 'None yet';

  return `Pass 3 Nuggets, Links & Open Problems rules:
- Links prompt: "${KESHAV_PROMPTS.pass3Links}"
- Open problems prompt: "${KESHAV_PROMPTS.pass3OpenProblems}"
Reader's library: ${libList}
Reader's Pass 3 rebuild notes: ${rebuildNotes || 'None provided'}

Extract 3–4 atomic nuggets (verbatim quote + exact Sec. source), 2–3 candidate links (quoting both sides so the reader can verify), and 3–5 open problems (each stating why it matters and which nugget it comes from).

Return ONLY valid JSON:
{
  "nuggets": [
    { "id": "nug-1", "title": "concise claim/method title", "quote": "verbatim quote", "sourceRef": "[[Paper]] Sec. X", "synthesis": "1 line takeaway", "status": "proposed" }
  ],
  "links": [
    { "id": "lnk-1", "nuggetId": "nug-1", "nuggetTitle": "matching nugget title", "targetTitle": "[[Related Paper or Project]]", "targetType": "library|project", "relation": "fits|changes|agrees|extends|contradicts", "explanation": "1 line explanation", "quoteBothSides": "quoted evidence from both sides", "status": "pending" }
  ],
  "openProblems": [
    { "id": "op-1", "problem": "open research question", "whyItMatters": "1 line why it matters", "sourceNugget": "nugget title", "kept": true }
  ]
}

PAPER TEXT:
${paperText.slice(0, 36000)}`;
}

export function buildPass3HandoutPrompt(
  paperTitle: string,
  summary: string,
  nuggetsText: string,
  openProblemsText: string
): string {
  return `Pass 3 Dissemination rule: "${KESHAV_PROMPTS.pass3Handout}"
Paper: ${paperTitle}
Pass 2 Summary: ${summary || 'Not provided'}
Kept Nuggets:
${nuggetsText || 'None yet'}
Kept Open Problems:
${openProblemsText || 'None yet'}

Return ONLY valid JSON:
{
  "handoutMarkdown": "# Reading-Group Handout: ... (clean one-page Markdown with 1 discussion question per open problem and every source link preserved)"
}`;
}
