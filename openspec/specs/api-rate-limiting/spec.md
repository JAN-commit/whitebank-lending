# api-rate-limiting Specification

## Purpose

Limits how many requests one client address can send to the API in a time window, with a stricter limit on sign-in,
so password guessing and request floods are slowed down. Code: `apps/api/src/app.module.ts`, `apps/api/src/main.ts`,
`packages/base/src/auth/`, `packages/core/src/problem-details.filter.ts`.

## Requirements

### Requirement: Per-IP request limit on every API route
The system SHALL count requests per client IP and per route over a window of `THROTTLE_TTL_MS` milliseconds (default 60000) and
MUST reject any request beyond `THROTTLE_LIMIT` (default 300) in that window, on every route under `/api`, whether or
not the caller is signed in. The limit check SHALL run before the authentication check. A rejected request MUST NOT
change any data.

#### Scenario: Under the limit
- **GIVEN** the API runs with `THROTTLE_LIMIT=5`
- **WHEN** a signed-in loan officer sends 5 `GET /api/applications` requests in one window
- **THEN** every response is `200`

#### Scenario: Over the limit
- **GIVEN** the API runs with `THROTTLE_LIMIT=5`
- **WHEN** the same client sends a 6th `GET /api/applications` in the same window
- **THEN** the API returns `429` with `code: RATE_LIMITED`

#### Scenario: Unauthenticated flood is limited
- **GIVEN** the API runs with `THROTTLE_LIMIT=5`
- **WHEN** a client with no token sends 6 requests to a protected route in one window
- **THEN** the first 5 return `401 UNAUTHENTICATED` and the 6th returns `429 RATE_LIMITED`

#### Scenario: Rejected write does not change data
- **GIVEN** the API runs with `THROTTLE_LIMIT=5` and a signed-in loan officer has sent 5 invalid
  `POST /api/applications` requests in one window (each `400`, nothing stored)
- **WHEN** they post a valid new application in the same window
- **THEN** the API returns `429`, and the application and case activity row counts are the same as before the first
  request

#### Scenario: Window resets
- **GIVEN** a client got `429` in one window
- **WHEN** the window has passed and it sends the same request
- **THEN** the request is handled normally

### Requirement: Stricter limit on sign-in
The system SHALL apply a separate limit of `THROTTLE_LOGIN_LIMIT` (default 10) per client IP per window to
`POST /api/auth/login`, counting both successful and failed attempts. Wrong credentials SHALL still return
`401 INVALID_CREDENTIALS` while under the limit.

#### Scenario: Repeated wrong passwords
- **GIVEN** the API runs with `THROTTLE_LOGIN_LIMIT=3`
- **WHEN** a client posts 3 sign-ins with a wrong password and then a 4th with the correct password in one window
- **THEN** the first 3 return `401 INVALID_CREDENTIALS` and the 4th returns `429 RATE_LIMITED` with no token

#### Scenario: Sign-in limit is stricter than the general limit
- **GIVEN** the API runs with `THROTTLE_LIMIT=100` and `THROTTLE_LOGIN_LIMIT=3`
- **WHEN** a client posts 4 sign-ins in one window
- **THEN** the 4th returns `429` although the general limit is not reached

### Requirement: 429 response contract
A rejected request SHALL return status `429` with content type `application/problem+json` and an RFC 9457 body with
`code: RATE_LIMITED`, a plain-language `detail`, and `retryAfterSeconds` as a positive integer. The response MUST carry a
`Retry-After` header with the same number of seconds.

#### Scenario: Body and header
- **GIVEN** a client is over the limit
- **WHEN** it sends another request
- **THEN** the body has `status: 429`, `code: RATE_LIMITED` and `retryAfterSeconds` greater than 0
- **AND** the `Retry-After` header equals `retryAfterSeconds`

### Requirement: Limits come from configuration
The system SHALL read `THROTTLE_TTL_MS`, `THROTTLE_LIMIT`, `THROTTLE_LOGIN_LIMIT` and `TRUST_PROXY` from the
environment and use the defaults when a value is missing. `apps/api/.env.example` SHALL list all four.

#### Scenario: Defaults when env is missing
- **GIVEN** none of the four variables is set
- **WHEN** the API starts
- **THEN** the limits are 300 requests and 10 sign-ins per 60000 ms, and `TRUST_PROXY` is 0

#### Scenario: Value that is not a number
- **GIVEN** `THROTTLE_LIMIT=abc`
- **WHEN** the API starts
- **THEN** the general limit is the default 300

### Requirement: Client address cannot be faked by default
The system SHALL key the limit on the connection address and SHALL ignore `X-Forwarded-For` unless `TRUST_PROXY` is a
positive number of proxy hops.

#### Scenario: Forged forwarded header with TRUST_PROXY unset
- **GIVEN** `TRUST_PROXY` is unset and `THROTTLE_LOGIN_LIMIT=3`
- **WHEN** a client sends 4 sign-ins in one window, each with a different `X-Forwarded-For` value
- **THEN** the 4th returns `429 RATE_LIMITED`

### Requirement: Staff see a plain message when limited
The staff apps SHALL show a `RATE_LIMITED` error as a plain-language message that says how long to wait. The raw code
MUST NOT appear in user-facing text.

#### Scenario: Sign-in screen after too many attempts
- **GIVEN** a staff user is over the sign-in limit
- **WHEN** they submit the sign-in form
- **THEN** the screen shows "Too many attempts" with the wait time, and the text `RATE_LIMITED` is not shown
