import { NextRequest, NextResponse } from 'next/server';
import {
  DEMO_PAPER,
  DEMO_PASS1,
  DEMO_PASS2_SECTION_QA,
  DEMO_PASS3,
  DEMO_TRIAGE,
} from '@/lib/demo-data';
import { callBYOKModel, parseModelJson } from '@/lib/llm';
import {
  buildPass1Prompt,
  buildPass2EvaluatePrompt,
  buildPass2QuestionPrompt,
  buildPass3HintPrompt,
  buildPass3RebuildDiffPrompt,
  buildSummaryCheckPrompt,
  buildTriagePrompt,
} from '@/lib/prompts';
import { ProviderConfig } from '@/lib/types';

type AgentAction =
  | 'pass1'
  | 'pass2_question'
  | 'pass2_evaluate'
  | 'pass2_check_summary'
  | 'pass3_hint'
  | 'pass3_rebuild_diff'
  | 'triage';

interface AgentRequestBody {
  action: AgentAction;
  config: ProviderConfig;
  paperText?: string;
  libraryTitles?: string[];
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
  papersList?: string;
  interests?: string;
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

    // Demo Mode: 100% functional zero-API-key experience grounded in Vaswani (2017)
    if (config.provider === 'demo') {
      return handleDemoAction(body);
    }

    // Live BYOK Mode (Gemini / OpenAI / Anthropic)
    const paperText = body.paperText || DEMO_PAPER.rawText;

    switch (action) {
      case 'pass1': {
        const prompt = buildPass1Prompt(paperText, body.libraryTitles || []);
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseModelJson(raw));
      }

      case 'pass2_question': {
        const prompt = buildPass2QuestionPrompt(
          body.sectionLabel || '§1',
          body.sectionTitle || 'Section',
          paperText,
          body.ladderStep ?? 0,
          body.priorQA || ''
        );
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseModelJson(raw));
      }

      case 'pass2_evaluate': {
        const prompt = buildPass2EvaluatePrompt(
          body.sectionLabel || '§1',
          body.question || '',
          body.userAnswer || '',
          paperText
        );
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseModelJson(raw));
      }

      case 'pass2_check_summary': {
        const prompt = buildSummaryCheckPrompt(body.summary || '', paperText);
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseModelJson(raw));
      }

      case 'pass3_hint': {
        const prompt = buildPass3HintPrompt(body.question || '', paperText);
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseModelJson(raw));
      }

      case 'pass3_rebuild_diff': {
        const prompt = buildPass3RebuildDiffPrompt(body.reconstruction || '', paperText);
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseModelJson(raw));
      }

      case 'triage': {
        const prompt = buildTriagePrompt(body.papersList || '', body.interests || '');
        const { raw } = await callBYOKModel(config, prompt);
        return NextResponse.json(parseModelJson(raw));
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
  switch (body.action) {
    case 'pass1':
      return NextResponse.json({
        title: DEMO_PAPER.title,
        authors: DEMO_PAPER.authors,
        year: DEMO_PAPER.year,
        venue: DEMO_PAPER.venue,
        abstract: DEMO_PAPER.abstract,
        sections: DEMO_PAPER.sections,
        pass1: DEMO_PASS1,
      });

    case 'pass2_question': {
      const qa =
        DEMO_PASS2_SECTION_QA[body.sectionId || 'sec-3-2-1'] ||
        DEMO_PASS2_SECTION_QA['sec-3-2-1'];
      return NextResponse.json({
        question: qa.question,
        ladderStep: body.ladderStep ?? 0,
      });
    }

    case 'pass2_evaluate': {
      const qa =
        DEMO_PASS2_SECTION_QA[body.sectionId || 'sec-3-2-1'] ||
        DEMO_PASS2_SECTION_QA['sec-3-2-1'];
      const answerLower = (body.userAnswer || '').toLowerCase();

      // If reader asks a question about additive attention (worked example in paper!)
      if (answerLower.includes('additive')) {
        return NextResponse.json({
          feedback:
            'The paper says additive and dot-product attention have similar theoretical complexity, but dot-product attention is much faster and more space-efficient in practice because it can be implemented as optimized matrix multiplication.',
          verdict: 'right',
          quote:
            'Dot-product attention is much faster and more space-efficient in practice, since it can be implemented using highly optimized matrix multiplication code.',
          location: 'Sec. 3.2.1, quoted',
        });
      }

      const hits = qa.expectedKeywords.filter((kw) => answerLower.includes(kw)).length;
      const isStrong = hits >= 2;
      return NextResponse.json({
        feedback: isStrong ? qa.feedbackRight : qa.feedbackPartial,
        verdict: isStrong ? 'right' : 'partial',
        quote: qa.quote,
        location: qa.location,
      });
    }

    case 'pass2_check_summary': {
      const sentences = (body.summary || '')
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const checked = sentences.map((sentence) => {
        const lower = sentence.toLowerCase();
        if (
          lower.includes('every sequence') ||
          lower.includes('every task') ||
          lower.includes('all sequence') ||
          lower.includes('all task')
        ) {
          return {
            sentence,
            citation: 'Sec. 6',
            flag: '(!) AI: The paper tests two machine translation tasks (WMT14 En-De, En-Fr) and English constituency parsing—not every sequence task.',
          };
        }
        if (lower.includes('parallel') || lower.includes('faster') || lower.includes('cheaper')) {
          return { sentence, citation: 'Sec. 5, Sec. 6', flag: undefined };
        }
        return { sentence, citation: 'Sec. 3, Sec. 4', flag: undefined };
      });

      return NextResponse.json({ checked });
    }

    case 'pass3_hint':
      return NextResponse.json({
        hint: 'Assume the components of the query q and key k are independent random variables with mean 0 and variance 1. What is the variance of a single product q_i * k_i? Now what is the variance of a sum of d_k such products?',
      });

    case 'pass3_rebuild_diff': {
      const recon = (body.reconstruction || '').toLowerCase();
      const leftOut = [...(DEMO_PASS3.rebuildDiff?.leftOut || [])];
      if (!recon.includes('residual') && !recon.includes('norm')) {
        leftOut.push('Residual connections and Layer Normalization around each sub-layer (§3.1).');
      }
      return NextResponse.json({
        leftOut,
        added: DEMO_PASS3.rebuildDiff?.added || [],
        notChallenged: DEMO_PASS3.rebuildDiff?.notChallenged || [],
      });
    }

    case 'triage':
      return NextResponse.json(DEMO_TRIAGE);

    default:
      return NextResponse.json({ error: 'Unsupported demo action.' }, { status: 400 });
  }
}
