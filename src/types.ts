export type HealthTier = "preferred" | "standard" | "tobacco";

export interface LadderPlan {
  age: number;
  annualIncomeCents: number;
  incomeReplacementPct: number;
  incomeYears: number;
  mortgageBalanceCents: number;
  mortgageYearsRemaining: number;
  mortgageRatePct: number;
  otherDebtsCents: number;
  collegeGoalCents: number;
  collegeStartYears: number;
  finalExpensesCents: number;
  existingCoverageCents: number;
  liquidSavingsCents: number;
  healthTier: HealthTier;
}

export interface Rung {
  termYears: 10 | 20 | 30;
  rawCents: number;
  amountCents: number;
  annualPremiumCents: number;
  monthlyPremiumCents: number;
  totalPremiumsCents: number;
  expiresAtAge: number;
}

export interface TimelineRow {
  years: number;
  age: number;
  needCents: number;
  ladderCoverCents: number;
  ladderGapCents: number;
  ladderSurplusCents: number;
  singleCoverCents: number;
  singleSurplusCents: number;
}

export interface LadderAnalysis {
  plan: LadderPlan;
  needToday: { needCents: number; grossCents: number; offsetCents: number };
  needAt10Cents: number;
  needAt20Cents: number;
  rungs: Rung[];
  ladderAnnualPremiumCents: number;
  ladderMonthlyPremiumCents: number;
  ladderTotalPremiumsCents: number;
  single: { amountCents: number; annualPremiumCents: number; totalPremiumsCents: number };
  savingsVsSingleCents: number;
  savingsVsSinglePct: number;
  timeline: TimelineRow[];
  score: number;
  band: string;
  warnings: string[];
  actions: string[];
}
