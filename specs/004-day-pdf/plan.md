# Implementation Plan: Day PDF

**Branch**: `feat/6-day-pdf` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/004-day-pdf/spec.md` (issue #6)

## Summary

The family exports one day of a trip as a PDF: `GET /trips/{id}/pdf?date=YYYY-MM-DD` answers with the file, in Portuguese, with the day's appointments as the trip view lists them, their times as the clock at the destination, and every detail the family typed. The PDF is built at each request from one snapshot of the trip and its appointments, and is never stored.

The feature adds a `pdf` module and changes the trips module a little:

- **Endpoint**: `GET /trips/:id/pdf`, guarded, with one required query parameter `date` validated by a query DTO, so any other parameter is refused (research R7).
- **Generation**: `pdfkit`, chosen by the owner, with DejaVu Sans embedded as a subset, inside the request, with no external service (R1, R2).
- **Content**: a pure function builds every text of the PDF from the trip, `appointmentsOn` and one `Clock` reading, and a pure `printable` turns the characters the font lacks into one "□" each (R3, R4).
- **Layout**: A4 portrait, the header and generation moment on page 1 only, "Página N de M" on every page, no text under 10 points (R5).
- **Consistency**: the trip and its appointments are read in one `REPEATABLE READ` transaction, also for the trip view (R6).
- **Schema**: unchanged, no migration (R10).

Decisions and the alternatives rejected are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.7 on Node.js 22 (22.23.2 locally: ICU 78.2, with `Intl.Segmenter`)

**Primary Dependencies**:

- NestJS 11 (`@nestjs/common`, `@nestjs/core`, `@nestjs/passport` with `passport-jwt`, `@nestjs/swagger`, `@nestjs/typeorm`);
- TypeORM 0.3.31 with `pg`;
- `class-validator` 0.14.4 and `class-transformer` 0.5;
- **new**: `pdfkit` 0.20 (MIT), which brings `fontkit` 2 and `linebreak`. Not 0.21, whose `fontkit` 3 is ESM only and does not load in Jest (research R1);
- **new, dev only**: `fontkit` 2 (the font coverage test, R3), and `@types/pdfkit` 0.17, since `pdfkit` ships no types;
- **new asset**: DejaVu Sans 2.37.3, regular and bold, with its license, in `src/pdf/fonts/` (R2).

**Storage**: Postgres, 16 locally through `docker-compose.yml`, Neon in production. No table, column, index or constraint changes, and there is no migration. The PDF is never written to the database or the disk.

**Testing**:

- Jest with ts-jest, and supertest for the HTTP-level unit tests. All of it runs without a database (`npm run test:unit`, in CI).
- The content and the printable text are pure functions, checked as strings. The renderer runs the real pdfkit and fonts, with spies on what it draws on each page (R9).
- The clock is the `Clock` provider, replaced in tests, and the time suites run with `process.env.TZ` far from UTC.
- The snapshot read is covered by a unit test that checks its `REPEATABLE READ` transaction (T005). Postgres guarantees the snapshot itself, and a request is too short to race by hand, so there is no manual concurrency check.

**Target Platform**: a Vercel serverless function (`src/serverless.ts`) in production, and the Nest server (`src/main.ts`) locally. Both go through `configureApp()`, and `vercel.json` already includes `dist/**`, where the fonts land.

**Project Type**: a web service (REST API) whose only client is the family's Android app (an Expo APK).

**Performance Goals**:

- SC-001: a day with 10 appointments, every detail filled, in under 2 seconds locally, in a file under 1 MB.
- SC-006: a day with 50 appointments at maximum length, with emoji, complete, in under 10 seconds locally.
- One transaction with two queries, and the rest in memory.

**Constraints**:

- zero cost and serverless, with no state between requests and nothing on disk;
- no third party receives the itinerary (FR-015);
- every text of the PDF in Brazilian Portuguese;
- no zone other than the trip's may decide a time: not the server's, not the phone's;
- in production by 2026-12-12: from 2026-12-13 only fixes ship (Principle III, spec clarification).

**Scale/Scope**:

- Data: a handful of family members, tens of trips, and up to a few hundred appointments per trip; a day of a few pages.
- Code: 1 new endpoint, 1 changed read (the trip view), no table, and about 20 source, test and config files touched.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Principle                               | Gate                                                                                                                                                                                                                                                                                                                       | Status |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| I. Family Only                          | `GET /trips/:id/pdf` requires a valid session (`AuthJwtGuard`). Every trip can be exported by every family member. No owner, role or participant, and no public or shareable link: the file is downloaded by the logged-in app.                                                                                            | Pass   |
| II. Minimal, Private Data               | The PDF is generated on request and never stored: not in the database, not on disk, not in a cache (`Cache-Control: no-store`). It shows only data the API already stores, and no ids, emails or authors. No third party sees the itinerary: pdfkit runs in the API's process.                                             | Pass   |
| III. Deadline-Driven Scope              | "A PDF export of one day's itinerary" is a must-have. The scope is the spec's, with no extra: one day, one layout, no options. Production by 2026-12-12, so only fixes follow from 2026-12-13. Nothing is hard-coded to the December 2026 trip.                                                                            | Pass   |
| IV. AI With Human Confirmation          | Not touched.                                                                                                                                                                                                                                                                                                               | N/A    |
| V. Stable Contract for the Android App  | The endpoint is new. Its one query parameter is validated, and any other is refused (`VAL-001`). Refusals come from the catalog, the new one `PDF-001`, with Portuguese messages, always as JSON. The PDF's text is in Portuguese. Swagger documents the endpoint and its binary answer. The trip view keeps its contract. | Pass   |
| VI. Explicit Schema, Explicit Time      | No schema change. The day is a calendar date of the trip; times are shown as saved, the clock at the destination; the PDF names the trip's zone; the generation moment is read in the trip's zone, never the server's or the phone's.                                                                                      | Pass   |
| VII. Serverless-Safe, Zero-Cost Runtime | The PDF is built within the request, in memory, with no worker, queue or state between requests. The new dependency, `pdfkit`, is free, pure JavaScript and justified in research R1. The fonts are declared as build assets in `nest-cli.json`. No new environment variable. `PdfModule` is wired through `AppModule`.    | Pass   |
| VIII. Tested and Green Before Merge     | Unit tests without a database are written from the spec before the code. They cover the success paths, every refusal and its order, the first and last day and the days just outside, zones far from UTC, long days, odd characters and the size floor. CI stays green.                                                    | Pass   |

Development workflow: issue #6, branch `feat/6-day-pdf`, Spec Kit flow. Before the PR, the `reviewer` subagent compares the diff with `spec.md` and CLAUDE.md.

No deviation. Notes for the PR:

- **The trips code changes**: `TripsService.findWithAppointments` reads the trip and its appointments in one `REPEATABLE READ` transaction, `findItinerary` uses it, and `TripsModule` exports `TripsService`. Their tests change with them.
- **CLAUDE.md** gains:
  - a pitfall: the PDF fonts reach `dist` only through the `nest-cli.json` assets glob (`pdf/fonts/**/*`), like the email templates;
  - a decision: the day's PDF is built with pdfkit and DejaVu Sans, every family text goes through `printable`, and a character outside the supported set becomes one "□".
- **README**: the `pdf` module and `GET /trips/:id/pdf`.

## Project Structure

### Documentation (this feature)

```text
specs/004-day-pdf/
├── spec.md
├── plan.md                         # this file
├── research.md                     # Phase 0
├── data-model.md                   # Phase 1
├── quickstart.md                   # Phase 1
├── contracts/
│   ├── day-pdf-api.md              # GET /trips/{id}/pdf
│   └── errors.md                   # PDF-001, the new VAL-001 messages and the order of checks
├── checklists/
│   └── requirements.md
└── tasks.md                        # Phase 2 (/speckit-tasks), not created here
```

### Source Code (repository root)

```text
src/
├── pdf/                                            # new module
│   ├── pdf.module.ts                               # imports TripsModule; DayPdfService, Clock
│   ├── constants/
│   │   ├── pdf.errors.ts                           # PDF_ERRORS.DAY_NOT_IN_TRIP (PDF-001)
│   │   └── labels.ts                               # type labels, weekdays, months, fixed texts
│   ├── controllers/day-pdf.controller.ts           # GET /trips/:id/pdf, guarded, Swagger-documented, StreamableFile
│   ├── dto/day-pdf-query.dto.ts                    # date: required, IsCalendarDate 2000–2099
│   ├── services/day-pdf.service.ts                 # snapshot read, PDF-001, one Clock reading, content, render
│   ├── day-pdf-content.ts                          # dayPdfContent, file name (pure)
│   ├── printable-text.ts                           # printable, SUPPORTED_CODE_POINTS (pure)
│   ├── day-pdf-renderer.ts                         # renderDayPdf: pdfkit, FONT_SIZES, page numbers
│   └── fonts/
│       ├── DejaVuSans.ttf
│       ├── DejaVuSans-Bold.ttf
│       └── LICENSE
├── trips/
│   ├── trips.module.ts                             # exports TripsService
│   └── services/trips.service.ts                   # + findWithAppointments (REPEATABLE READ); findItinerary uses it
└── app.module.ts                                   # + PdfModule

