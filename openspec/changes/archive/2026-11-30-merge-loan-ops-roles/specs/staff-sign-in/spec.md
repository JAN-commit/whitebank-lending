## ADDED Requirements

### Requirement: Each staff role lands on Home after sign-in
After a successful sign-in on the back office every role SHALL land on the Home screen, which shows that role's own work.

#### Scenario: Approver signs in
- **GIVEN** the approver Rina Aquino
- **WHEN** she signs in on the back office with the right password
- **THEN** she lands on the Home screen showing the cases waiting for her approval

#### Scenario: Loan operations user signs in
- **GIVEN** Ella Reyes, loan operations
- **WHEN** she signs in on the back office
- **THEN** she lands on the Home screen showing the bookings to prepare and to check

## REMOVED Requirements

### Requirement: Every role lands on Home after sign-in
**Reason**: A scenario named the removed loan operations supervisor role.
**Migration**: Replaced by "Each staff role lands on Home after sign-in" with the same behavior for every remaining role.
