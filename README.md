# AI for Engineers

A first AI experiment for engineers, bilingual knowledge maps, university video courses and prerequisite-based learning paths. Built with Astro and static files.

**ONE KNOWLEDGE BASE · MULTIPLE LEARNING PATHS · PERSONALIZED LEARNING PROGRESS**

- Knowledge Map: 39 concepts; AI History: 34 events and 24 typed relationships with original evidence retained.
- The three curated paths share 33 units. Learning prerequisites and parallel branches are separate from historical and conceptual connections.
- Seven university course entries cover Stanford, MIT and Berkeley. 27 shared units include selected videos. The checked CMU archival recordings require login.
- Personalization: anonymous browser-memory intake prepares profile.json and a Codex request. The downloadable kit includes public source, an unchanged personalization Skill, templates and validators. No online AI generation or personal-path import is currently provided.
- Local progress stays in the browser. Opening a lesson never saves a goal. If a goal disappears from the catalog, recognized unit records remain available. Progress tools can download the untouched original or export the current records. Future edits use separate storage. There is no account or cloud sync.

## The first AI experiment

Start at `/learn/engineering-ai-first-experiment/` or open its `plan/` page for a printable list of eight lessons. The first five cover prediction and decision costs. The last three cover feature vectors, gradient descent and a neural network. A synthetic 3D printing example runs through both sessions. The estimates allow 123 minutes for selected viewing and reading plus 117 minutes for practice, with optional branches timed separately.

The course uses `src/data/first-experiment.ts` for teaching prompts and video positions. Edit shared URLs in the resource registry. The worked examples and both CSV files use `src/lib/print-lab.mjs`. Learners can fill out `public/worksheets/printing-decision.md` offline. Opening a lesson or checking an answer leaves progress unchanged. This course adds no account or external inference service.

## Choose one application

The eight introductory lessons lead to three optional workshops under `/learn/engineering-ai-first-experiment/`. Each has a printable `plan/`, links to original video segments, a Chinese explanation, interactive practice, hints, worked answers, a transfer question and a Markdown worksheet.

| Route | Suggested starting point | Lessons | Watch and read | Practice | Final work |
| --- | --- | --- | --- | --- | --- |
| `models/` | After lesson 6 | 4 | 40 min | 80 min | A held-out comparison and adoption decision |
| `optimize/` | After lesson 5 | 4 | 45 min | 75 min | Two three-trial searches and a feasible trade-off |
| `agents/` | After lesson 8 | 10 | 113 min | 187 min | An assistant evaluation with four simulated booking traces |

The 18 lessons reuse concepts from the shared catalog. The optional policy exercise adds about ten minutes. Learners can complete the exercises without an API key. All service replies, timings and observations are synthetic. Browser storage holds only explicitly selected workshop statuses, separate from the eight lessons and the main progress export. Replay downloads contain fixed exercise records. Entered answers are discarded on reload.

Edit `src/data/workshops.ts` for lesson content and time ranges. The lab routines live in `src/lib/workshop-labs.ts`, `src/lib/workshop-sim.ts` and `src/lib/agent-policy.ts`. Run `npm run verify` after any edits, including changes to `public/worksheets/`.

## Run locally

Requires Node.js >=24 and npm. Skill tooling also requires Python 3 and Git.

```bash
npm ci
npm run dev
npm run verify
```

`npm run verify` checks canonical IDs, schemas, prerequisites, graph/progress rules, original historical evidence, anonymous intake validation, types, production builds, internal links, drafts and targeted privacy patterns. `npm run drafts` is local review only; production builds exclude draft pages.

Website: https://zeno01lab.github.io/ai-for-engineers/ (available after successful Pages deployment).

## Personalize privately

Open `/ai-for-engineers/learn/personalize/` on the public website (or `/learn/personalize/` locally), fill your goal, completion criterion, background, available time and resource preferences. Download the kit, anonymous profile and generated Codex request. Follow the kit README and `skills/personalize-ai-learning-path/SKILL.md` inside it. The same unmodified Skill is also available in this repository under `skills/personalize-ai-learning-path/`. Keep all profiles, personal plans, private excerpts and progress exports OUTSIDE this repository. The strict current path schema permits 5–8 units including every transitive prerequisite; longer goals require an explicitly labelled first stage and remaining-unit backlog. Generating a plan does not mark progress complete. Cloud AI can receive any inputs you submit even if files are saved locally.

## GitHub Pages

The `.github/workflows/deploy.yml` workflow runs the actual verification/build and deploys the static result. In repository Settings → Pages select **GitHub Actions** as the source. Pushes to `main` then trigger checks and deployment. No access token is stored in this source; the workflow uses GitHub's short-lived job authorization.

The personal-homepage repository `<username>.github.io` deploys at `/`; a project repository deploys at `/<repository-name>`. `scripts/deployment.mjs` supports both. `actions/configure-pages` resolves Pages origin/base; optional repository variables SITE_URL and BASE_PATH override them for custom domains.

## Maintain the single knowledge base

- Concepts: `src/content/algorithms/` and `src/content/concepts/`.
- Shared URLs/provenance: `src/data/knowledge/resources.json`.
- Units/prerequisites/checkpoints: `src/data/learning/units.json`.
- Curated generic paths: `src/data/learning/paths.json`.
- Resource editorial entries: `src/content/resources/`.
- Historical evidence: `src/data/history/raw/` (preserve original records).

`npm run sync:data` generates compatibility views; do not edit generated data directly. Keep new private learning profiles outside source. The GitHub publication and private preview derive from the same canonical project; this release directory is a publishing snapshot, not a second independently authored knowledge base.

See CONTENT_GUIDE.md, CONTRIBUTING.md, MAINTAINING.md and docs/VIDEO_AND_PERSONALIZATION.md for editing rules. Course videos are linked, not copied. Attribution and evidence limitations remain in the historical source data and website source pages. The original website code is licensed under the MIT license selected by the repository owner (see LICENSE). Third-party materials remain subject to their original licenses; this project does not relicense referenced papers, course videos or external datasets.

## Verification limits

The original course catalog was reviewed on 2026-10-10. The introductory links and Stanford chapter positions were checked on 2026-12-19. Workshop video titles, providers and durations were checked on 2026-12-20. Full playback, regional access, physical printers and Safari touch gestures remain unverified. Timings are estimates. Local checks cover exercise calculations, agreement between plans and lessons, and built file structure. Publishing requires a separate decision.