nest-cli.json                                       # + assets pdf/fonts/**/*
package.json                                        # + pdfkit; dev: fontkit (and @types/pdfkit if needed)

tests/unit/
├── pdf/
│   ├── day-pdf-content.unit.spec.ts                # every text of US1, times, details, file name
│   ├── printable-text.unit.spec.ts                 # graphemes, ignorables, NFC; font coverage with fontkit
│   ├── day-pdf-renderer.unit.spec.ts               # pages, header on page 1, page numbers, sizes, SC-001, SC-006
│   ├── helpers/
│   │   ├── day-pdf-fixtures.ts                     # the spec's example trip and appointments
│   │   └── day-pdf-test-app.ts                     # real controller, guard and strategy; mocked service
│   ├── services/day-pdf.service.unit.spec.ts       # TRIP-001 then PDF-001, one Clock call, zones
│   └── controllers/day-pdf.controller.unit.spec.ts # AUTH-003, VAL-001, headers, %PDF- body
└── trips/services/trips.service.unit.spec.ts       # + findWithAppointments, findItinerary through it
```

**Structure Decision**:

- **The PDF gets its own module**, following the layout of `today/`. It reads trips and is read by none, so the dependencies stay one way: `pdf` imports `trips`, which imports `appointments`. The dependency on pdfkit and the fonts stay inside it.
- **The logic lives in pure files**: `day-pdf-content.ts` and `printable-text.ts`. They are testable without Nest, pdfkit or a database. `day-pdf-renderer.ts` is the only file that knows pdfkit.
- **The day's appointments come from `appointmentsOn`** (`src/appointments/itinerary.ts`), as for Today, so the PDF, the trip view and Today never disagree.
- **A catalog of its own**, `PDF_ERRORS`, for `PDF-001`, as CLAUDE.md asks of each module.

## Phase 0: Research

Done in [research.md](./research.md). No `NEEDS CLARIFICATION` was left. Main decisions:

- **R1. pdfkit**, chosen by the owner over `pdf-lib` (the Força e Luz API's): wrapping, page breaks, links and font subsets are built in.
- **R2. DejaVu Sans**, regular and bold, committed with its license and shipped as build assets.
- **R3. Printable text**: NFC, tabs and separators, ignorable code points dropped, one "□" per grapheme cluster outside a fixed set tested against the font.
- **R4. Content**: a pure function, with `appointmentsOn`, fixed Portuguese names, `localAt` for "Gerado em", and the file name rule.
- **R5. Layout**: A4 portrait, `FONT_SIZES` of at least 10, page numbers drawn after the content with buffered pages, the whole PDF in memory before the answer.
- **R6. Snapshot**: `findWithAppointments` in a `REPEATABLE READ` transaction, also behind the trip view.
- **R7. Endpoint**: `GET /trips/:id/pdf?date=`, a module and catalog of its own, `Cache-Control: no-store`.
- **R8. Clock**: one reading, for the generation moment only.
- **R9. Tests**: pure functions as strings, the real renderer with spies, services and HTTP without a database.
- **R10. No migration**, no new environment variable.

## Phase 1: Design

- [data-model.md](./data-model.md): the inputs, every field of the computed content, the type labels and Portuguese names, the validation rules, the printable-text table, the layout constants and the snapshot read.
- [contracts/day-pdf-api.md](./contracts/day-pdf-api.md): `GET /trips/{id}/pdf`, its query, its headers, the file name rule and its refusals.
- [contracts/errors.md](./contracts/errors.md): `PDF-001`, the new `VAL-001` messages and the order of checks.
- [quickstart.md](./quickstart.md): how to check the feature locally, from a normal day to a long day with emoji, the refusals and the trip view.

### Constitution Check, after design

The same gates still pass. The design adds nothing beyond what the spec asks for:

- one runtime dependency (`pdfkit`), two font files as build assets, and no environment variable, table or runtime state;
- the trip view changes only in how it reads, not in what it answers.

Two points are worth the owner's eye:

- **A new runtime dependency** (Principle VII): `pdfkit` and its own dependencies add a few megabytes to the function, far below Vercel's limit, and the fonts add about 1.4 MB.
- **The trip view now reads in a transaction** (R6): one more round trip to open and close it, for a guarantee the PDF needs and the trip view gains.

## Open Items

- **pdfkit's module format**: settled in T001. 0.21 does not load in Jest (its `fontkit` 3 is ESM only), so `pdfkit` is pinned to 0.20 (research R1). Moving to 0.21 later means running Jest with ESM support first.
- **Obtaining the fonts**: the implementation task downloads `dejavu-fonts-ttf@2.37.3` once, with the owner's ok, to copy the two TTF files and the license.
- **The app's side**: the APK must download the binary answer and hand it to the phone's viewer or share sheet. The API answers with the file and its name; nothing else is needed from it.
- **Validate on Vercel**: the fonts and pdfkit are checked locally only (`dist/pdf/fonts`, the quickstart), with no production check before the MVP is ready. The first production deploy, before 2026-12-13, is the first run on the serverless runtime.
- **Ship before 2026-12-13**: no migration is needed, but from that date only fixes ship (Principle III).

## Complexity Tracking

No violation of the constitution to justify.
