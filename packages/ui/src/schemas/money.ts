import { z } from 'zod';
import { php, pesosToCentavos } from '../format';

/** Spec staff-form-validation: "Money fields parse to integer centavos". Parsing is string-based (ADR-001 R2). */
export const PESO_FORMAT_MESSAGE = 'Enter an amount like 150000 or 150,000.00';

/** A peso text field that becomes integer centavos, or a field error. Optional PHP prefix and thousands commas allowed. */
export const pesos = () =>
  z.string().trim().min(1, 'Enter an amount').transform((v, ctx) => {
    const c = pesosToCentavos(v);
    if (c === null) {
      ctx.addIssue({ code: 'custom', message: PESO_FORMAT_MESSAGE });
      return z.NEVER;
    }
    return c;
  });

/** Pesos within [min, max] centavos, with the range in the message. */
export const pesosBetween = (minCentavos: number, maxCentavos: number) =>
  pesos().refine((c) => c >= minCentavos && c <= maxCentavos, `Amount must be between ${php(minCentavos)} and ${php(maxCentavos)}`);

/** A whole number in [min, max] from a text field, with `message` for anything else (blank, decimals, out of range). */
export const wholeBetween = (min: number, max: number, message: string) =>
  z.string().trim().transform((v, ctx) => {
    const n = Number(v);
    if (!/^\d+$/.test(v) || n < min || n > max) {
      ctx.addIssue({ code: 'custom', message });
      return z.NEVER;
    }
    return n;
  });

/** A whole number of months in [min, max], from a text field. */
export const months = (min: number, max: number) =>
  z.string().trim().min(1, 'Enter the tenor').transform((v, ctx) => {
    const n = Number(v);
    if (!/^\d+$/.test(v) || n < min || n > max) {
      ctx.addIssue({ code: 'custom', message: `Tenor must be ${min} to ${max} months` });
      return z.NEVER;
    }
    return n;
  });
