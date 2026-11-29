# Spec Delta

## ADDED Requirements

### Requirement: Reopen a finished step from the indicator
The step indicator SHALL let the user open a step that is done or current, keeping every value entered. A later step SHALL NOT open from the indicator; Next stays the only way forward.

#### Scenario: Back to Customer from Preview
- **GIVEN** a loan officer on Preview with a customer and PHP 150,000 over 24 months entered
- **WHEN** they choose Customer in the step indicator and then press Next twice
- **THEN** step 1 opens with the same customer, and Preview again shows PHP 150,000 over 24 months

#### Scenario: Later step is not a shortcut
- **GIVEN** a branch officer on step 1 with no customer chosen
- **WHEN** they try to choose Preview in the step indicator
- **THEN** Preview does not open and step 1 stays current
