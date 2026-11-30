import { z } from 'zod';

/*
 * Case-page forms other than the recommendation and approval (those are in `decision.ts`). Each rule repeats the API
 * check named in its comment; the API stays the authority (spec staff-form-validation).
 */

export const INFO_REQUEST_DOCUMENTS = ['BANK_STATEMENTS_3M', 'PAYSLIPS_2M', 'CERTIFICATE_OF_EMPLOYMENT'] as const;

/** Request information from the borrower. API: InfoRequestDto (documents not empty, message @Length(5, 500)). */
export const infoRequestSchema = z.object({
  documents: z.array(z.enum(INFO_REQUEST_DOCUMENTS)).min(1, 'Pick at least one document'),
  message: z.string().trim().min(5, 'Write at least 5 characters').max(500, 'Keep it under 500 characters'), // API trims first
});
export type InfoRequestValues = z.input<typeof infoRequestSchema>;

/** F5: pick one of the appraiser's sample properties to register as collateral (API RegisterCollateralDto). */
export const collateralPickSchema = z.object({ titleNo: z.string().min(1, 'Choose a property') });
export type CollateralPickValues = z.input<typeof collateralPickSchema>;

/**
 * F5 committee vote (API CommitteeVoteDto and CollateralService.vote): approve with conditions needs conditions of at
 * least 5 characters after trimming; the note is optional, up to 1000 characters.
 */
export const committeeVoteSchema = z.object({
  vote: z.enum(['APPROVE', 'APPROVE_WITH_CONDITIONS', 'DECLINE']),
  conditions: z.string().max(1000, 'Keep it under 1000 characters'),
  note: z.string().trim().max(1000, 'Keep it under 1000 characters'),
}).superRefine((v, ctx) => {
  if (v.vote === 'APPROVE_WITH_CONDITIONS' && v.conditions.trim().length < 5) ctx.addIssue({ code: 'custom', path: ['conditions'], message: 'State the conditions (at least 5 characters)' });
});
export type CommitteeVoteValues = z.input<typeof committeeVoteSchema>;

/** F5 lien registration reference (API LienDto: trimmed, 3 to 100 characters). */
export const lienSchema = z.object({ lienRef: z.string().trim().min(3, 'Write at least 3 characters').max(100, 'Keep it under 100 characters') });
export type LienValues = z.input<typeof lienSchema>;

/** F5 how the committee conditions were met (API ConditionsMetDto: trimmed, 3 to 1000 characters, so spaces fail). */
export const conditionsMetSchema = z.object({ note: z.string().trim().min(3, 'Write at least 3 characters').max(1000, 'Keep it under 1000 characters') });
export type ConditionsMetValues = z.input<typeof conditionsMetSchema>;
