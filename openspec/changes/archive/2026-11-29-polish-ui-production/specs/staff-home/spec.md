# Spec Delta

## ADDED Requirements

### Requirement: Home has one primary action for the role
Home SHALL show one primary action in its header, chosen by role: New application for branch and loan officers, Approvals for approvers, and Booking for loan operations and their supervisor.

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
