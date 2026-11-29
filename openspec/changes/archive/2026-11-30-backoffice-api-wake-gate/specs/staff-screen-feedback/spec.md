# Spec Delta

## ADDED Requirements

### Requirement: Wait for the server when the back office opens
Before showing any back office screen except the root address, including sign-in, the back office SHALL check once that the API answers. Until it does, the app SHALL show only "Please wait, connecting to the server..." and check again every few seconds. After about 90 seconds with no answer it SHALL show "Cannot reach the server" with a retry button that starts the wait again. The check MUST send no session token.

#### Scenario: API waking up
- **GIVEN** the API is asleep and takes 60 seconds to answer
- **WHEN** a user opens the back office sign-in screen
- **THEN** "Please wait, connecting to the server..." shows, no sign-in form shows, and the sign-in form appears once the API answers, with no reload by the user

#### Scenario: API already up
- **GIVEN** the API answers at once
- **WHEN** a signed-in user opens a back office screen
- **THEN** the screen shows without a "Please wait" message

#### Scenario: API never answers
- **GIVEN** the API is not running
- **WHEN** a user opens the back office and 90 seconds pass
- **THEN** "Please wait" is replaced by "Cannot reach the server" with a retry button, and no raw error code shows

#### Scenario: Retry after giving up
- **GIVEN** "Cannot reach the server" shows after the wait and the API has since started
- **WHEN** the user presses retry
- **THEN** "Please wait, connecting to the server..." shows again and the requested screen appears once the API answers

#### Scenario: API answers with an error
- **GIVEN** the API is running but its health check fails because the database is down
- **WHEN** a user opens the back office
- **THEN** it keeps showing "Please wait, connecting to the server..." for up to 90 seconds and does not show any screen

#### Scenario: Signed-out user on a protected screen
- **GIVEN** no one is signed in and the API is waking up
- **WHEN** a user opens the Work queues address directly
- **THEN** "Please wait, connecting to the server..." shows first, and once the API answers the user is sent to sign in as before, with no case data shown

#### Scenario: Landing page while the API sleeps
- **GIVEN** a visitor who is not signed in and the API is asleep
- **WHEN** they open the back office root address and then press Sign in
- **THEN** the landing page shows at once with no "Please wait" message, and after Sign in "Please wait, connecting to the server..." shows until the API answers, then the sign-in form

## MODIFIED Requirements

### Requirement: Loading, empty and error states on lists and case detail
Every list and the case detail screen SHALL show a loading placeholder while data loads, a plain empty message when there is nothing to show, and an error message with a retry when loading fails.

#### Scenario: Empty queue
- **GIVEN** an approver with no cases waiting
- **WHEN** the approvals screen loads
- **THEN** it shows an empty message instead of an empty table

#### Scenario: API unreachable
- **GIVEN** the back office opened while the API was up, and the API has since stopped
- **WHEN** a list screen loads
- **THEN** it shows "Cannot reach the server" with a retry button
