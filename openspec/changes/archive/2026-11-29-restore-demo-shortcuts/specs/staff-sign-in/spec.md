## REMOVED Requirements

### Requirement: No demo user shortcut
**Reason**: Andrei asked for one-click demo accounts on 29 Nov 2026 to speed up the Demo Day walk.
**Migration**: Replaced by "Demo accounts fill the form". The API part (no public staff list) is kept there.

## ADDED Requirements

### Requirement: Demo accounts fill the form
In every build, a "Demo accounts" button SHALL open a dialog with one button per seeded staff user, grouped under the role and showing the name. Picking one SHALL close the dialog, fill the email and the shared test password, and clear any failure message. It MUST NOT send the sign-in request. Closing the dialog without a pick SHALL leave the fields as they were.

#### Scenario: Pick a demo account
- **GIVEN** the sign-in screen with both fields empty
- **WHEN** the user presses "Demo accounts" and picks "Paolo Tan, Loan officer" in the dialog
- **THEN** the dialog closes, the email field shows `paolo.tan@whitebank.test`, the password field holds the shared test password, and no request has been sent

#### Scenario: Close the dialog without a pick
- **GIVEN** the sign-in screen with `rina.aquino` typed in the email field
- **WHEN** the user opens Demo accounts and closes it with Close or Escape
- **THEN** the email field still shows `rina.aquino` and the password field is unchanged

#### Scenario: Demo account then sign in
- **GIVEN** the user pressed "Rina Aquino, Approver"
- **WHEN** they press Sign in
- **THEN** they land on Home as Rina Aquino

#### Scenario: Demo account after a failed sign-in
- **GIVEN** the screen shows "Email or password is incorrect"
- **WHEN** the user presses a demo account
- **THEN** the message is cleared and the fields hold that account's email and password

#### Scenario: Every seeded staff user has a button
- **GIVEN** the seeded staff users
- **WHEN** the demo account list is compared with them
- **THEN** each seeded user appears once, and no account that is not seeded appears

### Requirement: No public staff list
The API MUST NOT expose a public list of staff users: a request for the former demo users list SHALL be answered as an unknown route and its body MUST NOT contain any staff email.

#### Scenario: Public staff list is gone
- **GIVEN** a caller with no session
- **WHEN** it requests `GET /api/auth/demo-users`
- **THEN** the API answers `404` and the body contains no `@whitebank.test` address
