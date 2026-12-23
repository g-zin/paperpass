import { PaperDocument, Pass1Data, Pass2Data, Pass3Data } from './types';
import { formatSectionRefs } from './text-format';

/**
 * Generates Obsidian-compatible Markdown matching Keshav & Ganjali (2026) templates.
 */
export function generatePass1Markdown(paper: PaperDocument, pass1: Pass1Data): string {
  const today = new Date().toISOString().slice(0, 10);
  const neighbors = [...pass1.innerRing, ...pass1.outerRingReferences.slice(0, 2)]
    .map((p) => `[[${p.title}]]`)
    .join(', ');

  return formatSectionRefs(`# ${paper.authors.split(',')[0].trim()} ${paper.year} - ${paper.title}
Source: ${paper.sourceUrl || 'Uploaded PDF'}  Read: ${today}  Decision: ${pass1.decision}

## Five Cs
- Category: ${pass1.fiveCs.category}
- Context: ${pass1.fiveCs.context}${neighbors ? ` cf. ${neighbors}.` : ''}
- Correctness: ${pass1.fiveCs.correctness}
- Contributions: ${pass1.fiveCs.contributions}
- Clarity: ${pass1.fiveCs.clarity}

## Background Marks
${pass1.background.map((b) => `- ${b.concept} — **${b.status}** (${b.source})`).join('\n')}

## 4-Color Verbatim Highlights
${pass1.highlights.map((h) => `- **[${h.category.toUpperCase()}]** (${h.section}): "${h.quote}"`).join('\n')}

## Reading plan for Pass 2
${pass1.readingPlan.questions.map((q) => `- Q: ${q}`).join('\n')}
${pass1.readingPlan.lookups.map((l) => `- Look up: ${l}`).join('\n')}
`);
}

export function generatePass2Markdown(paper: PaperDocument, pass2: Pass2Data): string {
  const today = new Date().toISOString().slice(0, 10);
  const qaLines = pass2.qaHistory
    .map((m) =>
      m.role === 'ai'
        ? `- AI (${m.sectionLabel}): ${m.content}${m.quote ? `\n  > "${m.quote}" (${m.location || m.sectionLabel})` : ''}`
        : `- Reader (${m.sectionLabel}): ${m.content}`
    )
    .join('\n');

  const summaryLines =
    pass2.checkedSummary.length > 0
      ? pass2.checkedSummary
          .map(
            (s) =>
              `${s.sentence}${s.citation ? ` [${s.citation}]` : ''}${s.flag ? ` ${s.flag}` : ''}`
          )
          .join(' ')
      : pass2.userSummary || '(No reader summary entered yet.)';

  const connLines = pass2.connections
    .map(
      (c) =>
        `- **${c.relation.replace(/_/g, ' ')}** [[${c.paperTitle}]]: ${c.explanation}\n  - Other: ${c.otherPaperQuote}\n  - Current: ${c.currentPaperQuote}`
    )
    .join('\n');

  return formatSectionRefs(`# ${paper.authors.split(',')[0].trim()} ${paper.year} - Pass 2
Source: [[${paper.title}]]  Read: ${today}

## Q&A
${qaLines || '- (No Q&A recorded yet.)'}

## My summary (checked by AI)
${summaryLines}

## Connections
${connLines || '- (No connections compared yet.)'}
`);
}

export function generateNuggetsMarkdown(paper: PaperDocument, pass3: Pass3Data): string {
  const keptNuggets = pass3.nuggets.filter((n) => n.status === 'kept');
  if (keptNuggets.length === 0) {
    return `# Nuggets — ${paper.title}\n\n*(No nuggets marked as kept yet.)*\n`;
  }

  return formatSectionRefs(
    keptNuggets
      .map((n) => {
        const acceptedLinks = pass3.links.filter(
          (l) => l.nuggetId === n.id && l.status === 'accepted'
        );
        const linkSection =
          acceptedLinks.length > 0
            ? `\n## Accepted Links\n${acceptedLinks
                .map((l) => `- -> ${l.targetTitle}: **${l.relation}** — ${l.explanation}`)
                .join('\n')}`
            : '';

        return `# ${n.title}
Source: ${n.sourceRef}

> "${n.quote}"

${n.synthesis}${linkSection}
`;
      })
      .join('\n---\n\n')
  );
}
