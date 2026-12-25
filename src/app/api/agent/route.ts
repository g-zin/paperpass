import { NextRequest, NextResponse } from 'next/server';
import {
  DEMO_PAPER,
  DEMO_PASS1,
  DEMO_PASS2_CONNECTIONS,
  DEMO_PASS2_SECTION_QA,
  DEMO_PASS2_STORY,
  DEMO_PASS3,
  DEMO_TRIAGE,
} from '@/lib/demo-data';
import { callBYOKModel, parseModelJson } from '@/lib/llm';
import { sanitizeSectionRefsDeep } from '@/lib/text-format';
import {
  buildPass1Prompt,
  buildPass2ConnectionsPrompt,
  buildPass2EvaluatePrompt,
  buildPass2QuestionPrompt,
  buildPass2StoryPrompt,
  buildPass3HandoutPrompt,
  buildPass3HintPrompt,
  buildPass3InsightsPrompt,
  buildPass3RebuildDiffPrompt,
  buildSummaryCheckPrompt,
  buildTriagePrompt,
} from '@/lib/prompts';
import { HighlightCategory, PaperHighlight, ProviderConfig } from '@/lib/types';

type AgentAction =
  | 'pass1'
  | 'pass2_story'
  | 'pass2_question'
  | 'pass2_evaluate'
  | 'pass2_connections'
  | 'pass2_check_summary'
  | 'pass3_hint'
  | 'pass3_rebuild_diff'
  | 'pass3_insights'
  | 'pass3_handout'
  | 'triage';

interface AgentRequestBody {
  action: AgentAction;
  config: ProviderConfig;
  paperText?: string;
  paperTitle?: string;
  libraryTitles?: string[];
  relatedPaperTitles?: string[];
  sectionId?: string;
  sectionLabel?: string;
  sectionTitle?: string;
  sectionReadConfirmed?: boolean;
  ladderStep?: number;
  priorQA?: string;
  question?: string;
  userAnswer?: string;
  summary?: string;
  reconstruction?: string;
  nuggetsText?: string;
  openProblemsText?: string;
  papersList?: string;
  interests?: string;
}

/**
 * Checks whether the incoming paperText is our built-in Demo Paper
 * vs. a real custom PDF / URL uploaded by the user.
 */
function isBuiltInDemoPaper(paperText?: string, action?: AgentAction): boolean {
  if (paperText === undefined) {
    return action !== 'pass1';
  }
  if (!paperText.trim()) return false;
  return (
    paperText.includes('How Trustworthy is Your CI Accelerator') ||
    paperText.includes('43.83 percentage point difference across ten projects')
  );
}

/**
 * Local zero-API-key heuristic Pass 1 analyzer for custom uploaded PDFs / URLs
 * so users NEVER see the Demo Paper overwrite their own uploaded paper!
 */
