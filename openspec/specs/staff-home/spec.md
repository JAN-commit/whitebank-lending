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
For branch officers, loan officers, approvers and loan operations, the Home screen SHALL list up to five cases from the user's own queue, oldest SLA first, each with applicant, amount, status label and time left, and each opening its case. With none it SHALL show a plain empty message. Other roles get the Home of "Home for the restored roles".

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
For branch officers, loan officers, approvers and loan operations, the Home screen SHALL count the user's own queue by stage, in lifecycle order, and each stage SHALL open Work queues filtered to that stage (spec case-list-search, `?stage=`).

#### Scenario: Queue by stage
- **GIVEN** Paolo Tan with two cases in review and one offer in his queue
- **WHEN** Home loads
- **THEN** it lists Review 2 and Offer 1, and Review opens Work queues showing only review cases

#### Scenario: No queue by stage for credit risk
- **GIVEN** Celia Ortiz (credit risk) signed in
- **WHEN** Home loads
- **THEN** there is no queue by stage

### Requirement: Shortcuts only to screens the role can open
The Home screen SHALL offer shortcuts only to the screens the user's role can open, decided by the same rule as the sidebar.

#### Scenario: Approver shortcuts
- **GIVEN** Rina Aquino on the Home screen
- **WHEN** the shortcuts render
- **THEN** there is no new application, booking or disbursement shortcut

### Requirement: Home has one primary action for the role
Home SHALL show one primary action in its header, chosen by role: New application for branch and loan officers,
Approvals for approvers, Booking for loan operations, AML escalations for compliance,
Decisioning for credit risk and the tenant admin, and the collector queue for collections.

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

#### Scenario: Compliance Home action
- **GIVEN** Diane Yu signed in
- **WHEN** Home loads
- **THEN** the header's primary action opens AML escalations and there is no "New application" action

#### Scenario: Credit risk Home action
- **GIVEN** Celia Ortiz signed in
- **WHEN** Home loads
- **THEN** the header's primary action opens Decisioning

#### Scenario: Tenant admin Home action
- **GIVEN** Leo Santiago signed in
- **WHEN** Home loads
- **THEN** the header's primary action opens Decisioning and there is no "New application" action

#### Scenario: Collections Home action
- **GIVEN** Jun Ramos signed in
- **WHEN** Home loads
- **THEN** the header's primary action opens the collector queue

### Requirement: Home for the restored roles
For compliance, credit risk, the tenant admin and collections, Home SHALL show their own work instead of case counts:
open AML escalations for compliance; rule sets in review and the automation state for credit risk and the tenant
admin; delinquent accounts by bucket and promises due today for collections. It MUST NOT show case work they cannot do.

#### Scenario: Compliance Home
- **GIVEN** Ramon Cruz's escalation is `OPEN` and Diane Yu signs in
- **WHEN** Home loads
- **THEN** it shows 1 open AML escalation and no "Next cases to act on" list

#### Scenario: Collections Home before the feed
- **GIVEN** no feed loaded and Jun Ramos signs in
- **WHEN** Home loads
- **THEN** it says no delinquent accounts are loaded yet and offers "Load feed"
