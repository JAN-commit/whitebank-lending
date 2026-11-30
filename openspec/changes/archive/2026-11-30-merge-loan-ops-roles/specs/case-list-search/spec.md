## MODIFIED Requirements

### Requirement: Paging changes only what is drawn
Paging MUST NOT change which cases a role may see or the counts shown above a list. On a screen with two case lists, each list SHALL page on its own without changing the address, and a search there SHALL keep each list on a page that exists.

#### Scenario: Paging never widens what a role sees
- **GIVEN** Rina Aquino, approver, who sees only recommended cases
- **WHEN** she opens Approvals with `page=2` in the address
- **THEN** only recommended cases are listed, and the counts above the list are the same as on page 1

#### Scenario: Two lists page on their own
- **GIVEN** Ella Reyes, loan operations, on Booking with more than 10 cases ready to book
- **WHEN** she presses Next under "Ready to book"
- **THEN** only that list moves to page 2, "Waiting for checker" stays on its first page, and the address does not change
