# ui-theme Specification

## Purpose

How the back office looks in light and dark: which theme a user sees, how they change it, and the contrast and motion rules both themes keep.

## Requirements

### Requirement: Theme follows the system until the user chooses
The back office SHALL show the dark theme when the device asks for a dark color scheme and the light theme otherwise, until the user picks a theme with the toggle. A stored choice SHALL win over the device setting. A stored value that is not "light" or "dark" SHALL be ignored.

#### Scenario: Device in dark mode
- **GIVEN** a user who never used the toggle, on a device set to dark mode
- **WHEN** they open the back office sign-in screen
- **THEN** the screen uses the dark theme

#### Scenario: Stored choice wins
- **GIVEN** a user who chose Light earlier, on a device set to dark mode
- **WHEN** they open any back office screen
- **THEN** the screen uses the light theme

#### Scenario: Unknown stored value
- **GIVEN** the stored theme value is "purple"
- **WHEN** a screen loads on a device set to light mode
- **THEN** the light theme is used and no error is shown

### Requirement: Readable in both themes
In both themes, text SHALL meet a 4.5:1 contrast ratio against the background it sits on (page, card, table header, badge), and control outlines and the focus indicator SHALL meet 3:1. Status SHALL never be shown by color alone: every status badge shows its label.

#### Scenario: Token contrast
- **GIVEN** the light and dark color tokens
- **WHEN** every text token is checked against every background token it is used on, and every status badge's text against its fill
- **THEN** each pair is at least 4.5:1, and control outlines and the focus color are at least 3:1

#### Scenario: Status in dark mode
- **GIVEN** the dark theme and a declined case
- **WHEN** the applications list shows it
- **THEN** the badge reads "Declined" in readable text, not only a red dot

### Requirement: Motion respects the user's setting
Transitions SHALL only mark state changes, last 250 ms or less, and SHALL be turned off when the device asks for reduced motion.

#### Scenario: Reduced motion
- **GIVEN** a device set to reduce motion
- **WHEN** a dialog opens or the theme changes
- **THEN** it appears without animation

### Requirement: Theme toggle on every screen and on sign-in
Every signed-in screen SHALL have a theme toggle in the top bar, and the sign-in screens SHALL have one in their top bar. The toggle SHALL switch between light and dark at once, say in its accessible name which theme it switches to, and remember the choice in this browser. If the browser refuses storage, the toggle SHALL still switch the theme for the open page and no error SHALL be shown. The chosen theme SHALL apply before the first paint, so a reload never flashes the other theme.

#### Scenario: Switch to dark
- **GIVEN** Paolo Tan on Home in the light theme
- **WHEN** he presses the theme toggle and then reloads the page
- **THEN** Home is dark at once, stays dark after the reload, and the toggle now offers the light theme

#### Scenario: Storage blocked
- **GIVEN** a browser that refuses site storage
- **WHEN** the user presses the theme toggle
- **THEN** the theme switches for the open page and no error is shown

#### Scenario: Simulators screen toggle
- **GIVEN** Ella Reyes on the back office simulators screen
- **WHEN** she presses the theme toggle
- **THEN** the screen switches theme the same way as every other back office screen
