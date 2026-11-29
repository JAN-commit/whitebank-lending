# Spec Delta

## ADDED Requirements

### Requirement: Session note only when a session really ended
The sign-in screen SHALL show "Your session has ended" only when a stored session was refused by the API. Opening a staff screen with no stored session, for example with Back after signing out, SHALL go to sign-in with no note.

#### Scenario: Back after sign-out
- **GIVEN** Paolo Tan who just signed out
- **WHEN** he presses the browser Back button
- **THEN** the sign-in screen shows no "session has ended" note

#### Scenario: Expired session still explained
- **GIVEN** a stored session that the API refuses
- **WHEN** a staff screen calls the API
- **THEN** the sign-in screen opens with the "session has ended" note