function analyzeCustomPaperLocally(paperText: string, fallbackTitle?: string) {
  const clean = paperText.replace(/\s+/g, ' ').trim();
  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 35 && s.length <= 340);

  const firstLines = paperText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 5 && l.length < 140);

  const detectedTitle = fallbackTitle || firstLines[0] || 'Uploaded Research Paper';
  const abstract = sentences.slice(0, 4).join(' ') || clean.slice(0, 400);

  const pickHighlights = (
    category: HighlightCategory,
    regex: RegExp,
    limit = 3
  ): PaperHighlight[] => {
    const matches = sentences.filter((s) => regex.test(s)).slice(0, limit);
    return matches.map((quote, idx) => ({
      id: `hl-${category}-${idx + 1}`,
      category,
      quote,
      section: idx === 0 ? 'Abstract / Intro' : `Sec. ${idx + 1}`,
    }));
  };

  const highlights: PaperHighlight[] = [
    ...pickHighlights('research_question', /\b(research question|rq\d*:|we investigate|we study|how does|problem|challenge|bottleneck)\b/i, 3),
    ...pickHighlights('claim', /\b(we propose|we introduce|we conclude|we show|outperform|our approach|we present)\b/i, 3),
    ...pickHighlights('evidence', /\b(\d+(?:\.\d+)?%|table \d|figure \d|experiment|evaluat|benchmark|results show|we find)\b/i, 3),
    ...pickHighlights('assumption', /\b(assum|threat to validity|limitation|we focus on|we select|only support|restrict)\b/i, 3),
  ];

  // Ensure at least one highlight exists if regexes matched sparsely
  if (highlights.length === 0 && sentences.length > 0) {
    highlights.push({
      id: 'hl-fallback-1',
      category: 'claim',
      quote: sentences[0],
      section: 'Sec. 1',
    });
  }

  return {
    title: detectedTitle,
    authors: 'Extracted from uploaded paper (connect an AI key for full metadata)',
    year: new Date().getFullYear(),
    venue: 'Uploaded PDF / URL (Local Preview — add BYOK key for full AI depth)',
    abstract,
    pass1: {
      background: [
        {
          id: 'bg-custom-1',
          concept: 'Core domain terminology in this paper',
          definition: 'Local preview mode extracted key sentences directly from your PDF. Connect Gemini, OpenAI, or Anthropic in Model settings for deep background pointers.',
          source: detectedTitle,
          essential: true,
          status: 'unmarked',
        },
      ],
      innerRing: [],
      outerRingReferences: [],
      outerRingCitedBy: [],
      keyAuthors: [],
      topVenues: [],
      highlights,
      fiveCs: {
        category: 'Uploaded research paper (connect a BYOK model for full automated Five Cs).',
        context: 'See extracted sections and highlights; connect Gemini/OpenAI/Anthropic to map references & citations.',
        correctness: 'Review the highlighted Evidence and Assumption quotes directly against the paper text.',
        contributions: highlights.find((h) => h.category === 'claim')?.quote || abstract.slice(0, 220),
        clarity: 'Inspect the extracted sections in Pass 2 to read and test your understanding.',
      },
      decision: 'pending',
      readingPlan: {
        questions: [
          'What is the main problem this paper solves, and what evidence supports its strongest claim?',
          'Which assumptions or threats to validity limit the results?',
        ],
        lookups: ['Connect a Gemini, OpenAI, or Anthropic API key for deep AI-assisted Pass 1–3 analysis.'],
      },
    },
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as AgentRequestBody;
    const { action, config } = body;

    if (!action || !config) {
      return NextResponse.json({ error: 'Missing action or provider config.' }, { status: 400 });
    }

    // Strict Keshav & Ganjali (2026) Pass 2 non-spoiling guardrail
    if (action === 'pass2_question' && !body.sectionReadConfirmed) {
      return NextResponse.json(
        {
          error:
            'Pass 2 Guardrail: Confirm you have read this section first ("I\'ve read Sec. X"). Per Keshav & Ganjali (2026), AI must not summarize or discuss a section before you read it.',
        },
        { status: 400 }
      );
    }

    // Demo Mode: Built-in Zeng et al. (2024) OR real local analysis for custom uploaded papers
    if (config.provider === 'demo') {
      return handleDemoAction(body);
    }

    // Live BYOK Mode (Gemini / OpenAI / Anthropic / Local Antigravity CLI)
    const paperText = body.paperText || DEMO_PAPER.rawText;
    const parseCleanModelJson = (raw: string) => sanitizeSectionRefsDeep(parseModelJson(raw));

    switch (action) {
      case 'pass1': {
        const prompt = buildPass1Prompt(paperText, body.libraryTitles || []);
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseCleanModelJson(raw));
      }

      case 'pass2_story': {
        const prompt = buildPass2StoryPrompt(paperText);
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseCleanModelJson(raw));
      }

      case 'pass2_question': {
        const prompt = buildPass2QuestionPrompt(
          body.sectionLabel || 'Sec. 1',
          body.sectionTitle || 'Section',
          paperText,
          body.ladderStep ?? 0,
          body.priorQA || ''
        );
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseCleanModelJson(raw));
      }

      case 'pass2_evaluate': {
        const prompt = buildPass2EvaluatePrompt(
          body.sectionLabel || 'Sec. 1',
          body.question || '',
          body.userAnswer || '',
          paperText
        );
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseCleanModelJson(raw));
      }

      case 'pass2_connections': {
        const prompt = buildPass2ConnectionsPrompt(paperText, body.relatedPaperTitles || []);
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseCleanModelJson(raw));
      }

      case 'pass2_check_summary': {
        const prompt = buildSummaryCheckPrompt(body.summary || '', paperText);
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseCleanModelJson(raw));
      }

      case 'pass3_hint': {
        const prompt = buildPass3HintPrompt(body.question || '', paperText);
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseCleanModelJson(raw));
      }

      case 'pass3_rebuild_diff': {
        const prompt = buildPass3RebuildDiffPrompt(body.reconstruction || '', paperText);
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseCleanModelJson(raw));
      }

      case 'pass3_insights': {
        const prompt = buildPass3InsightsPrompt(
          paperText,
          body.reconstruction || '',
          body.libraryTitles || []
        );
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseCleanModelJson(raw));
      }

      case 'pass3_handout': {
        const prompt = buildPass3HandoutPrompt(
          body.paperTitle || 'Research Paper',
          body.summary || '',
          body.nuggetsText || '',
          body.openProblemsText || ''
        );
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseCleanModelJson(raw));
      }

      case 'triage': {
        const prompt = buildTriagePrompt(body.papersList || '', body.interests || '');
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseCleanModelJson(raw));
      }

      default:
        return NextResponse.json({ error: `Unknown action: ${String(action)}` }, { status: 400 });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Agent request failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function handleDemoAction(body: AgentRequestBody) {
  const isDemo = isBuiltInDemoPaper(body.paperText, body.action);

  switch (body.action) {
    case 'pass1':
      if (body.paperText && !isDemo) {
        return NextResponse.json(analyzeCustomPaperLocally(body.paperText, body.paperTitle));
      }
      if (body.paperText !== undefined && !body.paperText.trim()) {
        return NextResponse.json(
          { error: 'Paper text is empty. Please upload a text-selectable PDF or paste paper text.' },
          { status: 422 }
        );
      }
      return NextResponse.json({
        title: DEMO_PAPER.title,
        authors: DEMO_PAPER.authors,
        year: DEMO_PAPER.year,
        venue: DEMO_PAPER.venue,
        abstract: DEMO_PAPER.abstract,
        sections: DEMO_PAPER.sections,
        pass1: DEMO_PASS1,
      });

    case 'pass2_story': {
      if (isDemo) {
        return NextResponse.json(DEMO_PASS2_STORY);
      }
      const clean = (body.paperText || '').replace(/\s+/g, ' ').trim();
      const sentences = clean
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 30 && s.length <= 320);
      const title = body.paperTitle || 'This paper';
      return NextResponse.json(
        sanitizeSectionRefsDeep({
          headline: `${title} — local conceptual preview before Pass 2.`,
          setting:
            sentences[0] ||
            'This paper investigates a technical problem using empirical or experimental evidence.',
          problem:
            sentences[1] ||
            'Read the Introduction and Problem Statement to see why existing approaches fall short.',
          bigIdea:
            sentences[2] ||
            'The authors propose a method or study design to answer their core research questions.',
          howTested:
            sentences[3] ||
            'Check the Study Design / Evaluation sections for the dataset scale, baselines, and metrics.',
          discoveries: sentences.slice(4, 7).length
            ? sentences.slice(4, 7)
            : ['Connect Antigravity CLI, Gemini, OpenAI, or Anthropic in Model settings to generate a full conceptual overview.'],
          analogy:
            'Connect an AI model in Settings (top-right) to generate intuitive framing and key term definitions tailored specifically to this PDF.',
          watchOutFor: [
            'Which data or edge cases were filtered out before running the main analysis?',
            'Are the headline baselines fair and realistic for real-world deployment?',
            'Which assumptions in Threats to Validity could limit generalizability?',
          ],
          jargonGlossary: [
            {
              term: 'Local Preview Mode',
              plain: 'Offline demo mode is active; switch to Antigravity CLI or a BYOK model for a full conceptual overview and key term definitions.',
            },
          ],
        })
      );
    }

    case 'pass2_question': {
      const step = Math.min(Math.max(body.ladderStep ?? 0, 0), 4);
      if (!isDemo) {
        const customLadder = [
          `In ${body.sectionLabel || 'this section'} (${body.sectionTitle || 'Section'}), what core problem does it introduce?`,
          `Why is the problem in ${body.sectionLabel || 'this section'} hard to solve?`,
          `What is the key idea or mechanism proposed in ${body.sectionLabel || 'this section'}?`,
          `What concrete evidence or evaluation supports the claims in ${body.sectionLabel || 'this section'}?`,
          `What assumptions or limitations underlie ${body.sectionLabel || 'this section'}?`,
        ];
        return NextResponse.json({
          question: customLadder[step],
          ladderStep: step,
        });
      }
      const qa =
        DEMO_PASS2_SECTION_QA[body.sectionId || 'sec-1'] ||
        DEMO_PASS2_SECTION_QA['sec-1'];
      const demoLadderFollowUps = [
        qa.question,
        `Going deeper on ${body.sectionLabel || 'this section'}: why is this hard to get right in practice?`,
        `What is the key design or methodological idea in ${body.sectionLabel || 'this section'}?`,
        `What concrete evidence in ${body.sectionLabel || 'this section'} backs up the authors' claim?`,
        `What key assumption in ${body.sectionLabel || 'this section'} could break if conditions change?`,
      ];
      return NextResponse.json({
        question: demoLadderFollowUps[step],
        ladderStep: step,
      });
    }

    case 'pass2_evaluate': {
      if (!isDemo) {
        const snippet = (body.paperText || '').slice(0, 220).replace(/\s+/g, ' ').trim();
        return NextResponse.json({
          feedback:
            'Good reflection. For deep section-by-section grading against your uploaded PDF, connect a Gemini, OpenAI, or Anthropic API key in Model settings.',
          verdict: 'partial',
          quote: snippet,
          location: body.sectionLabel || 'Uploaded paper',
        });
      }

      const qa =
        DEMO_PASS2_SECTION_QA[body.sectionId || 'sec-1'] ||
        DEMO_PASS2_SECTION_QA['sec-1'];
      const answerLower = (body.userAnswer || '').toLowerCase();

      const hits = qa.expectedKeywords.filter((kw) => answerLower.includes(kw)).length;
      const isStrong = hits >= 2;
      return NextResponse.json({
        feedback: isStrong ? qa.feedbackRight : qa.feedbackPartial,
        verdict: isStrong ? 'right' : 'partial',
        quote: qa.quote,
        location: qa.location,
      });
    }

    case 'pass2_connections':
      if (!isDemo) {
        return NextResponse.json({
          connections: [
            {
              id: 'conn-local-1',
              paperTitle: 'Related work cited in your uploaded paper',
              relation: 'extends',
              otherPaperQuote:
                'Connect a Gemini, OpenAI, or Anthropic API key to quote specific prior papers automatically.',
              currentPaperQuote: (body.paperText || '').slice(0, 180).replace(/\s+/g, ' ').trim(),
              explanation:
                'Local preview mode: add a BYOK model key in Model settings to generate full two-sided quoted comparisons.',
            },
          ],
        });
      }
      return NextResponse.json({ connections: DEMO_PASS2_CONNECTIONS });

    case 'pass2_check_summary': {
      const sentences = (body.summary || '')
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);

      if (!isDemo) {
        return NextResponse.json({
          checked: sentences.map((sentence) => ({
            sentence,
            citation: 'Uploaded paper',
            flag: /\b(always|every|all|100%|never)\b/i.test(sentence)
              ? '(!) AI (Local preview): Broad universal wording detected — double-check whether the uploaded paper supports this claim, or connect a BYOK key for deep verification.'
              : undefined,
          })),
        });
      }

      const checked = sentences.map((sentence) => {
        const lower = sentence.toLowerCase();
        if (
          lower.includes('every language') ||
          lower.includes('all languages') ||
          lower.includes('always') ||
          lower.includes('100%') ||
          lower.includes('every sequence') ||
          lower.includes('all sequence')
        ) {
          return {
            sentence,
            citation: 'Sec. II-A, Sec. III',
            flag: '(!) AI: The study only evaluates Python/pytest projects with 1 PA and 1 ML product, and neither product is 100% consistent (PA aligns 40%–76% of failing builds).',
          };
        }
        if (lower.includes('43.83') || lower.includes('pa') || lower.includes('trustworth')) {
          return { sentence, citation: 'Abstract, Table I', flag: undefined };
        }
        return { sentence, citation: 'Sec. I, Sec. III', flag: undefined };
      });

      return NextResponse.json({ checked });
    }

    case 'pass3_hint':
      if (!isDemo) {
        return NextResponse.json({
          hint: 'Re-check the methodology and assumptions sections of your uploaded paper: what boundary condition or baseline did the authors rely on? (Connect a Gemini, OpenAI, or Anthropic key for tailored hints.)',
        });
      }
      return NextResponse.json({
        hint: 'Check Sec. II-D and Sec. III: what commits were used to train the ML classifier before evaluating the 50 failing commits, and how does Equation (1) behave when a repo has only 1–3 failing tests?',
      });

    case 'pass3_rebuild_diff': {
      if (!isDemo) {
        return NextResponse.json({
          leftOut: [
            'Check whether your reconstruction covers the evaluation setup, datasets/baselines, and threats to validity from your uploaded paper.',
          ],
          added: [
            'Review any implementation choices you introduced that are not explicitly stated in the paper.',
          ],
          notChallenged: [
            'Connect a Gemini, OpenAI, or Anthropic API key in Model settings to run a full line-by-line gap diff against your uploaded PDF.',
          ],
        });
      }
      const leftOut = [...(DEMO_PASS3.rebuildDiff?.leftOut || [])];
      return NextResponse.json({
        leftOut,
        added: DEMO_PASS3.rebuildDiff?.added || [],
        notChallenged: DEMO_PASS3.rebuildDiff?.notChallenged || [],
      });
    }

    case 'pass3_insights':
      if (!isDemo) {
        const firstSentence =
          (body.paperText || '')
            .replace(/\s+/g, ' ')
            .split(/(?<=[.!?])\s+/)[0]
            ?.slice(0, 220) || 'Key claim from your uploaded paper.';
        return NextResponse.json({
          nuggets: [
            {
              id: 'nug-local-1',
              title: `Core takeaway from ${body.paperTitle || 'uploaded paper'}`,
              quote: firstSentence,
              sourceRef: `[[${body.paperTitle || 'Uploaded Paper'}]] Sec. 1`,
              synthesis:
                'Local preview nugget — connect a BYOK key to extract full nuggets, verified links, and open problems.',
              status: 'proposed',
            },
          ],
          links: [],
          openProblems: [
            {
              id: 'op-local-1',
              problem: 'Which assumptions or baselines in this paper need independent verification?',
              whyItMatters:
                'Connect a BYOK model to generate paper-specific open problems from your rebuild diff.',
              sourceNugget: `Core takeaway from ${body.paperTitle || 'uploaded paper'}`,
              kept: true,
            },
          ],
        });
      }
      return NextResponse.json({
        nuggets: DEMO_PASS3.nuggets,
        links: DEMO_PASS3.links,
        openProblems: DEMO_PASS3.openProblems,
      });

    case 'pass3_handout':
      if (!isDemo) {
        return NextResponse.json({
          handoutMarkdown: `# Reading-Group Handout: ${body.paperTitle || 'Uploaded Paper'}\n\n## Summary\n${body.summary || '_Add your verified Pass 2 summary here._'}\n\n## Kept Nuggets\n${body.nuggetsText || '_Keep nuggets in Pass 3 Step 2 to populate this section._'}\n\n## Discussion Questions\n${body.openProblemsText || '1. What assumption in this paper is most likely to break in practice?'}\n`,
        });
      }
      return NextResponse.json({ handoutMarkdown: DEMO_PASS3.handoutMarkdown });

    case 'triage':
      return NextResponse.json(DEMO_TRIAGE);

    default:
      return NextResponse.json({ error: 'Unsupported demo action.' }, { status: 400 });
  }
}
