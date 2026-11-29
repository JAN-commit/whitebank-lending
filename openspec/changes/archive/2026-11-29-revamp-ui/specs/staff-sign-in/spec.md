# Spec Delta

## Purpose

How staff sign in to the back office and admin console: the form, its messages, and where each role lands. The API stays the authority for credentials, tokens and rate limits; this screen only presents them.

## ADDED Requirements

### Requirement: Email and password sign-in form
The back office and admin console SHALL show a sign-in form with a labeled email field, a labeled password field with a show/hide toggle, and a submit button that shows a loading state and cannot be pressed twice while signing in. The form MUST NOT send the request while a field is invalid, and SHALL show each field's message next to that field.

#### Scenario: Empty fields
- **GIVEN** the sign-in screen
- **WHEN** the user submits with the email and password empty
- **THEN** no request is sent and each field shows its own message

#### Scenario: Email not in email format
- **GIVEN** the sign-in screen
- **WHEN** the user enters `rina.aquino` as the email and any password and submits
- **THEN** no request is sent and the email field shows "Enter a valid email address"

#### Scenario: Show the password
- **GIVEN** the user has typed a password
- **WHEN** they press the show/hide toggle
- **THEN** the password is shown as plain text, and pressing it again hides it

### Requirement: One generic message for bad credentials
When the API rejects the credentials, the screen SHALL show "Email or password is incorrect" in one place, MUST NOT mark either field as the wrong one, and MUST NOT show the error code.

#### Scenario: Wrong password
- **GIVEN** a seeded user's email
- **WHEN** the user submits a wrong password
- **THEN** the screen shows "Email or password is incorrect", no field is marked wrong, and `INVALID_CREDENTIALS` is not shown

#### Scenario: Unknown email
- **GIVEN** an email that belongs to no user
- **WHEN** the user submits it with any password
- **THEN** the screen shows the same "Email or password is incorrect" message

### Requirement: Rate limit and session timeout messages
When sign-in is refused for too many attempts the screen SHALL show "Too many attempts. Try again in N seconds." with the wait the API returned, or "Try again in a minute." when it returned none. When a signed-in user's session is no longer accepted by the API, they SHALL be sent to sign-in with "Your session has ended. Please sign in again."

#### Scenario: Too many attempts
- **GIVEN** the API refuses sign-in with `429` and a wait of 42 seconds
- **WHEN** the user submits
- **THEN** the screen shows "Too many attempts. Try again in 42 seconds." and `RATE_LIMITED` is not shown

#### Scenario: Session expired
- **GIVEN** a signed-in user whose token the API no longer accepts
- **WHEN** their next screen loads data and gets `401`
- **THEN** they are on the sign-in screen with "Your session has ended. Please sign in again."

### Requirement: Redirect by role after sign-in
After a successful sign-in on the back office every role SHALL land on the Home screen, which shows that role's own work. In the admin console every role lands on the simulators screen.

#### Scenario: Approver signs in
- **GIVEN** the approver Rina Aquino
- **WHEN** she signs in on the back office with the right password
- **THEN** she lands on the Home screen showing the cases waiting for her approval

#### Scenario: Loan operations supervisor signs in
- **GIVEN** the supervisor Ella Reyes
- **WHEN** she signs in on the back office
- **THEN** she lands on the Home screen showing the bookings to prepare and to check

#### Scenario: Supervisor signs in to the admin console
- **GIVEN** the supervisor Ella Reyes
- **WHEN** she signs in on the admin console
- **THEN** she lands on the simulators screen

### Requirement: Demo users hint only outside production
The sign-in screen SHALL offer a "Demo users" button that opens a dialog listing the seeded synthetic users and the shared demo password. It SHALL be shown in development builds and in a production build only when the demo flag is set at build time; otherwise it MUST NOT be rendered.

#### Scenario: Development build
- **GIVEN** the back office running with `pnpm dev`
- **WHEN** the sign-in screen opens
- **THEN** a "Demo users" button is shown, and clicking it opens a dialog that lists the seeded users by role; choosing one fills the form and closes the dialog

#### Scenario: Production build without the flag
- **GIVEN** a production build with the demo flag unset
- **WHEN** the sign-in screen opens
- **THEN** no demo users hint is rendered

### Requirement: Sign-out goes to the sign-in screen
Signing out from the back office or the admin console SHALL clear the stored session and open that app's sign-in screen directly, with no signed-in screen shown in between. The sign-in screen SHALL have a top bar with the WhiteBank brand and a "Back to home" link to the app's root.

#### Scenario: Sign out from the back office
- **GIVEN** Paolo Tan signed in to the back office
- **WHEN** he chooses Sign out
- **THEN** the sign-in screen opens and the browser Back button does not show his cases again without signing in

#### Scenario: Back to home from sign-in
- **GIVEN** a visitor on the back office sign-in screen
- **WHEN** they choose "Back to home" in the top bar
- **THEN** the landing page at the back office root opens
