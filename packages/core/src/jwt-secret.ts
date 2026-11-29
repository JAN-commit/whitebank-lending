/**
 * The JWT signing secret. Local development and tests may fall back to a fixed value; a production process must
 * set JWT_SECRET, because a fallback that is public in the repo would let anyone sign a token for any user.
 */
export const DEV_JWT_SECRET = 'dev-only-secret-change-me';

export function jwtSecret(env: Record<string, string | undefined> = process.env): string {
  const secret = env.JWT_SECRET?.trim();
  if (secret) return secret;
  if (env.NODE_ENV === 'production') throw new Error('JWT_SECRET must be set when NODE_ENV is production');
  return DEV_JWT_SECRET;
}
