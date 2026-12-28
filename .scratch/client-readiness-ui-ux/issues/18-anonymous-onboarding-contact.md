# 18: Verify anonymous onboarding and contact workflows

**Status:** ready-for-agent

**Priority:** Release verification

**What to build:** Staging evidence shows whether a first-time visitor can sign in, start and complete a membership application, and contact PAGE without an existing admin session.

**Blocked by:** None (can start immediately)

## Acceptance criteria

- [ ] Start in a clean guest session on staging. Record the build, browser and test account type. Check membership categories, application entry, required sign-in or registration, invalid credentials, successful sign-in and return to the intended journey.
- [ ] Using synthetic data, exercise required fields, invalid inputs, any required uploads, correction and successful application submission. Verify one matching application reaches the authorized review view.
- [ ] Submit invalid and valid contact forms through an isolated test destination. Verify accessible field feedback, a single received inquiry and accurate success feedback.
- [ ] Simulate interrupted requests and repeated activation. Record loading, recovery, retained input and duplicate prevention for each flow. Document failures and untested steps without storing sensitive data.

_Source: PAGE National UI/UX audit, 20 December 2026 · First-time client walkthrough._
