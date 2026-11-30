// Creates sample cases through the public API (same rules as the UI). Usage:
//   node scripts/demo-cases.mjs [apiBase]     default http://localhost:3001/api
// Leaves Maria (F1) and Rafael (authority limit) for you to run live; creates Joel and Liza (referred) and three declines (Ramon, Ben, Lito).
const API = process.argv[2] ?? 'http://localhost:3001/api';
const PASSWORD = 'demo1234'; // seeded test-only credential

async function call(token, method, path, body) {
  const res = await fetch(API + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${json.code}: ${json.detail}`);
  return json;
}
const login = async (email) => (await call(null, 'POST', '/auth/login', { email, password: PASSWORD })).accessToken;

const officer = await login('paolo.tan@whitebank.test');
const applicants = await call(officer, 'GET', '/catalog/applicants');
const [product] = await call(officer, 'GET', '/catalog/products');
const byRef = Object.fromEntries(applicants.map((a) => [a.ref, a]));

// Request terms per customer (terms are fixed here so the script does not depend on the demo hint).
const TERMS = { 'CUST-002': [20_000_000, 36], 'CUST-008': [20_000_000, 24], 'CUST-004': [5_000_000, 12], 'CUST-005': [5_000_000, 12], 'CUST-007': [8_000_000, 12] };

async function submit(ref, purpose = 'Home improvement') {
  const a = byRef[ref];
  const [amountCentavos, tenorMonths] = TERMS[ref];
  // Rerunnable: the API refuses a second open application for the same applicant (409), so skip instead of stopping.
  const app = await call(officer, 'POST', '/applications', { applicantId: a.id, productId: product.id, requestedAmountCentavos: amountCentavos, requestedTenorMonths: tenorMonths, purpose, consentCreditCheck: true, consentDataProcessing: true, consentTerms: true })
    .catch((e) => { if (String(e.message).includes('409 DUPLICATE_APPLICATION')) { console.log(`skip ${ref}: open application exists`); return null; } throw e; });
  if (!app) return null;
  const d = await call(officer, 'POST', `/applications/${app.id}/submit`);
  console.log(`${d.application.ref} ${ref}: ${d.application.status}`);
  return d.application;
}

await submit('CUST-002', 'Tuition');            // Joel: referred (F2)
await submit('CUST-008', 'Debt consolidation'); // Liza Navarro: referred (income mismatch)
await submit('CUST-004');                       // Ramon: declined (sanctions)
await submit('CUST-005', 'Medical');            // Ben: declined (age)
await submit('CUST-007', 'Appliance');          // Lito: declined (low score)
console.log('Done. Maria (F1) and Rafael (authority limit) are left for a live demo.');
