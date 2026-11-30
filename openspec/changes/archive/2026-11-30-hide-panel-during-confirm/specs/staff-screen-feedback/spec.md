# Spec Delta

## ADDED Requirements

### Requirement: Confirmation replaces the action panel while open
When an action's form is open in a panel dialog, its confirmation SHALL open as a separate modal, and while it is open the panel and its backdrop SHALL be hidden and take no clicks, so the two dialogs never overlap. The panel SHALL stay mounted, so what was entered is kept. Cancel or Escape SHALL close only the confirmation, show the panel again and send nothing. A confirmed request that succeeds SHALL close both dialogs; a refused one SHALL close only the confirmation and show the panel again.

#### Scenario: Request documents opens a confirmation in place of the panel
- **GIVEN** Paolo Tan has the Request documents panel open on APP-1022 with documents ticked
- **WHEN** he presses Request documents
- **THEN** a dialog with the applicant, application and documents opens, the panel is hidden behind it, and no request has been sent

#### Scenario: Escape closes only the confirmation
- **GIVEN** that confirmation is open
- **WHEN** Paolo presses Escape
- **THEN** the confirmation closes, the panel shows again with what he entered, focus is on its Request documents button, and nothing was sent

#### Scenario: Approve opens a confirmation in place of the decision panel
- **GIVEN** Rina Aquino has the decision panel open on a case recommended within her authority
- **WHEN** she presses Approve
- **THEN** a confirmation with the applicant's name, the amount in PHP and the tenor opens, the decision panel is hidden behind it, and no request has been sent

#### Scenario: Confirmed action closes both
- **GIVEN** the approve confirmation is open in place of the decision panel
- **WHEN** Rina confirms and the API accepts it
- **THEN** both dialogs close and the result modal shows

#### Scenario: Refused action keeps the panel
- **GIVEN** a confirmation is open in place of an action panel
- **WHEN** the user confirms and the API refuses the request
- **THEN** the confirmation closes, the panel shows again with the plain-language error banner, and the case is unchanged

## REMOVED Requirements

### Requirement: Confirmation opens over the action panel
**Reason**: PR #10 hides the action panel while its confirmation is open; the panel no longer stays visible behind it, and two Scenario names described the old overlap ("on top", "over the decision panel").
**Migration**: Replaced by "Confirmation replaces the action panel while open", which keeps Escape, confirmed and refused behavior and renames the two opening Scenarios.
