# case-list-search Specification

## Purpose

Staff find a case on any list screen by applicant name or application number and narrow it by stage, through a search filter on the case list API, and every list stays readable on a phone.

## Requirements

### Requirement: Case list API accepts a search term
`GET /applications` SHALL accept an optional `q`. It SHALL return only the applications the caller may already see whose number or applicant name (full, first, middle or last) contains `q`, ignoring case and surrounding spaces. The role's visibility MUST NOT change: `q` only narrows the list. A `q` over 100 characters SHALL be refused with a validation error on `q`; a blank `q` SHALL be ignored.

#### Scenario: Search by applicant name
- **GIVEN** Paolo Tan, loan officer, and the seeded applications
- **WHEN** he calls `GET /applications?q=esguerra`
- **THEN** only Paulo Esguerra's applications come back

#### Scenario: Search by application number
- **GIVEN** Paolo Tan and the seeded applications
- **WHEN** he calls `GET /applications?q=app-1022`
- **THEN** only APP-1022 comes back

#### Scenario: Search never widens what a role sees
- **GIVEN** Rina Aquino, approver, who sees only recommended cases
- **WHEN** she searches for the name of an applicant whose case is still a draft
- **THEN** the list is empty

#### Scenario: Search term too long
- **GIVEN** any signed-in staff user
- **WHEN** they call `GET /applications` with a `q` of 101 characters
- **THEN** the API answers `400` with a field error on `q`

#### Scenario: Blank search term
- **GIVEN** any signed-in staff user
- **WHEN** they call `GET /applications?q=%20%20`
- **THEN** the list is the same as without `q`

### Requirement: Search box and stage filter on list screens
The applications, work queues, approvals, booking, disbursements and exceptions screens SHALL show a search box and, where the screen holds more than one stage, a stage filter. Typing SHALL query the API with `q` after the user pauses, the stage filter SHALL narrow the list to the chosen stage, both SHALL be kept in the page address so a link reopens the same view, and a search with no match SHALL say what was searched and offer to clear it.

#### Scenario: Search from the applications screen
- **GIVEN** Paolo Tan on All applications
- **WHEN** he types "esguerra"
- **THEN** the list shows only Paulo Esguerra's applications and the address holds `q=esguerra`

#### Scenario: No match
- **GIVEN** Paolo Tan on All applications
- **WHEN** he searches for "zzz"
- **THEN** the screen says no application matches "zzz" and shows a "Clear search" button that brings the full list back

#### Scenario: Stage filter
- **GIVEN** Paolo Tan on All applications
- **WHEN** he picks the stage "Draft"
- **THEN** only draft applications are listed

### Requirement: Lists readable on a phone
When a case list is narrower than 820 pixels (always on a phone, and on a tablet or a half-width list), it SHALL show one card per case with the applicant, application number, amount and term, stage and SLA instead of a table, and the page MUST NOT scroll sideways. The whole card SHALL open the case.

#### Scenario: Applications on a phone
- **GIVEN** a 375 pixel wide screen
- **WHEN** a loan officer opens All applications
- **THEN** each case is a card with its applicant, number, amount, stage and SLA, and the page is no wider than the screen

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
