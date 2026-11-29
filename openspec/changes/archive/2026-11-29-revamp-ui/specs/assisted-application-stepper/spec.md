# Spec Delta

## Purpose

How staff capture a new assisted application in steps (customer, loan request, preview) and record the borrower's three consents in a final confirmation before the application is submitted for a decision.

## ADDED Requirements

### Requirement: Three steps with a progress indicator
The new application screen SHALL show three steps, Customer, Loan request and Preview, with an indicator of the current step and the steps done. Next SHALL move forward only when the current step's fields are valid; Back SHALL return to the previous step and keep every value entered.

#### Scenario: Next with no customer
- **GIVEN** a branch officer on step 1 Customer
- **WHEN** they press Next without choosing a customer
- **THEN** they stay on step 1 and the customer field shows its message

#### Scenario: Back keeps the values
- **GIVEN** a loan officer on step 2 who entered PHP 150,000 over 24 months
- **WHEN** they press Back and then Next
- **THEN** step 2 still shows PHP 150,000 and 24 months

### Requirement: Customer step shows the core banking record
The customer list on step 1 SHALL be sorted by last name and show each synthetic customer as "Last, First Middle" with the demo outcome they are set up for and, where the outcome has one, a short reason (for example "Refer: thin file"). After a customer is chosen, the step SHALL show, as read-only text, the last, first and middle name, Customer ID, CIF (or "New to bank"), birth date with age, employer, declared monthly income and monthly obligations.

#### Scenario: Choose a customer
- **GIVEN** a branch officer on step 1
- **WHEN** they open the customer list and pick a customer
- **THEN** the list was sorted by last name with each customer's demo outcome, and the step shows that customer's name parts, Customer ID, CIF and birth date with age as text, not as inputs

### Requirement: A customer with an open application
When the chosen customer already has an open application, the form SHALL show a dialog naming that application with "Open <application number>" and "Choose another customer"; it SHALL NOT redirect on its own. The API's duplicate refusal on save SHALL show the same dialog.

#### Scenario: Customer already has an open application
- **GIVEN** a loan officer on step 1
- **WHEN** they pick Paulo Esguerra, whose APP-1022 is open
- **THEN** a dialog says he already has an open application, "Open APP-1022" opens that case and "Choose another customer" keeps them on step 1

#### Scenario: API refuses a duplicate on save
- **GIVEN** a customer whose open application is not in the officer's loaded list
- **WHEN** the officer saves a draft for that customer and the API refuses it as a duplicate
- **THEN** the same dialog names the open application instead of an error banner

### Requirement: Purpose is a required choice
The loan request step SHALL ask for the purpose as a required list of synthetic purposes plus "Other"; choosing "Other" SHALL show a required text field for the purpose (up to 200 characters), and that text is what is saved.

#### Scenario: Next with no purpose
- **GIVEN** a loan officer on step 2 with amount and tenor filled
- **WHEN** they press Next without choosing a purpose
- **THEN** they stay on step 2 and Purpose shows "Choose the loan purpose"

### Requirement: Save a draft from any step
Save draft SHALL be available on every step and SHALL save what is entered so far without requiring later steps. It SHALL NOT send the consents, so consents already recorded on the draft stay as they are.

#### Scenario: Draft from step 1
- **GIVEN** a loan officer who chose a customer on step 1
- **WHEN** they press Save draft
- **THEN** a draft is saved and a toast says "Draft saved"

#### Scenario: Save draft keeps recorded consents
- **GIVEN** a draft whose three consents are already recorded
- **WHEN** the officer changes the purpose and presses Save draft
- **THEN** the three consents stay recorded and no consent is withdrawn in the case history

### Requirement: Preview before submitting
Step 3 Preview SHALL show the customer, product, amount, tenor, purpose and the indicative monthly installment as read-only text, with Back to change them and Submit to continue.

#### Scenario: Preview shows the terms
- **GIVEN** a loan officer who entered Rafael Gomez, PHP 400,000 over 36 months
- **WHEN** they reach Preview
- **THEN** the page shows those values as text with no editable field

### Requirement: Consents in a confirmation before submit
Submit on Preview SHALL open a confirmation with the three borrower consents (credit check, data processing, terms), ticked only when already recorded on the draft. The application SHALL be submitted only when all three are ticked and the user confirms; cancelling SHALL send nothing. The API still refuses a submission without all three consents.

#### Scenario: Submit with all consents
- **GIVEN** the consent confirmation is open
- **WHEN** the officer ticks all three consents and confirms
- **THEN** the application is submitted for a decision, a toast says it was submitted, and its case screen opens

#### Scenario: A consent missing
- **GIVEN** the consent confirmation is open
- **WHEN** the officer ticks two consents and confirms
- **THEN** nothing is sent and the consent group shows "All three consents are needed to submit"

#### Scenario: Cancel the confirmation
- **GIVEN** the consent confirmation is open
- **WHEN** the officer presses Cancel
- **THEN** nothing is sent and they are back on Preview with every value kept

#### Scenario: API refuses a submission without consent
- **GIVEN** a direct API call on a draft with no consents
- **WHEN** it asks to submit the draft
- **THEN** the API refuses it and the draft is not submitted

### Requirement: Only capturing roles see the form
The new application screen SHALL show the stepper only to branch and loan officers; any other role SHALL see a short note and no form.

#### Scenario: Approver opens the address
- **GIVEN** Rina Aquino signed in
- **WHEN** she opens the new application address directly
- **THEN** no form is shown and the note says new applications are captured by branch and loan officers
