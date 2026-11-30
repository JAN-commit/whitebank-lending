## MODIFIED Requirements

### Requirement: Next action in the case header
The actions the user can take on the case SHALL be buttons in the case header, level with the applicant's name, on every tab; each button SHALL open its form in a dialog. When the user has no action on the case, the header SHALL show no action buttons and leave no empty column, and the note that explains why (maker-checker, authority limit) SHALL be shown under the status banner instead. There SHALL be no separate action column beside the tabs.

#### Scenario: Approver on the History tab
- **GIVEN** Rina Aquino on a case waiting for her approval
- **WHEN** she opens the History tab
- **THEN** the approve, decline and return buttons are still in the case header

#### Scenario: No action for this user
- **GIVEN** Miguel Torres, approver, on a case waiting for the booking checker
- **WHEN** the case screen loads
- **THEN** the header shows no action buttons and the tabs use the full width of the page
