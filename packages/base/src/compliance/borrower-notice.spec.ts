import { borrowerDeclineNotice } from './borrower-notice';

const PL_RS_2_AGES = { minAge: 21, maxAge: 65 };

describe('borrower decline notice', () => {
  it('Sanctions decline notice hides the reason: no sanctions, watchlist, score or rule code, even with an age decline too', () => {
    for (const codes of [['KO_SANCTIONS'], ['DC_LOW_SCORE'], ['KO_DEFAULT'], ['KO_SANCTIONS', 'KO_AGE'], ['KO_SANCTIONS', 'KO_DTI']]) {
      const t = borrowerDeclineNotice(codes, PL_RS_2_AGES);
      expect(t).not.toMatch(/sanction|watchlist|score|KO_|DC_|grade/i);
      expect(t).toContain('unable to approve');
    }
    expect(borrowerDeclineNotice(['KO_SANCTIONS', 'KO_AGE'], PL_RS_2_AGES)).not.toContain('aged');
  });

  it('Age decline notice states the range of the rule set used', () => {
    expect(borrowerDeclineNotice(['KO_AGE'], PL_RS_2_AGES)).toContain('aged 21 to 65');
    expect(borrowerDeclineNotice(['KO_AGE', 'KO_DTI'], { minAge: 21, maxAge: 70 })).toContain('aged 21 to 70');
  });

  it('code review fix: names the tenant bank and the product applied for, so a home loan decline never says personal loan', () => {
    expect(borrowerDeclineNotice(['KO_AGE'], PL_RS_2_AGES, 'Home loan')).toMatch(/^Thank you for applying for a Kalinaw Bank home loan\./);
    expect(borrowerDeclineNotice(['KO_DEFAULT'], PL_RS_2_AGES, 'Personal loan')).toMatch(/^Thank you for applying for a Kalinaw Bank personal loan\./);
    expect(borrowerDeclineNotice(['KO_SANCTIONS'], PL_RS_2_AGES, 'Home loan')).not.toMatch(/WhiteBank|personal loan/);
  });

  it('a decline only for debt-to-income suggests a smaller amount or a longer term', () => {
    expect(borrowerDeclineNotice(['KO_DTI'], PL_RS_2_AGES)).toContain('smaller amount or a longer term');
  });
});
