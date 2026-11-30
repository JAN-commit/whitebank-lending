import { APP_VERSION } from '@whitebank/shared';
import { Icon, Mark } from './icons';

/**
 * Public landing page (spec public-landing, revamp-ui D9): shared by the customer site and the back office root for
 * signed-out visitors. Static: no hooks, no form, no session and no API call. The copy is synthetic WhiteBank text: no
 * real bank names, no real people, and no rate or amount presented as an offer. Kept as data so the tests can check it.
 */
export const CTA_LABEL = 'Staff sign in';

export const HERO = {
  eyebrow: 'WhiteBank Personal Loans',
  title: 'Personal loans, decided fast and checked twice.',
  lead: 'An application gets an automated credit decision in minutes. Cases that need a closer look go to a loan officer and an approver, and every loan is booked only after a second person checks it.',
};

export const STEPS: { title: string; body: string }[] = [
  { title: 'Apply', body: 'Branch staff capture the application with the borrower, including consent for the credit check.' },
  { title: 'Decision', body: 'Identity screening, the credit bureau and a versioned rule set give an outcome right away, with the reasons.' },
  { title: 'Review', body: 'Referred cases go to a loan officer, who recommends, and an approver, who decides within an authority limit.' },
  { title: 'Booking', body: 'One loan operations user prepares the booking and another confirms it. The loan account and payout are created once.' },
];

export const BENEFITS: { title: string; body: string }[] = [
  { title: 'Quick answers', body: 'Most applications get a decision as soon as they are submitted, not days later.' },
  { title: 'Clear reasons', body: 'Every decision keeps its inputs, rule set version and reasons, so it can be explained and repeated.' },
  { title: 'Two people on every loan', body: 'The person who prepares a step never approves or confirms it. Limits are checked on every approval.' },
  { title: 'No double payouts', body: 'Booking and disbursement are protected against repeats, so a retry never creates a second loan.' },
];

export const FAQ: { q: string; a: string }[] = [
  { q: 'Can I apply on this site?', a: 'Not yet. Applications are taken at a WhiteBank branch with a staff member. Online self-service is planned for a later release.' },
  { q: 'How long does a decision take?', a: 'Most decisions are made right after the application is submitted. A case that needs review is handled by a loan officer and an approver.' },
  { q: 'What happens if a check service is down?', a: 'Nothing is declined because of an outage. The case waits for manual review and is decided once the service is back.' },
  { q: 'Who decides larger loans?', a: 'Each approver has an authority limit. A loan above it goes to an approver with a higher limit.' },
];

/** Controls every loan goes through (proof section). Statements about the process, not numbers or offers. */
export const CONTROLS: { title: string; body: string }[] = [
  { title: 'Two-person booking', body: 'The person who prepares a booking never confirms it.' },
  { title: 'Authority limits', body: 'Every approval is checked against the approver\'s limit.' },
  { title: 'Repeatable decisions', body: 'Inputs, rule set and reasons are stored with each decision.' },
  { title: 'One loan per application', body: 'Retries never create a second account or payout.' },
];

export const FOOTER = 'WhiteBank Lending is a demo. All people, companies and data on this site and in the app are synthetic, and every external service is simulated.';

/** The landing page. `signInHref` is the back office sign-in: absolute on the customer site, `/login` on the staff apps. */
export function Landing({ signInHref }: { signInHref: string }) {
  const stepIcons = [Icon.doc, Icon.sliders, Icon.users, Icon.book];
  const benefitIcons = [Icon.clock, Icon.list, Icon.shield, Icon.refresh];
  return (
    <div className="lp">
      <header className="lp-top">
        <div className="lp-wrap lp-bar">
          <span className="lp-brand"><span className="mk" aria-hidden="true"><Mark /></span>WhiteBank</span>
          <span className="lp-tag">Personal loans</span>
        </div>
      </header>

      <main id="main">
        <section className="lp-hero">
          <div className="lp-wrap lp-hero-grid">
            <div>
              <p className="lp-eyebrow">{HERO.eyebrow}</p>
              <h1>{HERO.title}</h1>
              <p className="lp-lead">{HERO.lead}</p>
              <a className="btn lp-cta" href={signInHref}>{CTA_LABEL}<span aria-hidden="true">→</span></a>
              <p className="lp-note">For WhiteBank staff. Borrowers apply at a branch.</p>
            </div>
            <div className="lp-visual" aria-hidden="true">
              <div className="lp-vcard">
                <div className="lp-vhead"><span className="lp-dot" /><b>Loan journey</b><span className="lp-chip">Live status</span></div>
                {STEPS.map((st, i) => (
                  <div key={st.title} className={`lp-vrow${i < 2 ? ' done' : i === 2 ? ' cur' : ''}`}>
                    <span className="lp-vn">{i < 2 ? '✓' : i + 1}</span>
                    <span className="grow"><b>{st.title}</b><small>{i < 2 ? 'Done' : i === 2 ? 'With an approver' : 'Next'}</small></span>
                  </div>
                ))}
                <div className="lp-vfoot">Checked twice before any money moves</div>
              </div>
            </div>
          </div>
        </section>

        <section className="lp-proof" aria-labelledby="controls">
          <div className="lp-wrap">
            <h2 id="controls" className="sr-only">Controls on every loan</h2>
            <ul className="lp-proof-grid">
              {CONTROLS.map((c) => <li key={c.title}><Icon.check /><span><b>{c.title}</b><small>{c.body}</small></span></li>)}
            </ul>
          </div>
        </section>

        <section className="lp-sec" aria-labelledby="how">
          <div className="lp-wrap">
            <p className="lp-kicker">From application to payout</p>
            <h2 id="how">How it works</h2>
            <ol className="lp-steps">
              {STEPS.map((st, i) => {
                const I = stepIcons[i];
                return <li key={st.title}><span className="lp-n" aria-hidden="true"><I /></span><span className="lp-stepno">Step {i + 1}</span><h3>{st.title}</h3><p>{st.body}</p></li>;
              })}
            </ol>
          </div>
        </section>

        <section className="lp-sec lp-alt" aria-labelledby="why">
          <div className="lp-wrap">
            <p className="lp-kicker">Why WhiteBank</p>
            <h2 id="why">Fast for borrowers, safe for the bank</h2>
            <ul className="lp-grid">
              {BENEFITS.map((b, i) => {
                const I = benefitIcons[i % benefitIcons.length];
                return <li key={b.title}><span className="lp-bi" aria-hidden="true"><I /></span><span><h3>{b.title}</h3><p>{b.body}</p></span></li>;
              })}
            </ul>
          </div>
        </section>

        <section className="lp-sec" aria-labelledby="faq">
          <div className="lp-wrap lp-faq-grid">
            <div>
              <p className="lp-kicker">Questions</p>
              <h2 id="faq">Good to know</h2>
              <p className="muted">How the WhiteBank personal loan works today.</p>
            </div>
            <div>
              {FAQ.map((f) => (
                <details key={f.q} className="lp-faq"><summary>{f.q}</summary><p>{f.a}</p></details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="lp-wrap lp-foot-grid">
          <span className="lp-brand"><span className="mk" aria-hidden="true"><Mark /></span>WhiteBank<span className="wb-ver" title={`Version ${APP_VERSION}`} aria-label={`Version ${APP_VERSION}`}>v{APP_VERSION}</span></span>
          <p>{FOOTER}</p>
        </div>
      </footer>
    </div>
  );
}
