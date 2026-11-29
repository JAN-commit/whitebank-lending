# case-detail-layout Specification

## Purpose

How the case screen is laid out so it fits on screen: a header with the case's status, stage and next action, and tabs for the detail.

## Requirements

### Requirement: Case details are split into tabs
The case screen SHALL show its detail in tabs: Overview (decision summary, application, applicant), Decision (policy rules, screening, bureau), Documents, Booking (pre-booking checklist, booking, schedule) and History (review and approval, case history). Only the open tab's content SHALL be shown.

#### Scenario: Open the Decision tab
- **GIVEN** a loan officer on a referred case
- **WHEN** they choose the Decision tab
- **THEN** the policy rules, screening and bureau cards are shown, the Overview cards are not, and there is no separate computation card

#### Scenario: Booking tab before approval
- **GIVEN** a case in `RECOMMENDED`
- **WHEN** the case screen renders
- **THEN** there is no Booking tab

### Requirement: The open tab is in the address
The open tab SHALL be part of the page address, so a copied link and the browser Back button return to the same tab. An unknown tab name, or a tab not shown for the case's status, SHALL open Overview.

#### Scenario: Link to a tab
- **GIVEN** the address of a case with `?tab=history`
- **WHEN** it is opened
- **THEN** the History tab is open

#### Scenario: Unknown tab
- **GIVEN** the address of a case with `?tab=nonsense`
- **WHEN** it is opened
- **THEN** the Overview tab is open and no error is shown

#### Scenario: Tab hidden for the status
- **GIVEN** the address of a case in `RECOMMENDED` with `?tab=booking`
- **WHEN** it is opened
- **THEN** the Overview tab is open and there is no Booking tab

### Requirement: Next action in the case header
The actions the user can take on the case SHALL be buttons in the case header, level with the applicant's name, on every tab; each button SHALL open its form in a dialog. When the user has no action on the case, the header SHALL show no action buttons and leave no empty column, and the note that explains why (maker-checker, authority limit, supervisor rule) SHALL be shown under the status banner instead. There SHALL be no separate action column beside the tabs.

#### Scenario: Approver on the History tab
- **GIVEN** Rina Aquino on a case waiting for her approval
- **WHEN** she opens the History tab
- **THEN** the approve, decline and return buttons are still in the case header

#### Scenario: No action for this user
- **GIVEN** Miguel Torres, approver, on a case waiting for the booking checker
- **WHEN** the case screen loads
- **THEN** the header shows no action buttons and the tabs use the full width of the page

### Requirement: Scorecard breakdown on request
The Decision tab SHALL show the total score on the decision summary and SHALL show the scorecard breakdown (each factor and its points, then the total) only in a dialog opened from "Show scorecard breakdown". A decision with no score (for example manual review after an outage) SHALL show no breakdown button.

#### Scenario: Open the breakdown
- **GIVEN** a loan officer on the Decision tab of a scored case
- **WHEN** they press "Show scorecard breakdown"
- **THEN** a dialog lists each factor with its points and the total score, and closing it returns to the tab

#### Scenario: No breakdown without a score
- **GIVEN** a case in manual review because the bureau was down, so no score was computed
- **WHEN** a loan officer opens the Decision tab
- **THEN** there is no "Show scorecard breakdown" button

### Requirement: The header fits the screen
The case header (applicant, amount, status, stage tracker) SHALL fit the screen width: the stage tracker wraps instead of being cut off, and the page has no horizontal scroll at 1024 pixels wide or at 375 pixels.

#### Scenario: Stage tracker at 1024 pixels
- **GIVEN** a 1024 pixel wide window
- **WHEN** a case screen loads
- **THEN** every stage name is fully visible and the page does not scroll sideways

### Requirement: Compact case header stays in view
On screens 1024 pixels wide or wider, when the user scrolls down a case, a compact header with the applicant's name, status, SLA and the case actions SHALL stay in view under the top bar. When the user has no action on the case, the compact header SHALL show the name, status and SLA with no action buttons and no empty action area. Narrower screens SHALL scroll the header away as before.

#### Scenario: Actions in view on a long tab
- **GIVEN** Rina Aquino at 1440 pixels on the Decision tab of a case waiting for her approval
- **WHEN** she scrolls to the bureau card
- **THEN** the applicant's name, status and her "Review and decide" action are still in view

#### Scenario: Phone keeps the normal header
- **GIVEN** the same case at 375 pixels
- **WHEN** the user scrolls down
- **THEN** the header scrolls away and the page does not scroll sideways

#### Scenario: Compact header with no action
- **GIVEN** Miguel Torres, approver, at 1440 pixels on a case waiting for the booking checker
- **WHEN** he scrolls down the Overview tab
- **THEN** the compact header shows the applicant's name, status and SLA, with no action buttons and no empty action area
