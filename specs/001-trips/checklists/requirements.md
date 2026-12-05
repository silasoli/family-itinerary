# Specification Quality Checklist: Trips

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

- Validated in one pass on 2026-12-05. No item failed.
- Revised on 2026-12-05, at the user's request:
  - a time zone is accepted in any letter case and saved spelled as in the IANA database (FR-007, User Story 1, scenario 5);
  - the checklist was checked again and still passes.
- Revised again on 2026-12-05, applying all 11 points of the constitution review the user approved:
  - all four stories are required for delivery;
  - the time zone list is the IANA names (zones and aliases), never swapped for another name of the zone, and offsets are refused;
  - empty and null values in an edit count as missing, and an edit that changes nothing does not move "last changed";
  - a deterministic list order: Portuguese alphabetical order, then registration moment;
  - field problems are reported together, before "not found" and "end before start";
  - Unicode character counting, and no line breaks in name or destination;
  - time zone and date changes once appointments exist (#4);
  - overlapping trips, with the "Today" trip chosen in the app;
  - a year window of 2000–2099;
  - a refusal catalog with ids and Portuguese messages, app-wide;
  - the "end not before start" guarantee under concurrent edits, and the schema freeze.
    The checklist was checked again and still passes.
- Revised on 2026-12-05 in the plan review: trips happen in Brazil.
  - Only Brazil's 16 IANA zones are accepted, in any letter case.
  - Aliases, other countries, offsets and abbreviations are refused.
  - The `Factory` exception is gone, and trips abroad are out of scope.
  - The checklist was checked again and still passes.
- Technical references kept on purpose, because they are part of the contract between the family's app and the API, not a choice of implementation:
  - the IANA time zone database, which the feature description and Principle VI name;
  - the `YYYY-MM-DD` date format, which keeps dates unambiguous;
  - counting in Unicode characters, which makes the 100-character limit testable;
  - the refusal identifiers, which the app relies on (Principle V).
- Decisions taken as defaults, recorded in the spec's Assumptions and Edge Cases, which `/speckit-clarify` can revisit:
  - the list runs from the earliest start date;
  - name and destination are limited to 100 characters, and years to 2000–2099;
  - authorship is not recorded;
  - an invalid time zone is a detail problem (`VAL-001`, reported with the others), not a trip refusal of its own.
- FR-011 (deleting a trip removes what belongs to it) has nothing to delete yet. It becomes testable with appointments (#4), and the plan must make sure that data is deleted with its trip.
