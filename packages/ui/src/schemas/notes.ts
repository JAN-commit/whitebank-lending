import { z } from 'zod';

/** A note of at least `min` characters after trimming (decline and return need 5, an override needs 10). */
export const noteAtLeast = (min: number) => z.string().trim().min(min, `Write at least ${min} characters`).max(1000, 'Keep it under 1000 characters');

/** An optional note: empty is fine, otherwise trimmed and capped. */
export const optionalNote = () => z.string().trim().max(1000, 'Keep it under 1000 characters');

/**
 * Text whose untrimmed length must be in [min, max]: the same check as a class-validator `@Length(min, max)` on the API
 * DTO, which counts spaces too. Use `noteAtLeast` instead where the API service trims before counting.
 */
export const textBetween = (min: number, max: number) =>
  z.string().min(min, `Write at least ${min} characters`).max(max, `Keep it under ${max} characters`);

/** Optional text capped at `max` untrimmed characters (class-validator `@Length(0, max)` or `@MaxLength(max)`). */
export const textUpTo = (max: number) => z.string().max(max, `Keep it under ${max} characters`);
