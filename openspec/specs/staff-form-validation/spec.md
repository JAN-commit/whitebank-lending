# staff-form-validation Specification

## Purpose

Staff forms check their fields before sending, show plain-language messages next to each field, and show server field
errors on the same fields, all built from one shared component library. A convenience layer only: the API stays the
authority for every rule. Code: `packages/ui/src/schemas/`, `packages/ui/src/components/ui/`, `packages/ui/src/ui.tsx`.

## Requirements

### Requirement: Client-side field validation before sending
Every staff form in the back office SHALL validate its fields with a Zod schema from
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

### Requirement: Money fields parse to integer centavos
A money field SHALL accept pesos with up to two decimals, optional thousands commas and an optional `PHP` prefix, and
the schema SHALL output integer centavos using `pesosToCentavos`. A value with more than two decimals, any other
letters or a negative sign MUST be a field error. No floating-point arithmetic SHALL be used on the value.

#### Scenario: Pesos with commas and centavos
- **GIVEN** the amount field
- **WHEN** the officer enters `150,000.50`
- **THEN** the validated value is `requestedAmountCentavos: 15000050`, an integer

#### Scenario: Three decimals
- **GIVEN** the amount field
- **WHEN** the officer enters `1000.005`
- **THEN** validation fails with a message on the amount field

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

### Requirement: Staff screens use the shared component library
The web and back office apps SHALL build their controls from `packages/ui` components built on shadcn/ui and
Radix. Raw `button`, `input`, `select` and `textarea` elements MUST NOT be used in `apps/*/app` or `apps/*/components`,
and `pnpm lint` SHALL fail if they are.

#### Scenario: Lint blocks a raw input
- **GIVEN** a page in `apps/backoffice/app` that renders a raw `<input>`
- **WHEN** `pnpm lint` runs
- **THEN** it fails and names the file and line

#### Scenario: Existing flows still work after the switch
- **GIVEN** the rebuilt components
- **WHEN** every Scenario in `credit-decision`, `referral-approval` and `loan-booking` is walked in the app
- **THEN** each one gives the same outcome as before this change
