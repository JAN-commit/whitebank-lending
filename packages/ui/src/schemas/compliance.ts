import { z } from 'zod';
import { textBetween } from './notes';

/** AML escalation review before export (spec compliance-escalation). API: AmlExportDto (note @Length(3, 1000)). */
export const amlExportSchema = z.object({ note: textBetween(3, 1000) });
export type AmlExportValues = z.input<typeof amlExportSchema>;
