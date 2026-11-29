# assisted-application-stepper Specification

## Purpose

How staff capture a new assisted application in steps (customer, loan request, preview) and record the borrower's three consents in a final confirmation before the application is submitted for a decision.

## Requirements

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
The customer list on step 1 SHALL be searchable, sorted by last name, and show each customer as "Last, First Middle | <outcome>: <reason>": the planned demo result and a plain-words why, never a rule code; with no demo hint, the name only. After a pick, the step SHALL show as read-only text the name parts, Customer ID, CIF (or "New to bank"), birth date with age, employer, declared income, obligations and the demo scenario line.

#### Scenario: Choose a customer
- **GIVEN** a branch officer on step 1
- **WHEN** they open the customer list and pick a customer
- **THEN** the list was sorted by last name with each customer shown as name and outcome (for example "Garcia, Lito Mendoza | Decline: credit score below 600"), and the step shows that customer's name parts, Customer ID, CIF, birth date with age and demo scenario as text, not as inputs

#### Scenario: Customer with no demo hint
- **GIVEN** a customer record with no demo hint
- **WHEN** the list is built
- **THEN** that customer is shown as "Last, First Middle" with no outcome

### Requirement: A customer with an open application
When the chosen customer already has an open application, the form SHALL show a dialog naming that application with "Open <application number>" and "Choose another customer"; it SHALL NOT redirect on its own. The API's duplicate refusal on save SHALL show the same dialog.

