# Life Insurance Ladder Planner

A full-stack sample project by **Venkata Lakshmi Kothapalli** (Full Stack Developer, United States) built around the shape of coverage need: **need is highest today and falls every year — so one big 30-year policy keeps charging you for cover you no longer need. Laddering stacks 10/20/30-year term policies that step down as each rung expires.**

> Sample data and illustrative rates only. This is not a quote from any insurer and not insurance advice. No real customer or company data is used.

## What it does

Enter age, income, mortgage, debts, college goal, final expenses, existing cover, savings, and health tier. The app computes:

- **Coverage-need timeline** — need if death occurred today, at year 10, and at year 20, itemized (mortgage amortizing monthly, income replacement running out, debts clearing over 5 years, college paid down over 4 years from its start, final expenses, minus existing cover and savings). Default (age 35, $120k income): **$1,840,000 today → $789,326 at year 10 → $51,646 at year 20**.
- **The ladder** — rung amounts are the *differences* between those needs, rounded up to the nearest $25,000: **$1,075,000 for 10 years + $750,000 for 20 years + $75,000 for 30 years** (expiring at ages 45, 55, 65). Cover steps $1.9M → $825k → $75k, tracking the falling need with no gap at any checkpoint.
- **Ladder vs one big policy** — sample premiums (per $1,000/yr: 10-yr $0.60, 20-yr $0.95, 30-yr $1.50 at age 30–39 preferred, scaled by age band and health tier): ladder **$1,470/yr, $24,075 total** vs one $1,850,000 30-year policy at **$2,775/yr, $83,250 total**. **Laddering saves $59,175 (71.1%)** in total sample premiums — and at year 20 the single policy is carrying over $1.79M of surplus cover.
- **Coverage score (0–100)** with weighted, explainable components (adequacy today 40, at year 10 25, at year 20 20, affordability 15). Default: **95, well matched** (premium is 1.23% of income).
- **What-if tables** — health tiers (tobacco reprices the ladder to $4,116/yr), income years 10/15/20, delaying 5 years (age 40 costs $1,029/yr more in the sample model), and a +25% rate shock.

## Tech stack

React.js · TypeScript · JavaScript (ES6+) · Node.js REST APIs · HTML5 · CSS3 · WCAG accessibility (labels, `role="alert"`, `aria-live` results, visible focus) · Jest-style testing approach with Node's built-in test runner · Git/GitHub

## Architecture

One pure core, `lib/ladder.js`, holds validation, the need timeline, rung sizing, premium pricing, the score, and sensitivity — shared by the REST API and the tests so UI, API, and tests can never disagree. `server/server.js` is a zero-dependency Node.js REST API; `public/index.html` is the accessible demo page (the clickable interface `npm start` opens), and `src/` mirrors it in React + TypeScript (not wired to a build tool). Saved scenarios live in an in-memory store (reset on restart).

```mermaid
flowchart LR
    UI["Planner UI<br/>React + TypeScript"] --> API["POST /api/analyze<br/>Node.js REST API"]
    API --> CORE["lib/ladder.js<br/>need timeline · rungs · premiums"]
    CORE --> SENS["Sensitivity<br/>health tiers · delay · rate shock"]
    SENS --> VAL["Validation<br/>400 + field errors"]
    VAL --> STORE["Saved scenarios<br/>in-memory via REST"]
```

![Architecture diagram](docs/architecture.svg)

## API

| Method | Route | Purpose |
|---|---|---|
| GET | `/` | Accessible demo page |
| GET | `/api/defaults` | Default sample plan |
| POST | `/api/analyze` | `{ analysis, sensitivity }` for a plan (400 + field errors on invalid input) |
| GET | `/api/scenarios` | List saved scenarios |
| POST | `/api/scenarios` | Save a scenario (`{ name, plan }`) |
| DELETE | `/api/scenarios/:id` | Delete a saved scenario |

## Run it

```bash
npm start   # http://localhost:3036 (PORT env var overrides)
npm test    # 16 tests, Node's built-in runner, no install needed
```

Open http://localhost:3036 to use the clickable demo interface. Try it: `POST /api/analyze` with `{}` for the default; set `healthTier` to `"tobacco"` and watch the ladder premium jump to $4,116/yr; set `age` to `40` and watch delaying cost $1,029/yr more; set `incomeYears` to `20` and watch today's need rise to $2,320,000.

## Key ideas

- **Need is a curve, not a number.** Mortgage, income years, debts, and college all expire on their own schedules; the planner prices the curve at years 0/10/20 instead of freezing today's need for 30 years.
- **Rungs are differences.** The 30-year rung is the year-20 need, the 20-year rung is need(10) − need(20), the 10-year rung is need(0) − need(10) — so cover steps down exactly as need does.
- **Shorter terms are cheaper per $1,000.** Most of the need only exists for the first decade, so buying it as 10-year cover instead of 30-year cover is where the 71% saving comes from.
- **Honest mid-window surplus.** Need falls continuously but rungs step at decades, so between checkpoints the ladder over-covers (e.g. year 15) — shown in the timeline rather than hidden.
- **Integer cents everywhere**, each premium rounded once, so totals always reconcile.

## Contact

Venkata Lakshmi Kothapalli — vlakshmik1106@gmail.com — https://venkata-lakshmi-kothapalli.netlify.app/
