# PaperPass

**Read research papers *with* AI—without letting AI replace your understanding.**

PaperPass is an open-source Next.js web app implementing **S. Keshav & Yashar Ganjali's *"How to Read a Paper Using AI"* (2026)** three-pass method—complete with **4-color verbatim highlights**, a **strict non-spoiling Pass 2 Socratic lock**, a **personal research ontology**, **Multi-Provider BYOK + Zero-Key Demo Mode**, and native **reMarkable Paper Pro / Color E-Ink PDF export & import**.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fg-zin%2Fpaperpass)

---

## Why PaperPass?

Most "Chat with PDF" tools summarize a paper *before* you read it—making it easy to feel productive while retaining almost nothing. PaperPass enforces Keshav & Ganjali's two core principles:

1. **AI Complementarity** — Delegate to AI *only* what you can easily verify yourself. Every highlight, Q&A evaluation, comparison, and summary check is grounded in **verbatim quotes + exact section/table/footnote locations**.
2. **AI-Aided Context Management** — Fetch your library and field context in **Pass 1 (Converge)**, focus via Socratic dialogue in **Pass 2 (Focus)**, and update your personal research ontology with atomic nuggets, verified links, open problems, and handouts in **Pass 3 (Diverge)**.

---

## Key Features

- **Instant Zero-Key Demo Mode** — Pre-loaded with **Vaswani et al. (2017) *"Attention Is All You Need"*** (the exact Appendix A worked example from Keshav & Ganjali 2026) so anyone can test all 3 passes immediately with zero API key.
- **Multi-Provider BYOK (Local-First Privacy)** — Connect **Google Gemini**, **OpenAI**, or **Anthropic Claude**. API keys live strictly in browser `localStorage` and are never stored on any server.
- **reMarkable Paper Pro & Color E-Ink Support** (also works on **Onyx Boox, Kindle Scribe, and iPad**):
  - **1-Click Export**: Generates a color-E-Ink-tuned PDF containing a Pass 1 Five Cs cover sheet, stylus checklist, and all **4-color Keshav highlights** (🔴 Research Question, 🔵 Claim, 🟢 Evidence, 🟡 Assumption), merged directly onto your uploaded paper PDF.
  - **Re-Import Annotated PDF**: Upload your annotated PDF back from your tablet to promote highlights and margin notes directly into Pass 3 Atomic Nuggets.
  - **E-Ink High-Contrast Reading Mode**: Toggle pure black-on-white, zero-animation, heavy-border typography for distraction-free reading on E-Ink browsers and tablets.
- **Pass 1 (Converge)**: Background checklist (`Known` / `Look up` / `Skip`), visual Two-Ring Context Graph (Inner Ring library + Outer Ring field), 4-Color Verbatim Highlights, editable Five Cs, Pass 2 Reading Plan, and **Multi-Paper Triage** (with 5 well-cited outliers to prevent echo chambers).
- **Pass 2 (Focus — Strict Socratic Lock)**: AI refuses to spoil or summarize a section until you confirm *"I've read §X"*, walks you up the 5-step Question Ladder, grades your answers with verbatim quotes, compares against neighbors quoting both sides, and fact-checks your own summary flagging unsupported claims inline with `(!) AI: ...`.
- **Pass 3 (Diverge — Research Ontology)**: Blank-page Rebuild Coach with **Hint-Only Mode** + 3-column Rebuild Diff (*Left Out*, *Added*, *Unchallenged Assumptions*), Atomic Nuggets, explicit Accept/Reject Links, Open Problems, **One-Page Reading-Group Handout**, and **Obsidian `.md` export**.

---

## Quick Start

```bash
git clone https://github.com/g-zin/paperpass.git
cd paperpass
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — Demo Mode works out of the box!

## Scripts

```bash
npm run dev       # Start local dev server
npm run build     # Production Next.js build + TypeScript check
npm test          # Run Vitest unit & component test suite
npm run lint      # Run ESLint
```

---

## Reference

- S. Keshav & Yashar Ganjali, *"How to Read a Paper Using AI"*, University of Cambridge & University of Toronto, December 3, 2026.

## License

MIT © 2026 PaperPass Contributors
