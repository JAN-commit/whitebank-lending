## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Loan request starts empty
**Reason**: Andrei asked on 29 Nov 2026 for the seeded request to be filled on pick, to speed up the demo.
**Migration**: Replaced by "Picking a customer fills the seeded request".

## ADDED Requirements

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
