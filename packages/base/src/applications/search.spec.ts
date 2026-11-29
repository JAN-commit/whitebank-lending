import { likePattern, searchWhere } from './applications.service';

describe('case list search (spec case-list-search, revamp-ui D13)', () => {
  it('wraps the term so it matches anywhere in the text', () => {
    expect(likePattern('esguerra')).toBe('%esguerra%');
  });

  it('escapes %, _ and backslash so they match themselves', () => {
    expect(likePattern('50%')).toBe('%50\\%%');
    expect(likePattern('a_b')).toBe('%a\\_b%');
    expect(likePattern('a\\b')).toBe('%a\\\\b%');
  });

  it('keeps the role conditions on every search branch', () => {
    const branches = searchWhere({ status: 'RECOMMENDED' }, 'reyes');
    expect(branches).toHaveLength(5);
    for (const b of branches) expect(b.status).toBe('RECOMMENDED');
  });
});
