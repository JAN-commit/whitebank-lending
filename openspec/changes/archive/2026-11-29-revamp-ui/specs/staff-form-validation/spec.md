# Spec Delta

## MODIFIED Requirements

### Requirement: Client-side field validation before sending
Every staff form in the back office and admin console SHALL validate its fields with a Zod schema from
`packages/ui/src/schemas/` through react-hook-form, and MUST NOT send the request while any field is invalid. Each
invalid field SHALL show its own message next to the field. Client validation is a convenience only: the API MUST keep
its own validation and still reject the same input.

#### Scenario: Required field left empty
- **GIVEN** a branch officer on step 1 of the new application form
- **WHEN** they press Next without choosing a customer
- **THEN** validation fails with a message on the customer field

#### Scenario: Amount outside product limits
- **GIVEN** a product with a minimum of PHP 20,000
- **WHEN** the officer enters 10000 as the amount on step 2 and presses Next
- **THEN** validation fails with the allowed range as the message on the amount field

#### Scenario: Override reason note too short
- **GIVEN** a loan officer recommending terms different from the engine suggestion
- **WHEN** they pick a reason code and enter a note shorter than 10 characters
- **THEN** validation fails with a message on the note field

#### Scenario: Server still rejects when the client check is skipped
- **GIVEN** a direct API call that bypasses the form
- **WHEN** it posts an application with `requestedAmountCentavos: 0`
- **THEN** the API returns `400 VALIDATION_FAILED` with a field error on `requestedAmountCentavos`

### Requirement: Server field errors land on the same field
When the API returns `400 VALIDATION_FAILED` with `errors[].field`, the form SHALL show each message on the field with
that name. An error for a field the form does not show, and any other error code, SHALL show in the form's error banner
with its plain-language title. Raw codes MUST NOT appear in user-facing text.

#### Scenario: Server field error mapped
- **GIVEN** the client schema passes but the API rejects `purpose` as too long
- **WHEN** the form submits
- **THEN** the purpose field gets the server message and no other field gets an error

#### Scenario: Business rule error goes to the banner
- **GIVEN** two approvers have the same recommended case open and the first one approves it
- **WHEN** the second approver submits a decision on it
- **THEN** the API returns `409 INVALID_STATE` and the form shows "Action not available right now" in the banner, and `INVALID_STATE` is not shown

#### Scenario: Wrong role still blocked by the API
- **GIVEN** a loan ops user, who is not shown the recommendation form
- **WHEN** they send a valid recommendation to the API directly
- **THEN** the API returns `403 FORBIDDEN_ROLE`, and that error's plain-language title is "Not allowed for your role"
