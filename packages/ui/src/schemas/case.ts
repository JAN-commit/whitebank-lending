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
