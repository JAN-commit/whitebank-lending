## MODIFIED Requirements

### Requirement: Customer step shows the core banking record
The customer list on step 1 SHALL be searchable, sorted by last name and show each synthetic customer as "Last, First Middle" with the demo outcome they are set up for and, where the outcome has one, a short reason (for example "Refer: thin file"). After a customer is chosen, the step SHALL show, as read-only text, the last, first and middle name, Customer ID, CIF (or "New to bank"), birth date with age, employer, declared monthly income and monthly obligations.

#### Scenario: Choose a customer
- **GIVEN** a branch officer on step 1
- **WHEN** they open the customer list and pick a customer
- **THEN** the list was sorted by last name with each customer's demo outcome, and the step shows that customer's name parts, Customer ID, CIF and birth date with age as text, not as inputs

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

## ADDED Requirements

### Requirement: Search the customer list
When the customer list on step 1 opens, a search box SHALL take focus. Typing SHALL narrow the list to customers for whom every word typed appears in their last, first or middle name, Customer ID or CIF, ignoring case, extra spaces and accents, keeping last name order and the demo outcome. With no match the list SHALL say "No customer matches" with the typed text. Clearing the search SHALL show every customer again.

#### Scenario: Search by name
- **GIVEN** a loan officer on step 1 with no customer chosen
- **WHEN** they open the customer list and type "garc"
- **THEN** the list shows only Garcia, Lito Mendoza with his demo outcome, and picking him loads his core banking record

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
