# PaperPass

I built PaperPass over a weekend after reading S. Keshav and Yashar Ganjali's *"How to Read a Paper Using AI"* (2026).

Most AI PDF tools do the exact thing that ruins reading: they summarize the paper before you actually read it. You feel like you understood it, close the tab, and forget everything ten minutes later.

PaperPass flips that around. It guides you through the three-pass method step by step so AI handles the tedious setup (background terms, related papers, 4-color highlights) while **you** do the real thinking.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fg-zin%2Fpaperpass)

---

## Screenshots

### Pass 1 — Skim & Context
Mark which background concepts you already know, which ones to look up before reading, and which ones to skip.
![Pass 1 overview](docs/screenshots/pass1-overview.png)

### Pass 1 — 4-Color Verbatim Highlights
Exact sentences pulled from the paper and highlighted inline in four colors: research questions (red), claims (blue), evidence (green), and assumptions (yellow).
![4-color verbatim highlights](docs/screenshots/pass1-highlights.png)

### Pass 2 — Read First, Then Dialogue
Read each section right inside the app. Once you finish, hide the text and answer questions to check what actually stuck—with verbatim quotes from the paper when you miss something.
![Pass 2 inline reading pane and dialogue](docs/screenshots/pass2-dialogue.png)

---

## How it works

1. **Pass 1 (Skim & Context)**
   - Lists assumed background concepts with 1-click Google Scholar lookup links
   - Maps how the paper fits into your library and the wider field (references + citing papers)
   - Highlights questions, claims, evidence, and assumptions verbatim in four colors
   - Drafts the Five Cs so you can decide whether to stop or keep reading

2. **Pass 2 (Read & Dialogue)**
   - Shows one section at a time so you read it first (no AI summaries beforehand)
   - Hides the text when you're ready and asks progressively deeper questions
   - Compares the paper against related work, quoting both sides
   - Checks your own summary sentence by sentence and flags anything the paper doesn't actually support

3. **Pass 3 (Rebuild & Insights)**
   - Sketch the core idea from memory—or paste a GitHub link to a small prototype you built—and see what you left out, added, or didn't challenge
   - Ask for hints when stuck without spoiling the answer
   - Save atomic notes ("nuggets"), open problems, Obsidian Markdown exports, and a one-page reading-group handout

4. **Extras (under `Tools`)**
   - **Demo Mode:** Pre-loaded with Zeng et al. (*IEEE Software*, 2024) so you can try everything right away without an API key
   - **Local Antigravity CLI (`agy`):** When running locally (`npm run dev`), select **Antigravity CLI** in Model settings to use your signed-in Antigravity models (`gemini-4-neon-high`, `gemini-4-carbon-high`, `gemini-4-hydrogen-high`) with no API key required.
   - **Bring Your Own Key:** Works with Google Gemini (`gemini-2.5-pro` / `flash`), OpenAI (`gpt-4o` / `o3-mini`), and Anthropic (`claude-sonnet-4-5` / `opus-4-1`). Keys stay in your browser's `localStorage` only.
   - **reMarkable Paper Pro & E-Ink:** Export a 4-color PDF (cover sheet + highlights + original paper), import annotated PDFs back, or switch on high-contrast E-Ink mode.
   - **Paper Triage:** Paste a list of conference titles to rank what to read first plus 5 wildcard outliers outside your usual topics.

---

## Run locally

```bash
git clone https://github.com/g-zin/paperpass.git
cd paperpass
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Demo Mode works out of the box.

```bash
npm test       # Vitest unit & UI tests
npm run build  # Production build + TypeScript check
```

## Credit & License

Based on S. Keshav & Yashar Ganjali, *"How to Read a Paper Using AI"* (University of Cambridge & University of Toronto, 2026).

MIT License.