#### Scenario: Customer already has an open application
- **GIVEN** a loan officer on step 1
- **WHEN** they pick a customer whose application is still open (in the seed, Ana Dizon's draft)
- **THEN** a dialog says she already has an open application, "Open <her application number>" opens that case and "Choose another customer" keeps them on step 1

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

### Requirement: Search the customer list
When the customer list on step 1 opens, a search box SHALL take focus. Typing SHALL narrow the list to customers for whom every word typed appears in their last, first or middle name, Customer ID or CIF, ignoring case, extra spaces and accents, keeping last name order. With no match the list SHALL say "No customer matches" with the typed text. Clearing the search SHALL show every customer again.

#### Scenario: Search by name
- **GIVEN** a loan officer on step 1 with no customer chosen
- **WHEN** they open the customer list and type "garc"
- **THEN** the list shows only Garcia, Lito Mendoza, and picking him loads his core banking record

#### Scenario: Search by Customer ID or CIF
- **GIVEN** a loan officer on step 1
- **WHEN** they type "cust-005" and then, after clearing it, "0046612"
- **THEN** the first search shows only Ocampo, Ben Salazar and the second only Manalo, Jessa Rivera

#### Scenario: Search ignores case, spaces and accents
- **GIVEN** a loan officer on step 1
- **WHEN** they type "  SANTOS ", "maria villanueva" or "sántos"
- **THEN** Santos, Maria Villanueva is in the list each time

#### Scenario: No customer matches
- **GIVEN** a loan officer on step 1
- **WHEN** they type "zzz"
- **THEN** the list says "No customer matches" with "zzz", no customer can be picked, the chosen customer (if any) is unchanged, and clearing the search shows every customer again in last name order

### Requirement: Search length and an empty customer list
The search box SHALL keep at most 100 characters; anything typed or pasted past that is dropped. When there are no customers to show and nothing is typed, the list SHALL say "No customers to show".

#### Scenario: Search text over 100 characters
- **GIVEN** a loan officer with the customer list open
- **WHEN** they paste 120 characters into the search box
- **THEN** the box keeps the first 100 and the list says "No customer matches" with that text

#### Scenario: No customers to show
- **GIVEN** core banking returns no customers
- **WHEN** a loan officer opens the customer list without typing
- **THEN** the list says "No customers to show" and offers no customer to pick

### Requirement: Pick a customer by keyboard
In the open customer list, arrow keys SHALL move through the matches, Enter SHALL pick the highlighted customer, and Escape SHALL close the list without changing the chosen customer and return focus to the field.

#### Scenario: Pick by keyboard
- **GIVEN** a loan officer on step 1 using only the keyboard
- **WHEN** they open the customer list, type part of a name, move with the arrow keys and press Enter
- **THEN** the highlighted customer is chosen and their record loads; pressing Escape instead closes the list and keeps the previous choice

### Requirement: Search keeps the customer rules
Searching SHALL NOT send any request to the API. A customer picked from a search SHALL be handled exactly as one picked from the full list, including the open application dialog. While a saved draft is being edited, the customer field SHALL stay locked and its list SHALL NOT open. Roles that cannot see the form SHALL NOT see the search.

#### Scenario: Searching for a customer with an open application
- **GIVEN** a loan officer on step 1
- **WHEN** they search "dizon" and pick Ana Dizon, whose seeded draft is still open
- **THEN** the same open application dialog as picking from the full list appears, with "Open <her application number>" and "Choose another customer"

#### Scenario: Customer locked on a saved draft
- **GIVEN** a loan officer editing a saved draft
- **WHEN** they try to open the customer list
- **THEN** the field is locked, no list or search opens, and the draft's customer stays

#### Scenario: Approver cannot reach the customer search
- **GIVEN** an approver
- **WHEN** they open the new application address
- **THEN** no customer list or search is shown, as for the rest of the form

### Requirement: Reopen a finished step from the indicator
The step indicator SHALL let the user open a step that is done or current, keeping every value entered. A later step SHALL NOT open from the indicator; Next stays the only way forward.

#### Scenario: Back to Customer from Preview
- **GIVEN** a loan officer on Preview with a customer and PHP 150,000 over 24 months entered
- **WHEN** they choose Customer in the step indicator and then press Next twice
- **THEN** step 1 opens with the same customer, and Preview again shows PHP 150,000 over 24 months

#### Scenario: Later step is not a shortcut
- **GIVEN** a branch officer on step 1 with no customer chosen
- **WHEN** they try to choose Preview in the step indicator
- **THEN** Preview does not open and step 1 stays current

### Requirement: Demo hint only in the customer catalog
The planned outcome, reason and seeded request SHALL be returned only by the customer catalog, which only branch and loan officers may read. Case lists and case details MUST NOT carry them.

#### Scenario: Demo hint stays out of cases
- **GIVEN** a submitted application
- **WHEN** a loan officer reads the case list or the case detail
- **THEN** neither response carries the demo hint; only the customer catalog does

#### Scenario: Other roles cannot read the demo hint
- **GIVEN** Rina Aquino (approver), Marco Bautista (loan operations) or Ella Reyes (loan operations supervisor)
- **WHEN** they request the customer catalog
- **THEN** the API refuses with `403` `FORBIDDEN_ROLE` and the body carries no demo hint or outcome

### Requirement: Picking a customer fills the seeded request
Choosing a customer on a new application SHALL fill amount, tenor and purpose from that customer's seeded demo request; the officer MAY change them before submitting. Choosing another customer SHALL replace them with the new customer's request. A customer with no demo hint SHALL leave the loan request as it was. Next on step 2 SHALL stay on the step while any of them is empty. A saved draft that is reopened SHALL show the values it was saved with, not the seeded request.

#### Scenario: Picking a customer fills the request
- **GIVEN** a loan officer on step 1 of a new application
- **WHEN** they pick Santos, Maria Villanueva and press Next
- **THEN** step 2 shows PHP 150,000, 24 months and purpose Home improvement

#### Scenario: Choosing another customer replaces the request
- **GIVEN** step 1 of a new application with Maria Santos picked (PHP 150,000, 24 months, Home improvement)
- **WHEN** the officer picks Reyes, Joel Mercado instead and presses Next
- **THEN** step 2 shows PHP 200,000, 36 months and purpose Education

#### Scenario: Officer changes the filled request
- **GIVEN** step 2 filled from Maria Santos's seeded request
- **WHEN** the officer changes the amount to PHP 100,000 and saves a draft
- **THEN** the draft is saved with PHP 100,000

#### Scenario: Next with an empty loan request
- **GIVEN** a loan officer on step 2 who cleared amount, tenor and purpose
- **WHEN** they press Next
- **THEN** they stay on step 2 and each empty field shows its own message

#### Scenario: Reopened draft keeps its values
- **GIVEN** a draft saved with PHP 100,000 over 24 months for Maria Santos
- **WHEN** the officer reopens it
- **THEN** step 2 shows PHP 100,000 and 24 months, not the seeded PHP 150,000
