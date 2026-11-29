# Spec Delta

## ADDED Requirements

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
