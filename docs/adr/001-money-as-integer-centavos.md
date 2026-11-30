# ADR-001: Money as integer centavos

Status: Accepted, 28 Nov 2026 (decision recorded in `docs/build-plan.md` section 5; written up as an ADR the same day)
Amended 28 Nov 2026 (ADR-002 restructure): paths only. R4's single home of rounding moved from
`apps/api/src/common/money.ts` to `packages/shared/src/money.ts`; R2's display formatting moved from
`apps/web/lib/format.ts` to `packages/ui/src/format.ts`. No rule changed.
Amended 28 Nov 2026 (change `adopt-reference-stack`): adds R7, the decimal.js alternative and why it was rejected.
No existing rule changed.
Amended 28 Nov 2026 (change `narrow-to-required-slice`): R3a (annual rate for amortizing home loans) removed with
flow F5; only add-on monthly rates remain (R3). No other rule changed.
Amended 30 Nov 2026 (change `restore-full-scope`, John's decision to restore flow F5): R3a is restored with the home
loan, and R4 gains the amortizing schedule rule. Add-on loans keep R3 and R4 exactly as before.

## Context
Loan amounts, interest, installments, authority limits and disbursements must reconcile to the centavo. Floating point
cannot represent most decimal amounts exactly, so sums drift (for example a 24-row schedule that does not add back to the
principal). JSON numbers, Postgres `numeric` and JavaScript `number` each round differently, and a mix of them across the
API, database, core banking simulator and web UI is the usual source of off-by-one-centavo bugs. Reviewers keep asking
which representation and which rounding rule is correct, so it needs one written answer.

## Decision
- **R1.** Every money value is an integer number of centavos (PHP 1.00 = 100), in the database (`bigint` column with
  `bigintToNumber` transformer), in API requests and responses, and in all arithmetic. Field names end in `Centavos`.
- **R2.** No floating-point arithmetic on money. Pesos are converted to centavos only at the edge (`pesos()` in seeds and
  tests, form parsing in the web apps), and centavos to text only for display (`formatPhp` in the API, `packages/ui/src/format.ts`).
- **R3.** Rates are integer basis points per month (`rateBpMonthly`, 120 = 1.20%). Percentages used in rules are compared in
  integer permille, never as decimals.
- **R3a.** (Restored 30 Nov 2026.) Amortizing products (the secured home loan, flow F5) use an integer annual rate in
  basis points a year (`annualRateBp`, 800 = 8.00%), because most annual rates are not a whole number of monthly basis
  points. A loan account on an amortizing product stores the annual rate only, never a monthly rate, and requests to
  core state the pricing method.
- **R4.** All rounding of money lives in `packages/shared/src/money.ts`, with tests in `money.spec.ts`. Add-on interest is
  `round_half_up(principal * rate_bp * tenor / 10_000)` in integers. Installments use `floor` for every row but the last,
  which takes the remainder, so the schedule sums exactly to principal and to interest.
  Amortizing schedules (amended 30 Nov 2026): each month's interest is `round_half_up(balance * annualRateBp / 120_000)`
  on the declining balance; the installment is the smallest whole-centavo payment whose last installment is not larger
  than it; the last row takes the remaining balance. The schedule reconciles exactly to principal plus interest. Pinned
  example: PHP 4,500,000 over 180 months at 800 bp a year gives 180 rows, first interest PHP 30,000.00 and an
  installment of PHP 43,004.35.
- **R5.** A bigint value outside `Number.MAX_SAFE_INTEGER` is an error, never silently converted.
- **R6.** Any schedule received from core banking is accepted only if it reconciles exactly to the approved principal and
  the stated total interest (`SCHEDULE_MISMATCH` otherwise).
- **R7.** (Amendment, 28 Nov 2026.) No decimal library for money, including `decimal.js` from the participant guide
  reference stack. Considered and rejected by John on 28 Nov 2026: every amount is integer centavos (R1) and every rate
  is integer basis points (R3, R3a), so the only non-integer step is rounding, which already lives in one tested place
  (R4). A decimal type would add a second money representation to keep in sync with the `bigint` columns and JSON
  numbers, and a second rounding surface to test. The challenge brief allows "integer centavos or an appropriate decimal
  type". Recorded as a deliberate deviation from the reference stack in ADR-003 R2.

## Consequences
- Easier: exact reconciliation, deterministic decision replay, simple equality checks in tests (2,000 random schedule cases).
- Easier: one place to read and test rounding.
- Harder: every UI input and display needs conversion; forgetting it shows amounts 100x off, which is loud but must be tested.
- Harder: the `number` type in TypeScript does not stop someone writing `amount * 0.012`; reviews (`/code-review`) and
  tests must catch it.
- Limit: `number` is safe up to about PHP 90 trillion, far above the largest product maximum (home loan, PHP 15,000,000).
  A product with larger values would need `bigint` in code (R5 makes that failure visible).
- Harder (R3a): two pricing methods means two schedule builders to test; both live in `money.ts` and both must reconcile.
