# Specification Quality Checklist: Today Screen

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-05
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

- First pass on 2026-12-05. Every item passed except the two open clarifications, which the user answered the same day: with no trip in progress, Today brings the next trip to start; with several trips in progress, the first in the order of the trip list.
- Review against the constitution on 2026-12-05, by a subagent, followed by the user's decisions (see the spec's second Clarifications session):
  - Principle V: an unknown detail is refused. The optional preview moment gives Today a set of request details, so the global validation refuses any other one with `VAL-001` (FR-012).
  - The trips spec (#3) said trips could overlap and the app would pick the trip in progress. Replaced: trips share at most the day of change (`TRIP-005`, User Story 3), appointments of different trips never cross (`APPT-005`, `TRIP-006`, User Story 4), and Today deduces the trip from the dates (FR-013 to FR-015). The trips spec is left as written, as the appointments feature did when it replaced a rule of #3.
  - The answer always has the same parts: a status with three values, an empty list or an absent value when there is nothing (FR-005, FR-009).
  - The next appointment's start is compared with now as clock text, and the clock is read once per request, cut to the minute (FR-003, FR-007).
  - SC-001 is now measured locally, in line with the rule of verifying locally until the MVP.
  - Product decisions: no "happening now" field, free time can be the next appointment, and a preview moment (date, or date and time) is accepted (User Story 4).
- Checked again after the review: every item passes.
- Technical references kept on purpose, because they are part of the contract between the family's app and the API, as in the trips and appointments features:
  - the `YYYY-MM-DD` and `YYYY-MM-DDTHH:MM` formats, read in the trip's IANA time zone (Principle VI);
  - the refusal identifiers `AUTH-003`, `VAL-001` and `TRIP-005`, which the app relies on (Principle V).
- For the plan:
  - Constitution Check, Principle III: the constitution's must-have is "the next appointment of the trip in progress". Today's list, the trip yet to start (User Story 2), one trip at a time (User Story 3) and the preview (User Story 4, P2) go past it, by the owner's decision. Say so in the Constitution Check.
  - Principle VIII: the clock must be replaceable in unit tests, and the tests must run with the server in a zone other than UTC, to cover SC-002 and SC-003.
  - FR-013 must hold when two trips are saved at the same time, ideally with no schema change (see Assumptions). If a migration turns out to be needed, it reaches production before 2026-12-13.
  - FR-010 and User Story 1, scenario 11, are met by design (nothing is kept between requests, Principle VII), not by a unit test.
  - The field names of the answer and of the preview moment go in `contracts/`.
