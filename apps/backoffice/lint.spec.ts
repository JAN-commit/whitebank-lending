// Spec staff-form-validation, Scenario "Lint blocks a raw input". Loads the real apps/backoffice/eslint.config.mjs and
// lints in-memory text with lintText, so no bad file is ever written to disk and `pnpm lint` stays green.
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const APP = fileURLToPath(new URL('.', import.meta.url));
const RAW_INPUT = `export default function Page() {\n  return (\n    <form>\n      <input name="amount" />\n    </form>\n  );\n}\n`;
const eslint = new ESLint({ cwd: APP });

async function forbidden(filePath: string) {
  const [result] = await eslint.lintText(RAW_INPUT, { filePath: `${APP}${filePath}` });
  return result.messages.filter((m) => m.ruleId === 'react/forbid-elements');
}

// The first lintText loads the full type-aware ESLint config: about 1 s locally but 28 to 31 s on a cold CI runner
// (CI run 46478339120 timed out at 30 s), so these tests get 120 s. The assertions are unchanged.
const COLD_ESLINT_MS = 120_000;

describe('raw controls on staff screens (spec staff-form-validation: Staff screens use the shared component library)', () => {
  it('Scenario "Lint blocks a raw input": a raw <input> on a page is an error that names its line', async () => {
    const hits = await forbidden('app/__probe__/page.tsx');
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ severity: 2, line: 4 });
    expect(hits[0].message).toContain('@whitebank/ui/ui');
  }, COLD_ESLINT_MS);

  it('the rule covers app/ and components/ only, not other folders such as lib/', async () => {
    expect(await forbidden('lib/x.tsx')).toEqual([]);
  }, COLD_ESLINT_MS);
});
