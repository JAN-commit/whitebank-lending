# Spec Delta

## MODIFIED Requirements

### Requirement: Back office shows why loan ops cannot confirm
The back office SHALL NOT render the confirm and retry actions for non-supervisors, and SHALL show the text "Only a loan
operations supervisor can confirm a booking" in their place, with no raw codes. This is cosmetic; the API stays the check.

#### Scenario: Back office disables the action for loan ops
- **GIVEN** Marco signed in to the back office on a case in `BOOKING_PENDING_CHECK` or `BOOKING_FAILED`
- **WHEN** he opens the case
- **THEN** no confirm or retry button is in the page and the reason "Only a loan operations supervisor can confirm a booking" is shown, with no raw codes
