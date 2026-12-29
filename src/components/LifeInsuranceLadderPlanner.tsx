import React, { useEffect, useState } from "react";
import type { LadderAnalysis, LadderPlan } from "../types";

const money = (cents: number) => "$" + Math.round(cents / 100).toLocaleString("en-US");

const DEFAULT_PLAN: LadderPlan = {
  age: 35,
  annualIncomeCents: 12000000,
  incomeReplacementPct: 80,
  incomeYears: 15,
  mortgageBalanceCents: 32000000,
  mortgageYearsRemaining: 25,
  mortgageRatePct: 6,
  otherDebtsCents: 1500000,
  collegeGoalCents: 12000000,
  collegeStartYears: 12,
  finalExpensesCents: 2500000,
  existingCoverageCents: 5000000,
  liquidSavingsCents: 3000000,
  healthTier: "preferred",
};

/**
 * Accessible ladder planner. All math lives in lib/ladder.js behind the
 * Node REST API, so this UI, the demo page, and the tests never disagree.
 */
export function LifeInsuranceLadderPlanner() {
  const [plan, setPlan] = useState<LadderPlan>(DEFAULT_PLAN);
  const [analysis, setAnalysis] = useState<LadderAnalysis | null>(null);
  const [error, setError] = useState<string>("");

  async function analyze(next: LadderPlan) {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    const data = await res.json();
    if (!res.ok) {
      setError("Please check your inputs: " + JSON.stringify(data.fields || data.error));
      return;
    }
    setError("");
    setAnalysis(data.analysis as LadderAnalysis);
  }

  useEffect(() => {
    analyze(DEFAULT_PLAN);
  }, []);

  const dollars = (label: string, key: keyof LadderPlan) => (
    <label>
      {label} ($)
      <input
        type="number"
        min={0}
        step={1000}
        value={Number(plan[key]) / 100}
        onChange={(e) => setPlan({ ...plan, [key]: Math.round(Number(e.target.value) * 100) })}
      />
    </label>
  );

  return (
    <main>
      <h1>Life Insurance Ladder Planner</h1>
      <p>
        Coverage need falls every year. Stack 10/20/30-year term rungs that step
        down with it, instead of one big 30-year policy. Sample data only — not
        a quote and not insurance advice.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          analyze(plan);
        }}
      >
        <fieldset>
          <legend>About you</legend>
          <label>
            Age
            <input
              type="number"
              min={18}
              max={75}
              value={plan.age}
              onChange={(e) => setPlan({ ...plan, age: Number(e.target.value) })}
            />
          </label>
          {dollars("Annual income", "annualIncomeCents")}
          <label>
            Health tier
            <select
              value={plan.healthTier}
              onChange={(e) => setPlan({ ...plan, healthTier: e.target.value as LadderPlan["healthTier"] })}
            >
              <option value="preferred">Preferred</option>
              <option value="standard">Standard</option>
              <option value="tobacco">Tobacco</option>
            </select>
          </label>
        </fieldset>
        <fieldset>
          <legend>What the cover must pay for</legend>
          {dollars("Mortgage balance", "mortgageBalanceCents")}
          {dollars("College goal", "collegeGoalCents")}
          {dollars("Existing coverage", "existingCoverageCents")}
          {dollars("Liquid savings", "liquidSavingsCents")}
        </fieldset>
        <button type="submit">Build my ladder</button>
      </form>

      <section aria-live="polite">
        {error && <p role="alert">{error}</p>}
        {analysis && (
          <>
            <p>
              <strong>
                Score {analysis.score}/100 — {analysis.band}
              </strong>
            </p>
            <p>
              Need today {money(analysis.needToday.needCents)}, falling to{" "}
              {money(analysis.needAt10Cents)} at year 10 and {money(analysis.needAt20Cents)} at
              year 20. Ladder {money(analysis.ladderAnnualPremiumCents)}/yr vs single policy{" "}
              {money(analysis.single.annualPremiumCents)}/yr — laddering saves{" "}
              {money(analysis.savingsVsSingleCents)} ({analysis.savingsVsSinglePct}%) in total
              sample premiums.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Rung</th>
                  <th>Amount</th>
                  <th>Premium</th>
                  <th>Expires</th>
                </tr>
              </thead>
              <tbody>
                {analysis.rungs.map((r) => (
                  <tr key={r.termYears}>
                    <td>{r.termYears}-year term</td>
                    <td>{money(r.amountCents)}</td>
                    <td>{money(r.annualPremiumCents)}/yr</td>
                    <td>age {r.expiresAtAge}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Need</th>
                  <th>Ladder cover</th>
                  <th>Single-policy cover</th>
                </tr>
              </thead>
              <tbody>
                {analysis.timeline.map((t) => (
                  <tr key={t.years}>
                    <td>
                      Year {t.years} (age {t.age})
                    </td>
                    <td>{money(t.needCents)}</td>
                    <td>{money(t.ladderCoverCents)}</td>
                    <td>{money(t.singleCoverCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul>
              {analysis.actions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </>
        )}
      </section>
      <p>Built by Venkata Lakshmi Kothapalli, Full Stack Developer (United States) — vlakshmik1106@gmail.com</p>
    </main>
  );
}
