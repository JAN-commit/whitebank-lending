import { z } from 'zod';

/**
 * Staff sign-in (spec staff-sign-in "Email and password sign-in form"). The API checks the credentials and the rate
 * limit; this only stops an empty or malformed request from being sent.
 */
export const signInSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});
export type SignInValues = z.input<typeof signInSchema>;
