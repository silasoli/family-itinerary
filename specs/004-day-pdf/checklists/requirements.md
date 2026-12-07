# Specification Quality Checklist: Day PDF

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

- First pass on 2026-12-05: every item passes, with no clarification marker. The open points were settled with defaults recorded in Assumptions: the day is required (no "today" by default), the time zone is shown by its IANA name, the PDF carries a generation moment, and characters it cannot draw are replaced by a visible mark.
- Review against the constitution on 2026-12-05, by the `spec-reviewer` agent, followed by five decisions of the owner (see the spec's Clarifications): production by 2026-12-12 (Principle III), the day as the `date` query detail, one consistent read of the trip and its appointments, the destination in the file name, and only the page number on later pages. The reviewer's other points were applied without a decision, as they had one reasonable answer: details wrap instead of staying "on one line", undrawable characters become one "□" each with the font's coverage named (FR-016), and the 10-point floor covers the footer. Checked again after: every item passes.
- Technical references kept on purpose, because they are part of the contract between the family's app and the API, as in the earlier features:
  - the request `GET /trips/{id}/pdf?date=YYYY-MM-DD` and the `roteiro-<destination>-YYYY-MM-DD.pdf` file name, chosen by the owner in the clarify session;
  - the refusal identifiers `AUTH-003`, `VAL-001`, `TRIP-001` and the new `PDF-001` (Principle V);
  - A4 portrait and the 10-point floor, the only testable form of "printable and readable on a phone" (FR-019).
- For the plan:
  - Principle VII: the PDF library must run inside a serverless request, with no headless browser or external service, and fit the function's size and time limits. Justify the new dependency.
  - Principle VIII: the generation moment reads the `Clock` provider from Today (#5), so unit tests replace it and run with the server in a zone other than UTC.
  - FR-007 reuses the trip view's day list (feature #4), so the PDF and the app never disagree on a day's appointments.
  - FR-013: `findItinerary` in `src/trips/services/trips.service.ts` reads the trip and then its appointments in two queries, outside a transaction. The PDF needs both read as of one moment.
  - FR-016: the embedded font must cover Portuguese and the usual symbols, and emoji must degrade to a mark, not fail.
