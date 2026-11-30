# loan-application Specification

## Purpose

Staff create, edit and submit a personal loan application through the API: who may do it, product limits, completeness, borrower consents, one open application per customer and product, and the case history of each step. Submitting pins the rule set and runs the automated decision (credit-decision).

## Requirements

### Requirement: Only capturing roles create, edit and submit
Only a branch officer or a loan officer SHALL create, edit or submit an application. Any other role SHALL get `403 FORBIDDEN_ROLE` and nothing SHALL change.

#### Scenario: Approver or loan ops creates an application
- **GIVEN** Rina Aquino, approver, and Marco Bautista, loan ops
- **WHEN** either sends a create request for a seeded customer and the personal loan product
- **THEN** the API returns `403 FORBIDDEN_ROLE` and no application is created

#### Scenario: Approver edits or submits a draft
- **GIVEN** a draft created by Paolo Tan, loan officer
- **WHEN** Rina Aquino sends an edit or a submit for it
- **THEN** the API returns `403 FORBIDDEN_ROLE` and the draft is unchanged

#### Scenario: Branch officer captures and submits
- **GIVEN** Grace Lim, branch officer
- **WHEN** she creates a complete application with all three consents and submits it
- **THEN** both succeed, the application's channel is Branch, and the submission is recorded under her name and role

### Requirement: Create a draft
Creating an application SHALL save it as a Draft with a new application number (`APP-` and a number), the creating user and channel Branch, or channel Email intake when it comes from partner intake. The customer and product SHALL exist; an unknown one SHALL be refused with `400` and a field error on that field. Amount, tenor, purpose and consents MAY be left out.

#### Scenario: Unknown customer or product
- **GIVEN** Paolo Tan, loan officer
- **WHEN** he creates an application with a customer id or a product id that does not exist
- **THEN** the API returns `400 VALIDATION_FAILED` with an error on `applicantId` or `productId`, and no application is created

#### Scenario: Incomplete draft is saved
- **GIVEN** Paolo Tan, loan officer
- **WHEN** he creates an application with only the customer, product and amount PHP 150,000
- **THEN** it is saved as a Draft and reopening it shows the amount

#### Scenario: Intake draft channel
- **GIVEN** Paolo Tan uploads the Cordillera Foods spreadsheet
- **WHEN** the drafts are created
- **THEN** each has channel Email intake

### Requirement: Terms within product limits on every save
On create and edit, amount (centavos) and tenor (months) SHALL be whole numbers within the chosen product's limits (personal loan PHP 20,000 to 500,000, 6 to 36 months; home loan PHP 1M to 15M, 60 to 240 months). A value outside SHALL get `400 VALIDATION_FAILED` on that field, saving nothing. The message SHALL name the product's limits when the value passes the basic checks (whole, from 1 up to PHP 1,000,000,000 or 600 months); otherwise it is generic.

#### Scenario: Out of limits on create
- **GIVEN** Paolo Tan, loan officer
- **WHEN** he creates an application with amount 0, PHP 19,999 or PHP 500,001, or tenor 5 or 37 months
- **THEN** the API returns `400 VALIDATION_FAILED` with an error on the amount or tenor field

#### Scenario: Message names the product limits
- **GIVEN** Paolo Tan, loan officer
- **WHEN** he creates an application with amount PHP 500,001
- **THEN** the error on the amount says "Amount must be between ₱20,000.00 and ₱500,000.00"

#### Scenario: Money that is not whole centavos
- **GIVEN** Paolo Tan, loan officer
- **WHEN** he sends an amount with a fraction of a centavo
- **THEN** the API returns `400 VALIDATION_FAILED` and no application is created

#### Scenario: Out of limits on edit
- **GIVEN** a draft for PHP 150,000 over 24 months
- **WHEN** Paolo Tan edits the amount to PHP 600,000
- **THEN** the API returns `400 VALIDATION_FAILED` with an error on the amount, and the draft keeps PHP 150,000

#### Scenario: Home loan limits
- **GIVEN** Paolo Tan creating a home loan draft for Carlo Mendoza
- **WHEN** he sends PHP 500,000 or 30 months
- **THEN** the API returns `400 VALIDATION_FAILED` and the amount message names ₱1,000,000.00 and ₱15,000,000.00

### Requirement: Purpose length and unknown fields
A given purpose SHALL be at most 200 characters, and a request with a field the API does not know SHALL be refused. Both SHALL return `400` and save nothing.

#### Scenario: Purpose too long or an unknown field
- **GIVEN** Paolo Tan, loan officer
- **WHEN** he creates an application with a 201-character purpose, or with a field the API does not know
- **THEN** the API returns `400` and no application is created

