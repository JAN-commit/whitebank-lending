## ADDED Requirements

### Requirement: Long lists split into pages
Every case list screen SHALL show at most 10 cases at a time, in the list's usual order. A list of more than 10 cases SHALL have a pager under it showing the range and total ("Showing 11-20 of 22") with Previous and Next buttons, Previous disabled on the first page and Next on the last. A list of 10 or fewer SHALL have no pager. On a phone the pager SHALL sit under the cards.

#### Scenario: Long list shows the first page
- **GIVEN** Paolo Tan, loan officer, on All applications with 22 cases on the All tab
- **WHEN** the screen opens
- **THEN** the first 10 cases are listed, the pager says "Showing 1-10 of 22", Previous is disabled and Next is enabled

#### Scenario: Next page
- **GIVEN** Paolo Tan on the first page of a list of 22 cases
- **WHEN** he presses Next
- **THEN** cases 11 to 20 are listed, the pager says "Showing 11-20 of 22", and the address holds `page=2`

#### Scenario: Last page
- **GIVEN** Paolo Tan on page 2 of a list of 22 cases
- **WHEN** he presses Next
- **THEN** cases 21 and 22 are listed, the pager says "Showing 21-22 of 22", and Next is disabled

#### Scenario: Short list has no pager
- **GIVEN** a list of 10 or fewer cases
- **WHEN** the screen opens
- **THEN** every case is listed and no pager is shown

#### Scenario: Pager on a phone
- **GIVEN** a 375 pixel wide screen and a list of 22 cases
- **WHEN** a loan officer opens All applications
- **THEN** 10 cards are shown with the pager under them, and the page is no wider than the screen

### Requirement: Page and tab kept in the address
On a screen with one case list, the page, and the tab where the screen has tabs, SHALL be kept in the page address so a link or Back reopens the same tab and page. A new search, stage filter or tab SHALL return to the first page. A page that is not a whole number, or is less than 1, SHALL show the first page. A page past the end SHALL show the last page. An unknown tab SHALL show the screen's default tab.

#### Scenario: Link reopens the same tab and page
- **GIVEN** Paolo Tan on page 2 of the All tab of All applications
- **WHEN** he opens a case and goes Back
- **THEN** All applications opens on the All tab, page 2

#### Scenario: Search, stage or tab returns to the first page
- **GIVEN** Paolo Tan on page 2 of All applications
- **WHEN** he types a search, picks a stage, or changes the tab
- **THEN** the list shows its first page and the address no longer holds `page`

#### Scenario: Page not a whole number
- **GIVEN** a list of 22 cases
- **WHEN** the address holds `page=abc`, `page=0`, `page=-1` or `page=1.5`
- **THEN** the first page is shown

#### Scenario: Page past the end
- **GIVEN** a list of 22 cases
- **WHEN** the address holds `page=99`
- **THEN** the last page is shown ("Showing 21-22 of 22")

#### Scenario: Unknown tab
- **GIVEN** Paolo Tan opening All applications
- **WHEN** the address holds `tab=xyz`
- **THEN** the default tab (In progress) is shown

### Requirement: Paging changes only what is drawn
Paging MUST NOT change which cases a role may see or the counts shown above a list. On a screen with two case lists, each list SHALL page on its own without changing the address, and a search there SHALL keep each list on a page that exists.

#### Scenario: Paging never widens what a role sees
- **GIVEN** Rina Aquino, approver, who sees only recommended cases
- **WHEN** she opens Approvals with `page=2` in the address
- **THEN** only recommended cases are listed, and the counts above the list are the same as on page 1

#### Scenario: Two lists page on their own
- **GIVEN** Ella Reyes, loan operations supervisor, on Booking with more than 10 cases ready to book
- **WHEN** she presses Next under "Ready to book"
- **THEN** only that list moves to page 2, "Waiting for checker" stays on its first page, and the address does not change
