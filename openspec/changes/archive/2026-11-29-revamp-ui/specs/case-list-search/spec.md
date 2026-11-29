# Spec Delta

## Purpose

Staff find a case on any list screen by applicant name or application number and narrow it by stage, through a search filter on the case list API, and every list stays readable on a phone.

## ADDED Requirements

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
