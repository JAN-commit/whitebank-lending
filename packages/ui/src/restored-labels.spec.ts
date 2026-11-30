import { describe, expect, it } from 'vitest';
import {
  CHANNEL_LABEL, DECISION_REASON_LABEL, overrideReasonLabel, RESTORED_ACTIVITY_LABEL, ROLE_LABEL, AML_STATUS_LABEL, AUTOMATION_MODE_LABEL,
  COMMITTEE_VOTE_LABEL, INCOME_CHOICE_LABEL, RULE_SET_STATUS_LABEL, RESTRUCTURE_STATUS_LABEL, WRITE_OFF_STATUS_LABEL, COLLECTION_STATUS_LABEL,
  asSentence, ltvWarning, STAGE_INDEX, statusBesideStage, intakeFlagNotice, pricingPhrase, rateLabelOf, rateOf, scheduleWordsOf,
} from './format';

describe('found in the 1 Dec manual walk (tasks 28.4, 28.5)', () => {
  it('a home loan estimate is priced at its fixed annual rate, a personal loan at grade C', () => {
    expect(pricingPhrase({ secured: true, annualRateBp: 800 })).toBe('at 8.00% a year fixed');
    expect(pricingPhrase({ secured: false })).toBe('at grade C pricing');
    expect(pricingPhrase(null)).toBe('at grade C pricing');
  });
  it('an intake draft shows its document reader flags with the file name', () => {
    const src = { fileName: 'cordillera-foods-hr-loan-requests-nov2026.xlsx (row 4)', flags: ['Government ID number missing'] };
    expect(intakeFlagNotice({ status: 'DRAFT', intakeSource: src })).toEqual({ title: 'Flagged by the document reader: cordillera-foods-hr-loan-requests-nov2026.xlsx (row 4)', text: 'Government ID number missing' });
    expect(intakeFlagNotice({ status: 'DRAFT', intakeSource: { fileName: 'x.xlsx', flags: [] } })).toBeNull();
    expect(intakeFlagNotice({ status: 'DRAFT', intakeSource: null })).toBeNull();
  });
  it('the Booking tab calls a home loan amortizing, not add-on (found in the video dry run)', () => {
    expect(scheduleWordsOf({ rateBpAnnual: 800 }).interest).toBe('Total interest (amortizing)');
    expect(scheduleWordsOf({ rateBpAnnual: 800 }).method).toMatch(/remaining balance/);
    expect(scheduleWordsOf({ rateBpMonthly: 120 }).interest).toBe('Total interest (add-on)');
    expect(scheduleWordsOf({ rateBpMonthly: 120 }).method).toMatch(/principal x monthly rate x months/);
  });
  it('a booking error is joined to the next sentence with one period (found in the video dry run: "timeout).. Safe")', () => {
    expect(asSentence('Core banking took too long to respond after creating the loan (simulated timeout).')).toBe('Core banking took too long to respond after creating the loan (simulated timeout).');
    expect(asSentence('Core banking is down')).toBe('Core banking is down.');
    expect(asSentence(null)).toBe('');
  });
  it('a draft header shows "Draft" once, other statuses keep their label beside the stage (found in the video dry run)', () => {
    expect(statusBesideStage('DRAFT')).toBeNull();
    expect(statusBesideStage('REFERRED')).toBe('Referred');
    expect(STAGE_INDEX.DRAFT).toBe(-1);
    expect(STAGE_INDEX.SUBMITTED).toBe(1);
  });
  it('the recommend form warns when the appraisal put the LTV above the limit (found in the video dry run)', () => {
    expect(ltvWarning({ ltvPermille: 804, ltvLimitPct: 80 })).toMatch(/80\.4%, above the 80% limit/);
    expect(ltvWarning({ ltvPermille: 786, ltvLimitPct: 80 })).toBeNull();
    expect(ltvWarning({ ltvPermille: 800, ltvLimitPct: 80 })).toBeNull();
    expect(ltvWarning(null)).toBeNull();
  });
  it('the intake flags are not shown once the draft is submitted (code review #4: they are frozen at intake)', () => {
    expect(intakeFlagNotice({ status: 'REFERRED', intakeSource: { fileName: 'x.xlsx', flags: ['Government ID number missing'] } })).toBeNull();
  });
});

/** No raw code in user-facing text (memory rule, spec reporting "Reports screens content"): every label is plain words. */
const plain = (label: string) => !/[A-Z]{2,}_[A-Z]/.test(label) && !/_/.test(label);

describe('labels for the restored roles, codes and actions (restore-full-scope task 1.5)', () => {
  it('the four restored roles have plain role names', () => {
    expect(ROLE_LABEL.COMPLIANCE).toBe('Compliance');
    expect(ROLE_LABEL.CREDIT_RISK).toBe('Credit risk');
    expect(ROLE_LABEL.TENANT_ADMIN).toBe('Tenant administrator');
    expect(ROLE_LABEL.COLLECTIONS).toBe('Collections');
    expect(Object.values(ROLE_LABEL).every(plain)).toBe(true);
  });

  it('the new channel and reason codes have fixed words', () => {
    expect(CHANNEL_LABEL.EMAIL_INTAKE).toBe('Email intake');
    expect(DECISION_REASON_LABEL.RF_DECLARED_INCOME_KEPT).toBe('Officer kept the higher declared income');
    expect(DECISION_REASON_LABEL.RF_SECURED_COMMITTEE).toBe('Secured loan needs the credit committee');
  });

  it('the disclosure calls a home loan rate amortizing, not add-on (found in the 1 Dec manual walk)', () => {
    expect(rateLabelOf({ annualRateBp: 800 })).toBe('Interest rate (amortizing)');
    expect(rateOf({ annualRateBp: 800 })).toBe('8.00% a year');
    expect(rateLabelOf({ rateBpMonthly: 160 })).toBe('Add-on rate');
  });

  it('an override without a reason code reads "No reason code"', () => {
    expect(overrideReasonLabel('NONE')).toBe('No reason code');
    expect(overrideReasonLabel('OVR_INCOME_VERIFIED')).toBe('Income verified from documents');
  });

  it('every restored status, choice and activity label is plain words', () => {
    for (const map of [RESTORED_ACTIVITY_LABEL, AML_STATUS_LABEL, AUTOMATION_MODE_LABEL, COMMITTEE_VOTE_LABEL, INCOME_CHOICE_LABEL, RULE_SET_STATUS_LABEL, RESTRUCTURE_STATUS_LABEL, WRITE_OFF_STATUS_LABEL, COLLECTION_STATUS_LABEL]) {
      for (const label of Object.values(map)) expect(plain(label)).toBe(true);
    }
    expect(RESTORED_ACTIVITY_LABEL.AML_ESCALATED).toBe('Opened an AML escalation');
    expect(INCOME_CHOICE_LABEL).toEqual({ VERIFIED: 'Use payslip income', DECLARED: 'Keep declared income' });
  });
});
