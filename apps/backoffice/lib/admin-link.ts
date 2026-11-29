/** The admin console (simulator toggles) runs as its own app. */
export const ADMIN_URL = (process.env.NEXT_PUBLIC_ADMIN_URL ?? 'http://localhost:3002').replace(/\/$/, '');
