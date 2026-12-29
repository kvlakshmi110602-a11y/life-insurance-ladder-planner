"use strict";
/**
 * Life Insurance Ladder Planner — pure core.
 * Coverage need falls over time (mortgage amortizes, income years run out,
 * college gets paid), so one big 30-year policy over-insures the later years.
 * Laddering stacks 10/20/30-year term policies whose amounts step down as
 * each rung expires. Sample data and illustrative rates only — not a quote
 * from any insurer and not insurance advice. All money is integer cents.
 */

const ROUND_UP_CENTS = 2500000; // round each rung up to nearest $25,000
// Illustrative annual premium per $1,000 of cover, age 30-39, preferred.
const BASE_RATE_PER_1000_CENTS = { 10: 60, 20: 95, 30: 150 };
const HEALTH_MULTIPLIER = { preferred: 1, standard: 1.6, tobacco: 2.8 };

const DEFAULT_PLAN = {
  age: 35,
  annualIncomeCents: 12000000, // $120,000
  incomeReplacementPct: 80,
  incomeYears: 15,
  mortgageBalanceCents: 32000000, // $320,000
  mortgageYearsRemaining: 25,
  mortgageRatePct: 6,
  otherDebtsCents: 1500000, // $15,000, assumed cleared linearly over 5 years
  collegeGoalCents: 12000000, // $120,000
  collegeStartYears: 12, // then paid down linearly over 4 years
  finalExpensesCents: 2500000, // $25,000
  existingCoverageCents: 5000000, // $50,000 employer cover, assumed kept
  liquidSavingsCents: 3000000, // $30,000 offset
  healthTier: "preferred",
};

function ageFactor(age) {
  if (age < 30) return 0.8;
  if (age < 40) return 1;
  if (age < 50) return 1.7;
  if (age < 60) return 3.2;
  return 6;
}

function validate(plan) {
  const p = { ...DEFAULT_PLAN, ...(plan || {}) };
  const errors = {};
  const num = (key, min, max) => {
    if (typeof p[key] !== "number" || !Number.isFinite(p[key]) || p[key] < min || p[key] > max)
      errors[key] = `must be a number between ${min} and ${max}`;
  };
  num("age", 18, 75);
  num("annualIncomeCents", 0, 1000000000);
  num("incomeReplacementPct", 0, 100);
  num("incomeYears", 0, 40);
  num("mortgageBalanceCents", 0, 500000000);
  num("mortgageYearsRemaining", 0, 40);
  num("mortgageRatePct", 0, 25);
  num("otherDebtsCents", 0, 100000000);
  num("collegeGoalCents", 0, 200000000);
  num("collegeStartYears", 0, 30);
  num("finalExpensesCents", 0, 50000000);
  num("existingCoverageCents", 0, 500000000);
  num("liquidSavingsCents", 0, 500000000);
  if (!HEALTH_MULTIPLIER[p.healthTier]) errors.healthTier = "must be preferred, standard, or tobacco";
  if (Object.keys(errors).length) {
    const err = new Error("Validation failed");
    err.errors = errors;
    throw err;
  }
  return p;
}

/** Mortgage balance after `years`, amortizing monthly at the sample rate. */
function mortgageBalanceAt(p, years) {
  if (p.mortgageBalanceCents <= 0 || p.mortgageYearsRemaining <= 0) return 0;
  if (years >= p.mortgageYearsRemaining) return 0;
  const r = p.mortgageRatePct / 100 / 12;
  const n = p.mortgageYearsRemaining * 12;
  const k = Math.round(years * 12);
  if (r === 0) return Math.round(p.mortgageBalanceCents * (1 - k / n));
  const growth = Math.pow(1 + r, k);
  const paymentFactor = (Math.pow(1 + r, n) - growth) / (Math.pow(1 + r, n) - 1);
  return Math.round(p.mortgageBalanceCents * paymentFactor);
}

/** Itemized coverage need if death occurred `years` from now. */
function needAt(p, years) {
  const mortgageCents = mortgageBalanceAt(p, years);
  const incomeYearsLeft = Math.max(p.incomeYears - years, 0);
  const incomeCents = Math.round(
    (p.annualIncomeCents * p.incomeReplacementPct) / 100 * incomeYearsLeft
  );
  const debtsCents = Math.round(p.otherDebtsCents * Math.max(1 - years / 5, 0));
  let collegeCents;
  if (years <= p.collegeStartYears) collegeCents = p.collegeGoalCents;
  else collegeCents = Math.round(p.collegeGoalCents * Math.max(1 - (years - p.collegeStartYears) / 4, 0));
  const grossCents = mortgageCents + incomeCents + debtsCents + collegeCents + p.finalExpensesCents;
  const offsetCents = p.existingCoverageCents + p.liquidSavingsCents;
  return {
    years,
    mortgageCents,
    incomeCents,
    debtsCents,
    collegeCents,
    finalExpensesCents: p.finalExpensesCents,
    grossCents,
    offsetCents,
    needCents: Math.max(grossCents - offsetCents, 0),
  };
}

