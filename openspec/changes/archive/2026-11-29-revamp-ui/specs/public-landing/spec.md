# Spec Delta

## Purpose

The public landing page explains the WhiteBank personal loan journey and sends staff to the back office sign-in. It is shown on the customer site and at the back office and admin console roots to visitors who are not signed in, and collects no customer data.

## ADDED Requirements

### Requirement: Landing page content
The customer site home, and the back office root for a visitor who is not signed in, SHALL show a hero with a short value line, how it works (apply, decision, review, booking), key benefits, a short FAQ and a footer. All copy SHALL be synthetic WhiteBank text: no real bank names, no real people and no rate presented as a real offer.

#### Scenario: Visitor opens the site
- **GIVEN** the customer site is running
- **WHEN** a visitor opens the home page
- **THEN** the hero, the four how-it-works steps, the benefits, the FAQ and the footer are shown

#### Scenario: Signed-out visitor at the back office root
- **GIVEN** a visitor who is not signed in
- **WHEN** they open the back office root address
- **THEN** the same landing page is shown, not the sign-in form

#### Scenario: No real offer shown
- **GIVEN** the landing page
- **WHEN** its text is read
- **THEN** no interest rate or amount is presented as an offer and the footer says the site is a demo with synthetic data

### Requirement: Signed-in staff skip the landing page
A signed-in staff user who opens the back office root SHALL go to their Home screen without seeing the landing page.

#### Scenario: Signed-in staff at the back office root
- **GIVEN** Paolo Tan is signed in to the back office
- **WHEN** he opens the back office root address
- **THEN** he is on the Home screen

### Requirement: One call to action and no customer form
The page SHALL have one call to action, "Staff sign in", that opens the back office sign-in screen. It MUST NOT contain a form or field that collects customer data.

#### Scenario: Staff sign in
- **GIVEN** the landing page
- **WHEN** the visitor presses "Staff sign in"
- **THEN** the back office sign-in screen opens

#### Scenario: Staff sign in from the back office root
- **GIVEN** the landing page at the back office root
- **WHEN** the visitor presses "Staff sign in"
- **THEN** the sign-in screen of that same back office opens

#### Scenario: Nothing to submit
- **GIVEN** the landing page
- **WHEN** a visitor looks for a way to apply
- **THEN** there is no input field or submit button on the page

### Requirement: Usable at phone width
The page SHALL fit a 375 pixel wide screen without horizontal scrolling, with readable text and a call to action at least 44 pixels tall.

#### Scenario: Phone width
- **GIVEN** a 375 pixel wide viewport
- **WHEN** the landing page loads
- **THEN** there is no horizontal scroll and the "Staff sign in" button is fully visible

### Requirement: Admin console root when signed out
The admin console root SHALL show the same landing page to a visitor who is not signed in, with its staff sign-in link going to the admin console sign-in, and SHALL send a signed-in user to the simulators.

#### Scenario: Signed-out visitor at the admin console root
- **GIVEN** a visitor who is not signed in
- **WHEN** they open the admin console root
- **THEN** the landing page is shown and "Staff sign in" opens the admin console sign-in screen

#### Scenario: Signed-in user at the admin console root
- **GIVEN** Ella Reyes signed in to the admin console
- **WHEN** she opens the admin console root
- **THEN** the simulators screen opens and the landing page is not shown
