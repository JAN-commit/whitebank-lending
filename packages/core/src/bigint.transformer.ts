import { ValueTransformer } from 'typeorm';

/**
 * Postgres bigint comes back from pg as a string. Money is integer centavos; the largest value in this
 * product (PHP 500,000 plus interest) is far below Number.MAX_SAFE_INTEGER, so we map to number and
 * refuse anything unsafe rather than silently losing precision.
 */
export const bigintToNumber: ValueTransformer = {
  to: (v: number | null | undefined) => v,
  from: (v: string | null) => {
    if (v === null || v === undefined) return v;
    const n = Number(v);
    if (!Number.isSafeInteger(n)) throw new Error(`bigint ${v} exceeds safe integer range`);
    return n;
  },
};