function roundUp(cents) {
  return cents <= 0 ? 0 : Math.ceil(cents / ROUND_UP_CENTS) * ROUND_UP_CENTS;
}

/** Annual premium for one rung, exact integer cents. */
function premiumFor(p, termYears, amountCents, rateShockPct = 0) {
  if (amountCents <= 0) return 0;
  const rate =
    BASE_RATE_PER_1000_CENTS[termYears] *
    ageFactor(p.age) *
    HEALTH_MULTIPLIER[p.healthTier] *
    (1 + rateShockPct / 100);
  return Math.round((amountCents / 100000) * rate); // amount in $1,000s (100000 cents)
}

function buildLadder(p, rateShockPct = 0) {
  const need0 = needAt(p, 0).needCents;
  const need10 = needAt(p, 10).needCents;
  const need20 = needAt(p, 20).needCents;
  // Coverage in years 20-30 only needs the 30-year rung, years 10-20 the
  // 20+30 rungs, years 0-10 all three. Differences size each rung.
  const raw = [
    { termYears: 10, rawCents: Math.max(need0 - need10, 0) },
    { termYears: 20, rawCents: Math.max(need10 - need20, 0) },
    { termYears: 30, rawCents: need20 },
  ];
  const rungs = raw.map((r) => {
    const amountCents = roundUp(r.rawCents);
    const annualPremiumCents = premiumFor(p, r.termYears, amountCents, rateShockPct);
    return {
      ...r,
      amountCents,
      annualPremiumCents,
      monthlyPremiumCents: Math.round(annualPremiumCents / 12),
      totalPremiumsCents: annualPremiumCents * r.termYears,
      expiresAtAge: p.age + r.termYears,
    };
  });
  return { need0, need10, need20, rungs };
}

function coverageAt(rungs, years) {
  return rungs.filter((r) => years < r.termYears).reduce((s, r) => s + r.amountCents, 0);
}

function analyze(plan) {
  const p = validate(plan);
  const { need0, need10, need20, rungs } = buildLadder(p);
  const ladderInitialCoverCents = rungs.reduce((s, r) => s + r.amountCents, 0);
  const ladderAnnualPremiumCents = rungs.reduce((s, r) => s + r.annualPremiumCents, 0);
  const ladderTotalPremiumsCents = rungs.reduce((s, r) => s + r.totalPremiumsCents, 0);

  // The alternative most people buy: one 30-year policy for today's need.
  const singleAmountCents = roundUp(need0);
  const singleAnnualPremiumCents = premiumFor(p, 30, singleAmountCents);
  const singleTotalPremiumsCents = singleAnnualPremiumCents * 30;

  const timeline = [0, 5, 10, 15, 20, 25, 30].map((years) => {
    const need = needAt(p, years);
    const ladderCoverCents = coverageAt(rungs, years);
    const singleCoverCents = years < 30 ? singleAmountCents : 0;
    return {
      years,
      age: p.age + years,
      needCents: need.needCents,
      ladderCoverCents,
      ladderGapCents: Math.max(need.needCents - ladderCoverCents, 0),
      ladderSurplusCents: Math.max(ladderCoverCents - need.needCents, 0),
      singleCoverCents,
      singleSurplusCents: Math.max(singleCoverCents - need.needCents, 0),
    };
  });

  const premiumPctOfIncome =
    p.annualIncomeCents > 0 ? (ladderAnnualPremiumCents / p.annualIncomeCents) * 100 : 0;

  // Explainable score: adequacy now 40, adequacy at year 10 25, at year 20
  // 20, affordability 15. Weights sum to 100.
  const adequacy = (need, cover) => (need <= 0 ? 1 : Math.min(cover / need, 1));
  const scoreParts = [
    { label: "Coverage adequacy today", weight: 40, earned: Math.round(40 * adequacy(need0, coverageAt(rungs, 0))) },
    { label: "Coverage adequacy at year 10", weight: 25, earned: Math.round(25 * adequacy(need10, coverageAt(rungs, 10))) },
    { label: "Coverage adequacy at year 20", weight: 20, earned: Math.round(20 * adequacy(need20, coverageAt(rungs, 20))) },
    {
      label: "Affordability (premium vs income)",
      weight: 15,
      earned: premiumPctOfIncome <= 1 ? 15 : premiumPctOfIncome <= 2 ? 10 : premiumPctOfIncome <= 3 ? 5 : 0,
    },
  ];
  const score = scoreParts.reduce((s, x) => s + x.earned, 0);
  const band = score >= 90 ? "well matched" : score >= 70 ? "mostly matched" : score >= 50 ? "gaps" : "under-covered";

  const warnings = [];
  if (need0 <= 0) warnings.push("No coverage need today: existing cover plus savings already exceed the itemized need.");
  if (rungs.some((r) => r.amountCents === 0 && need0 > 0))
    warnings.push("One rung sizes to $0 because the need falls away before that term starts — that is the ladder working, not an error.");
  if (p.healthTier === "tobacco")
    warnings.push("Tobacco pricing is 2.8x preferred in this sample model; quitting and re-qualifying is the biggest premium lever.");
  if (premiumPctOfIncome > 2)
    warnings.push("Ladder premium exceeds 2% of income; shortening income years or the replacement percentage is the usual trade-off.");
  if (p.mortgageYearsRemaining > 30)
    warnings.push("Mortgage runs past the longest rung; a residual balance would remain uncovered after year 30.");
  if (p.age + 30 > 70)
    warnings.push("The 30-year rung would run past age 70, where sample term pricing rises steeply in reality.");

  const actions = [];
  if (need0 > 0) {
    actions.push(
      `Buy the ladder, not one big policy: same cover today, ${Math.round(((singleTotalPremiumsCents - ladderTotalPremiumsCents) / Math.max(singleTotalPremiumsCents, 1)) * 100)}% less in total sample premiums over 30 years.`
    );
    actions.push("Re-check the ladder at each rung expiry (ages " + rungs.map((r) => r.expiresAtAge).join(", ") + ") instead of renewing automatically.");
  }
  if (p.existingCoverageCents > 0)
    actions.push("Employer cover is counted as an offset but usually ends with the job — treat it as a bonus, not the foundation.");
  actions.push("Sample rates only: get real quotes before buying, and re-run this with the quoted health class.");

  return {
    plan: p,
    needToday: needAt(p, 0),
    needAt10Cents: need10,
    needAt20Cents: need20,
    rungs,
    ladderInitialCoverCents,
    ladderAnnualPremiumCents,
    ladderMonthlyPremiumCents: Math.round(ladderAnnualPremiumCents / 12),
    ladderTotalPremiumsCents,
    single: {
      amountCents: singleAmountCents,
      annualPremiumCents: singleAnnualPremiumCents,
      monthlyPremiumCents: Math.round(singleAnnualPremiumCents / 12),
      totalPremiumsCents: singleTotalPremiumsCents,
    },
    savingsVsSingleCents: singleTotalPremiumsCents - ladderTotalPremiumsCents,
    savingsVsSinglePct:
      singleTotalPremiumsCents > 0
        ? Math.round(((singleTotalPremiumsCents - ladderTotalPremiumsCents) / singleTotalPremiumsCents) * 1000) / 10
        : 0,
    annualSavingsTodayCents: singleAnnualPremiumCents - ladderAnnualPremiumCents,
    timeline,
    premiumPctOfIncome: Math.round(premiumPctOfIncome * 100) / 100,
    score,
    scoreParts,
    band,
    warnings,
    actions,
  };
}

