## Summary
<!-- What changed and why, in two or three sentences. Ticket or flow reference (e.g. F2, LND-BKG-001). -->

## Change
- OpenSpec change: `openspec/changes/archive/<date>-<id>/`
- Specs touched: `openspec/specs/<capability>/spec.md`
- Proposal verifier verdict: APPROVE / ESCALATE resolved by John on <date>

## Verification
- Automated: `pnpm test` - <N> unit, <N> e2e passed
- `/spec-review`: Clean
- `/code-review`: Clean
- Manual: Scenarios walked in the app
  - [ ] <Scenario name>
- Not verified, and why:

## ADR violations
None.
<!-- Or, per violation: ADR-00N Rn - what was violated - why - follow-up. -->

## Checklist
- [ ] Money stays integer centavos (ADR-001)
- [ ] Role, maker-checker and authority checks are in the API
- [ ] Every state change writes a case activity row
- [ ] Migration added for any schema change
- [ ] Row added to `docs/ai-evidence-log.md`
- [ ] Synthetic data only, plain hyphens only
