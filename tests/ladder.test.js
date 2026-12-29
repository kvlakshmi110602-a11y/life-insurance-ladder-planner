"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  DEFAULT_PLAN, validate, mortgageBalanceAt, needAt, roundUp, premiumFor,
  buildLadder, coverageAt, analyze, sensitivity, createStore,
} = require("../lib/ladder");

test("default need today is itemized and exact", () => {
  const n = needAt(DEFAULT_PLAN, 0);
  assert.equal(n.mortgageCents, 32000000);
  assert.equal(n.incomeCents, 144000000); // 80% of $120k x 15 years
  assert.equal(n.grossCents, 192000000);
  assert.equal(n.offsetCents, 8000000);
  assert.equal(n.needCents, 184000000);
});

test("need falls as mortgage, income years and college run out", () => {
  const a = analyze({});
  assert.equal(a.needAt10Cents, 78932634); // $789,326.34 exact from amortization
  assert.ok(a.needAt20Cents < 6000000);
  assert.ok(a.needAt10Cents < a.needToday.needCents);
});

test("mortgage amortizes to zero at term and linearly at 0% rate", () => {
  assert.equal(mortgageBalanceAt(DEFAULT_PLAN, 25), 0);
  assert.equal(mortgageBalanceAt(DEFAULT_PLAN, 30), 0);
  const flat = { ...DEFAULT_PLAN, mortgageRatePct: 0 };
  assert.equal(mortgageBalanceAt(flat, 12.5), 16000000);
  assert.ok(mortgageBalanceAt(DEFAULT_PLAN, 10) > mortgageBalanceAt(flat, 10) * 0.9);
});

test("college need holds until start then pays down over 4 years", () => {
  assert.equal(needAt(DEFAULT_PLAN, 12).collegeCents, 12000000);
  assert.equal(needAt(DEFAULT_PLAN, 14).collegeCents, 6000000);
  assert.equal(needAt(DEFAULT_PLAN, 16).collegeCents, 0);
});

test("debts clear linearly over 5 years", () => {
  assert.equal(needAt(DEFAULT_PLAN, 0).debtsCents, 1500000);
  assert.equal(needAt(DEFAULT_PLAN, 2.5).debtsCents, 750000);
  assert.equal(needAt(DEFAULT_PLAN, 5).debtsCents, 0);
});

test("rungs are sized from need differences and rounded up to $25k", () => {
  const a = analyze({});
  assert.deepEqual(a.rungs.map((r) => r.amountCents), [107500000, 75000000, 7500000]);
  for (const r of a.rungs) assert.equal(r.amountCents % 2500000, 0);
  assert.equal(roundUp(1), 2500000);
  assert.equal(roundUp(0), 0);
});

test("ladder covers the need at years 0, 10 and 20 with no gap", () => {
  const a = analyze({});
  for (const row of a.timeline) assert.equal(row.ladderGapCents, 0);
  assert.equal(coverageAt(a.rungs, 0), 190000000);
  assert.equal(coverageAt(a.rungs, 10), 82500000);
  assert.equal(coverageAt(a.rungs, 20), 7500000);
  assert.equal(coverageAt(a.rungs, 30), 0);
});

test("single 30-year policy hugely over-insures later years", () => {
  const a = analyze({});
  const y20 = a.timeline.find((t) => t.years === 20);
  assert.ok(y20.singleSurplusCents > 170000000); // >$1.7M surplus at year 20
  assert.ok(y20.ladderSurplusCents < 5000000);
});

test("ladder saves 71.1% of total sample premiums vs single policy", () => {
  const a = analyze({});
  assert.equal(a.ladderAnnualPremiumCents, 147000);
  assert.equal(a.ladderTotalPremiumsCents, 2407500);
  assert.equal(a.single.amountCents, 185000000);
  assert.equal(a.single.annualPremiumCents, 277500);
  assert.equal(a.single.totalPremiumsCents, 8325000);
  assert.equal(a.savingsVsSingleCents, 5917500);
  assert.equal(a.savingsVsSinglePct, 71.1);
  assert.equal(a.annualSavingsTodayCents, 130500);
});

test("premium rates rise with term, age band and health tier", () => {
  const amt = 100000000; // $1M
  assert.ok(premiumFor(DEFAULT_PLAN, 30, amt) > premiumFor(DEFAULT_PLAN, 20, amt));
  assert.ok(premiumFor(DEFAULT_PLAN, 20, amt) > premiumFor(DEFAULT_PLAN, 10, amt));
  assert.equal(premiumFor({ ...DEFAULT_PLAN, healthTier: "tobacco" }, 20, amt),
    Math.round(premiumFor(DEFAULT_PLAN, 20, amt) * 2.8));
  assert.ok(premiumFor({ ...DEFAULT_PLAN, age: 45 }, 20, amt) > premiumFor(DEFAULT_PLAN, 20, amt));
  assert.equal(premiumFor(DEFAULT_PLAN, 20, 0), 0);
});

test("score is explainable, weights sum to 100, default is 95", () => {
  const a = analyze({});
  assert.equal(a.scoreParts.reduce((s, x) => s + x.weight, 0), 100);
  assert.equal(a.scoreParts.reduce((s, x) => s + x.earned, 0), a.score);
  assert.equal(a.score, 95);
  assert.equal(a.band, "well matched");
  assert.equal(a.premiumPctOfIncome, 1.23);
});

test("rung expiry ages follow the plan age", () => {
  const a = analyze({});
  assert.deepEqual(a.rungs.map((r) => r.expiresAtAge), [45, 55, 65]);
});

test("no-need plan sizes every rung to zero and warns", () => {
  const a = analyze({ existingCoverageCents: 500000000, liquidSavingsCents: 0 });
  assert.equal(a.needToday.needCents, 0);
  assert.ok(a.rungs.every((r) => r.amountCents === 0));
  assert.equal(a.ladderAnnualPremiumCents, 0);
  assert.ok(a.warnings.some((w) => w.includes("No coverage need")));
});

test("sensitivity reprices health tiers, income years, delay and rate shock", () => {
  const s = sensitivity({});
  assert.equal(s.healthTiers.find((h) => h.isCurrent).healthTier, "preferred");
  assert.equal(s.healthTiers.find((h) => h.healthTier === "tobacco").ladderAnnualPremiumCents, 411600);
  assert.equal(s.incomeYearsOptions.find((o) => o.incomeYears === 20).needTodayCents, 232000000);
  assert.equal(s.delayFiveYears.age, 40);
  assert.equal(s.delayFiveYears.extraAnnualCents, 102900);
  assert.ok(s.rateShock25Pct.ladderAnnualPremiumCents > 147000);
});

test("validation rejects bad fields with field errors", () => {
  assert.throws(() => validate({ age: 12 }), (e) => Boolean(e.errors.age));
  assert.throws(() => validate({ healthTier: "gold" }), (e) => Boolean(e.errors.healthTier));
  assert.throws(() => analyze({ incomeReplacementPct: 140 }), (e) => Boolean(e.errors.incomeReplacementPct));
});

test("scenario store adds, lists and deletes with analysis attached", () => {
  const store = createStore();
  const item = store.add("Default", {});
  assert.equal(item.analysis.score, 95);
  assert.equal(store.list().length, 1);
  assert.equal(store.remove(item.id), true);
  assert.equal(store.remove(item.id), false);
  assert.equal(store.list().length, 0);
});
