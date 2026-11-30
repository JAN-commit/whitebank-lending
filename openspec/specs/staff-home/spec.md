# staff-home Specification

## Purpose

The Home screen is where every back office user lands after signing in: their own work at a glance, the next cases to act on, and shortcuts to the screens their role can open.

## Requirements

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

### Requirement: Next cases to act on
The Home screen SHALL list up to five cases from the user's own queue, oldest SLA first, each with applicant, amount, status label and time left, and each opening its case. With none it SHALL show a plain empty message.

#### Scenario: Queue has cases
- **GIVEN** Paolo Tan has seven cases in his queue
- **WHEN** the Home screen loads
- **THEN** five are listed, the one closest to its SLA first, with a link to the full queue

#### Scenario: Nothing to do
- **GIVEN** an approver with no cases waiting
- **WHEN** the Home screen loads
- **THEN** it shows "Nothing waiting for you" instead of an empty table

#### Scenario: Cases cannot load
- **GIVEN** the back office opened while the API was up, and the API has since stopped
- **WHEN** the Home screen loads
- **THEN** it shows "Cannot reach the server" with a retry button

### Requirement: Queue by stage
The Home screen SHALL count the user's own queue by stage, in lifecycle order, and each stage SHALL open Work queues filtered to that stage (spec case-list-search, `?stage=`).

#### Scenario: Queue by stage
- **GIVEN** Paolo Tan with two cases in review and one offer in his queue
- **WHEN** Home loads
- **THEN** it lists Review 2 and Offer 1, and Review opens Work queues showing only review cases

### Requirement: Shortcuts only to screens the role can open
The Home screen SHALL offer shortcuts only to the screens the user's role can open, decided by the same rule as the sidebar.

#### Scenario: Approver shortcuts
- **GIVEN** Rina Aquino on the Home screen
- **WHEN** the shortcuts render
- **THEN** there is no new application, booking or disbursement shortcut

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
