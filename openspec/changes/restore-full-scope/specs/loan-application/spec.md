## MODIFIED Requirements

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
