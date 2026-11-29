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

describe('raw controls on staff screens (spec staff-form-validation: Staff screens use the shared component library)', () => {
  it('Scenario "Lint blocks a raw input": a raw <input> on a page is an error that names its line', async () => {
    const hits = await forbidden('app/__probe__/page.tsx');
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ severity: 2, line: 4 });
    expect(hits[0].message).toContain('@whitebank/ui/ui');
  }, 30_000);

  it('the rule covers app/ and components/ only, not other folders such as lib/', async () => {
    expect(await forbidden('lib/x.tsx')).toEqual([]);
  }, 30_000);
});