function sensitivity(plan) {
  const p = validate(plan);
  const base = analyze(p);
  const healthTiers = Object.keys(HEALTH_MULTIPLIER).map((tier) => {
    const a = analyze({ ...p, healthTier: tier });
    return {
      healthTier: tier,
      ladderAnnualPremiumCents: a.ladderAnnualPremiumCents,
      ladderTotalPremiumsCents: a.ladderTotalPremiumsCents,
      isCurrent: tier === p.healthTier,
    };
  });
  const incomeYearsOptions = [10, 15, 20].map((years) => {
    const a = analyze({ ...p, incomeYears: years });
    return {
      incomeYears: years,
      needTodayCents: a.needToday.needCents,
      ladderAnnualPremiumCents: a.ladderAnnualPremiumCents,
      isCurrent: years === p.incomeYears,
    };
  });
  const delayed = analyze({ ...p, age: Math.min(p.age + 5, 75) });
  const shocked = buildLadder(p, 25);
  return {
    healthTiers,
    incomeYearsOptions,
    delayFiveYears: {
      age: Math.min(p.age + 5, 75),
      ladderAnnualPremiumCents: delayed.ladderAnnualPremiumCents,
      extraAnnualCents: delayed.ladderAnnualPremiumCents - base.ladderAnnualPremiumCents,
    },
    rateShock25Pct: {
      ladderAnnualPremiumCents: shocked.rungs.reduce((s, r) => s + r.annualPremiumCents, 0),
    },
  };
}

function createStore() {
  let nextId = 1;
  const items = [];
  return {
    list: () => items.slice(),
    add(name, plan) {
      const p = validate(plan);
      const item = { id: nextId++, name: String(name || `Scenario ${nextId}`), plan: p, analysis: analyze(p) };
      items.push(item);
      return item;
    },
    remove(id) {
      const i = items.findIndex((x) => x.id === Number(id));
      if (i < 0) return false;
      items.splice(i, 1);
      return true;
    },
  };
}

module.exports = {
  DEFAULT_PLAN,
  BASE_RATE_PER_1000_CENTS,
  HEALTH_MULTIPLIER,
  validate,
  mortgageBalanceAt,
  needAt,
  roundUp,
  premiumFor,
  buildLadder,
  coverageAt,
  analyze,
  sensitivity,
  createStore,
};
