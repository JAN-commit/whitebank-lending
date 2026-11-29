# staff-screen-layout Specification

## Purpose

How every back office screen is laid out and used: the page header and its one primary action, case tables, navigation, touch and keyboard access, and the simulators screen's service summary.

## Requirements

### Requirement: One title and one primary action per screen
Every staff screen SHALL show one page title and at most one primary-styled action; other actions SHALL be visibly quieter. A screen SHALL show no primary action that the signed-in role cannot use.

#### Scenario: Applications screen for a loan officer
- **GIVEN** Paolo Tan on All applications
- **WHEN** the screen loads
- **THEN** the title is "All applications" and "New application" is the only primary-styled button

#### Scenario: Applications screen for an approver
- **GIVEN** Rina Aquino on All applications
- **WHEN** the screen loads
- **THEN** there is no "New application" button and no other primary-styled button

### Requirement: Case tables are easy to scan
On list screens 820 pixels wide or wider, the table header SHALL stay in view while the list scrolls, amounts SHALL be right-aligned in tabular figures, every stage SHALL show as a labelled badge, and the whole row SHALL open the case, by mouse or by the Enter key.

#### Scenario: Long list keeps its header
- **GIVEN** Paolo Tan on All applications with the All tab at 1440 by 700 pixels
- **WHEN** he scrolls to the last row
- **THEN** the column headers are still visible above the rows

#### Scenario: Open a case by keyboard
- **GIVEN** Paolo Tan on Work queues
- **WHEN** he moves focus to a row with Tab and presses Enter
- **THEN** that case opens

### Requirement: Navigation shows where the user is
The sidebar SHALL mark the current screen for sight and for screen readers. On screens narrower than 1024 pixels the sidebar SHALL open from a menu button, close with Escape or a choice, and return focus to the menu button when closed with Escape.

#### Scenario: Current page marked
- **GIVEN** Ella Reyes on Booking
- **WHEN** the sidebar renders
- **THEN** only the Booking link is marked as the current page

#### Scenario: Close the menu with Escape
- **GIVEN** Paolo Tan at 375 pixels with the menu open
- **WHEN** he presses Escape
- **THEN** the menu closes and focus is back on the menu button

### Requirement: Touch and keyboard access
On screens narrower than 820 pixels every button, link, tab and form control in the shell, page header and list toolbar SHALL be at least 44 by 44 pixels. This adds touch size and no sideways scroll to the existing keyboard and screen reader rule (`staff-screen-feedback`), and that rule's visible focus SHALL hold in both themes. No screen SHALL scroll sideways at 375, 768, 1280 or 1440 pixels.

#### Scenario: Phone targets
- **GIVEN** any staff screen at 375 pixels
- **WHEN** its shell, header and list toolbar controls are measured
- **THEN** each is at least 44 pixels tall and wide, and the page does not scroll sideways

#### Scenario: Focus is visible
- **GIVEN** Rina Aquino on Approvals in either theme
- **WHEN** she moves through the page with Tab
- **THEN** every focused element shows the focus ring

### Requirement: Simulators screen says which services are not normal
The simulators screen SHALL show a summary that says either that all services are normal or how many are not and which. It SHALL offer "Set all to normal" only when at least one service is not normal; it SHALL set each such service to Normal through the existing mode change, then show one outcome message. If a change fails, the screen SHALL show the problem text and each service's mode as the API reports it.

#### Scenario: One service in outage
- **GIVEN** Ella Reyes on the simulators screen with every service normal
- **WHEN** she sets Credit bureau to Outage
- **THEN** the summary says 1 service is not normal and names Credit bureau, and "Set all to normal" appears

#### Scenario: Set all to normal
- **GIVEN** Credit bureau in Outage and Core banking in Timeout
- **WHEN** Ella presses "Set all to normal"
- **THEN** both show Normal, the summary says all services are normal, and a message confirms it

#### Scenario: All normal
- **GIVEN** every service in Normal
- **WHEN** the simulators screen loads
- **THEN** the summary says all services are normal and there is no "Set all to normal" button

#### Scenario: Change fails
- **GIVEN** Ella on the simulators screen with Credit bureau in Outage, and the API then stops answering
- **WHEN** she presses "Set all to normal"
- **THEN** the screen shows the problem text and the modes it last received from the API
