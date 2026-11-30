## MODIFIED Requirements

### Requirement: Home shows the signed-in user's own work
The Home screen SHALL greet the user by name and role and show counts for that role's work, using the same counts as the sidebar: officers their queue, approvers the cases waiting for approval, loan operations the bookings to prepare, to check and in exception.

#### Scenario: Approver Home
- **GIVEN** Rina Aquino is signed in and two cases wait for her approval
- **WHEN** the Home screen loads
- **THEN** it shows "Waiting for your approval" with 2 and her approval limit in PHP

#### Scenario: Loan operations Home
- **GIVEN** Marco Bautista is signed in
- **WHEN** the Home screen loads
- **THEN** it shows the bookings to prepare, the bookings to check and the booking exceptions, and no approval count

### Requirement: Home has one primary action for the role
Home SHALL show one primary action in its header, chosen by role: New application for branch and loan officers, Approvals for approvers, and Booking for loan operations.

#### Scenario: Loan officer Home action
- **GIVEN** Paolo Tan signed in
- **WHEN** Home loads
- **THEN** the header's primary action is "New application"

#### Scenario: Approver Home action
- **GIVEN** Rina Aquino signed in
- **WHEN** Home loads
- **THEN** the header's primary action opens Approvals and there is no "New application" action

#### Scenario: Loan operations Home action
- **GIVEN** Marco Bautista, loan operations, signed in
- **WHEN** Home loads
- **THEN** the header's primary action opens Booking