### Requirement: Only a draft can be edited or submitted
Editing or submitting an application that is not a Draft SHALL be refused with `409 INVALID_STATE` and a message naming the current stage; nothing SHALL change.

#### Scenario: Edit after submit
- **GIVEN** an application that was submitted and decided
- **WHEN** Paolo Tan sends an edit changing its amount
- **THEN** the API returns `409 INVALID_STATE` and the amount is unchanged

#### Scenario: Submit twice
- **GIVEN** an application that was submitted and decided
- **WHEN** Paolo Tan submits it again
- **THEN** the API returns `409 INVALID_STATE` and no second decision is recorded

### Requirement: Submit needs a complete application
Submitting SHALL be refused with `400 VALIDATION_FAILED` unless the draft has an amount, a tenor, a purpose, all three borrower consents (credit bureau check, data processing, terms) and, when a payslip scan shows an income mismatch, the officer's income choice (`branch-assisted-capture`). The response SHALL list every missing item as a field error, and the draft SHALL stay a Draft with what was saved.

#### Scenario: Incomplete draft is refused on submit
- **GIVEN** a draft with only an amount
- **WHEN** Paolo Tan submits it
- **THEN** the API returns `400` with errors on tenor, purpose and each of the three consents, and the draft is still a Draft with its amount

#### Scenario: One consent missing
- **GIVEN** a complete draft with the credit check and data processing consents but not the terms consent
- **WHEN** Paolo Tan submits it
- **THEN** the API returns `400` with one error, "Borrower consent required: Terms and conditions"

#### Scenario: Income choice missing
- **GIVEN** Liza Navarro's complete draft with a payslip mismatch and no income choice
- **WHEN** Grace Lim submits it
- **THEN** the API returns `400` with an error on the income choice and the draft is still a Draft

### Requirement: Consents are recorded one by one
Each of the three consents SHALL be stored with its own time, plus the consent version and channel. Ticking a consent on create or edit SHALL record it; unticking one on a draft SHALL withdraw it. The application SHALL count as fully consented only while all three are on record.

#### Scenario: Consents recorded and withdrawn
- **GIVEN** a draft with all three consents
- **WHEN** Paolo Tan withdraws the data processing consent and submits
- **THEN** the submit is refused with an error on data processing only, the case history shows the withdrawal, and the draft is no longer fully consented

#### Scenario: Consents given in two steps
- **GIVEN** a draft with no consents
- **WHEN** Paolo Tan records two consents, then the third, then submits
- **THEN** the submit succeeds, each consent has its own time, and the application shows consent version `PL-CONSENT-v2` and the assisted branch channel

### Requirement: One open application per customer and product
Creating an application SHALL be refused with `409 DUPLICATE_APPLICATION` when the customer already has an application for the same product that is not Declined or Disbursed. The response SHALL name the existing application number and id. Requests that arrive at the same time SHALL still create only one.

#### Scenario: Second open application
- **GIVEN** a seeded customer with an open draft
- **WHEN** Paolo Tan creates another application for that customer and product
- **THEN** the API returns `409 DUPLICATE_APPLICATION` naming the existing application, and the message says to continue that one

#### Scenario: New application after a decline
- **GIVEN** a customer whose only application was declined
- **WHEN** Paolo Tan creates a new application for them
- **THEN** it is created

#### Scenario: Concurrent creates
- **GIVEN** a customer with no open application
- **WHEN** three create requests for that customer arrive at the same time
- **THEN** exactly one succeeds, the other two get `409`, and the customer has one application

### Requirement: Submit pins the rule set and runs the decision
A successful submit SHALL move the draft to Submitted, store the product's active rule set version on the application, and run the automated decision in the same request. The response SHALL be the case after the decision.

#### Scenario: Submit and decide
- **GIVEN** a complete draft for a customer who meets every rule, PHP 150,000 over 24 months
- **WHEN** Paolo Tan submits it
- **THEN** the response shows the application Approved, with the rule set version stored on both the application and the decision

### Requirement: Every intake change is in the case history
Creating a draft, editing its terms, recording or withdrawing consents, and submitting SHALL each add a case history row with who did it and when. Creating and submitting SHALL also record the stage before and after.

#### Scenario: History of a submitted application
- **GIVEN** an application created with all consents and submitted by Paolo Tan
- **WHEN** the case is opened
- **THEN** its history starts with application created, consent recorded and application submitted, each with Paolo Tan's name and a time

#### Scenario: Draft edit is logged
- **GIVEN** a draft for PHP 150,000
- **WHEN** Paolo Tan edits the amount to PHP 200,000
- **THEN** the case history has a draft updated row by Paolo Tan with the new amount
