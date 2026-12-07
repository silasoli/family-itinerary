# Implementation Plan: Day PDF

**Branch**: `feat/6-day-pdf` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/004-day-pdf/spec.md` (issue #6)

## Summary

The family exports one day of a trip as a PDF: `GET /trips/{id}/pdf?date=YYYY-MM-DD` answers with the file, in Portuguese, with the day's appointments as the trip view lists them, their times as the clock at the destination, and every detail the family typed. The PDF is built at each request from one snapshot of the trip and its appointments, and is never stored.

The feature adds a `pdf` module and changes the trips module a little:

- **Endpoint**: `GET /trips/:id/pdf`, guarded, with one required query parameter `date` validated by a query DTO, so any other parameter is refused (research R7).
- **Generation**: `pdfkit`, chosen by the owner, with DejaVu Sans embedded as a subset, inside the request, with no external service (R1, R2).
- **Content**: a pure function builds every text of the PDF from the trip, `appointmentsOn` and one `Clock` reading, and a pure `printable` leaves out the characters the font lacks (R3, R4, R11).
- **Layout**: redrawn on 2026-12-06 (User Story 3, R11, and the Layout section below): the day in full as the page's title, the lodging band, one block per item with a time column and a bar colored by type, the body at 12 points or more, "Página N de M" on every page.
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
  - a decision: the day's PDF is built with pdfkit and DejaVu Sans, and every family text goes through `printable`. A character outside the supported set first became one "□"; since the layout of 2026-12-06 it is left out (T038 updates the decision).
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
│   │   ├── labels.ts                               # type labels, weekdays, months, fixed texts
│   │   └── layout.ts                               # FONT_SIZES, colors, measures (US3, R11)
│   ├── controllers/day-pdf.controller.ts           # GET /trips/:id/pdf, guarded, Swagger-documented, StreamableFile
│   ├── dto/day-pdf-query.dto.ts                    # date: required, IsCalendarDate 2000–2099
│   ├── services/day-pdf.service.ts                 # snapshot read, PDF-001, one Clock reading, content, render
│   ├── day-items.ts                                # dayItems: band lodgings, check-in, check-out (pure, US3)
│   ├── day-pdf-content.ts                          # dayPdfContent, file name (pure)
│   ├── printable-text.ts                           # printable, SUPPORTED_CODE_POINTS (pure)
│   ├── day-pdf-renderer.ts                         # renderDayPdf: header, band, blocks, bars, page numbers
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
│   ├── day-items.unit.spec.ts                      # the night rule, check-in, check-out, order (US3)
│   ├── day-pdf-content.unit.spec.ts                # every text of US1 and US3, times, details, file name
│   ├── printable-text.unit.spec.ts                 # graphemes, ignorables, NFC; font coverage with fontkit
│   ├── day-pdf-renderer.unit.spec.ts               # header, band, columns, colors, bars, sizes, pages, SC-001, SC-006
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
- **R3. Printable text**: NFC, tabs and separators, ignorable code points dropped, and each grapheme cluster outside a fixed set tested against the font left out (first one "□", changed by R11).
- **R4. Content**: a pure function, with `appointmentsOn`, fixed Portuguese names, `localAt` for "Gerado em", and the file name rule.
- **R5. Layout**: A4 portrait, `FONT_SIZES` of at least 10, page numbers drawn after the content with buffered pages, the whole PDF in memory before the answer.
- **R6. Snapshot**: `findWithAppointments` in a `REPEATABLE READ` transaction, also behind the trip view.
- **R7. Endpoint**: `GET /trips/:id/pdf?date=`, a module and catalog of its own, `Cache-Control: no-store`.
- **R8. Clock**: one reading, for the generation moment only.
- **R9. Tests**: pure functions as strings, the real renderer with spies, services and HTTP without a database.
- **R10. No migration**, no new environment variable.
- **R11. The layout, redrawn** (2026-12-06): the lodging band and its check-in and check-out, the time column, the colors by type, the body at 12 points, and no "□".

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

## Layout (User Story 3, 2026-12-06)

The owner read the first PDFs and found them hard to scan (spec, session 2026-12-06). The redesign changes the printable text, the content and the renderer, and adds one pure file. The endpoint, `DayPdfService`, the snapshot read, the refusals and the contract stay as they are, and so do the tests of the service, the controller and User Story 2, but for the service test's reading of the times, now from `items` and their `TimeMark`s (T036). Decisions and alternatives are in research R11, measures and colors in data-model.md, "Layout constants".

### The page

```text
Domingo, 20 de dezembro de 2026                       22 bold
Dia 4 de 18                                           14 bold
Férias de dezembro · Salvador                         13
Horários no fuso do destino: America/Bahia            10, gray
Gerado em 15/12/2026 às 10:00                         10, gray

┃ Hoje dormimos em                                    band: light violet, violet bar
┃ Pousada do Farol                                    14 bold
┃ Endereço: Rua da Paciência, 100, Rio Vermelho       12
┃ Código de reserva: RES-7781                         12

10:00  ┃ Refeição ou passeio                          12 bold, orange
12:00  ┃ Passeio no Pelourinho                        15 bold
       ┃ Local: Largo do Pelourinho                   12
       ┃ Observações: Levar protetor solar.
       ┃ Encontro na frente da igreja.
──────────────────────────────────────────────────    0.75, light gray
12:30  ┃ Refeição ou passeio
14:00  ┃ Almoço no Mercado Modelo
──────────────────────────────────────────────────
20:00  ┃ Refeição ou passeio
22:00  ┃ Jantar na Barra

                     Página 1 de 1                    10, gray
```

The times are 16 points, bold. A time on another date has its `DD/MM` above it at 12 points. A check-in or check-out has one time, and "Check-in" or "Check-out" as its type, in the lodging color.

### Changes, file by file

| File                                | Change                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/pdf/printable-text.ts`         | A cluster the font cannot draw is left out, not replaced by "□". A space it leaves doubled, or at the start or end of a line, goes with it (R3, R11). T041: a no-break space, or a space the font lacks, counts as a space there, and a line left with nothing but spaces goes with its break.                          |
| `src/pdf/day-items.ts` (new)        | `dayItems(appointments, date)`: the lodgings that cover the night, and the list's items, each an appointment, a check-in or a check-out, sorted with `compareAppointments`.                                                                                                                                             |
| `src/pdf/constants/labels.ts`       | `TEXTS.bandHeading`, `TEXTS.checkIn`, `TEXTS.checkOut` and `TEXTS.tripLine`; the day line with a capital letter.                                                                                                                                                                                                        |
| `src/pdf/constants/layout.ts` (new) | `FONT_SIZES`, moved from the renderer, `TYPE_COLORS`, `COLORS` and `MEASURES`. T034 creates them; the old renderer keeps its own `FONT_SIZES` until T037 redraws it and imports these (decided by the owner).                                                                                                           |
| `src/pdf/day-pdf-content.ts`        | The new `DayPdfContent`: `tripLine`, `band`, `items` with their `TimeMark`s and type, and the title that falls back on the saved type's label. A check-in or check-out falls back on "Hospedagem", not on its own label, so it never reads "Check-in" twice (T031, decided by the owner).                               |
| `src/pdf/day-pdf-renderer.ts`       | The header, the band, the blocks with their time column, bar and separator, the page-break rule. The page numbers and the output stay as they are. T036 adapts the old renderer the least to the new `DayPdfContent`, so every commit builds and the PDF still comes out, until T037 redraws it (decided by the owner). |

`src/appointments/itinerary.ts` is not changed: `appointmentsOn`, `compareAppointments` and `nextDay` (from `local-time.ts`) are already exported.

### Drawing a block

1. Measure its start with `heightOfString`: the time column, and the type, title and first detail at the content's width. If the larger one does not fit above the bottom margin, add a page.
2. Write the times at the left margin, 64 points wide. Write the type in its color, the title and the details at the content's `x`, with an explicit `width`. pdfkit keeps that `x` when the text continues on a new page; a renderer test checks it.
3. Record a bar segment for each page the block spans: from its top, or the page's top margin, to its bottom, or the page's bottom margin.
4. Draw the line to the next block, unless it is the last one.

After the content, each page is visited once with `switchToPage`: its bar segments are filled, then its page number is written. The band is measured the same way, then its background and bar are filled before its text is written. T041: the lodgings that do not fit above the bottom margin go on at the top of the next page, with their own background and bar, each lodging whole (decided by the owner).

### Tests

The approach of R9 holds: pure functions checked as values, the real pdfkit and fonts behind spies.

- `printable-text`: clusters left out, the spaces around them, nothing left, and the ignorables and font coverage as before.
- `day-items` (new): the night rule, several lodgings in one night, the trip's last day, an end at 00:00, a lodging of one day, the order with check-ins and check-outs.
- `day-pdf-content`: the new fields, the example trip's 17, 18 and 20 December and 3 January, a time on another date, the title fallback.
- `day-pdf-renderer`: spies on `text` (with its `x` and options), `fontSize`, `fillColor`, `rect`, `moveTo` and `switchToPage`. They check the header's order and sizes, the band on page 1 only, or going on to page 2 when too long (T041), the columns' `x`, the colors by type, one line between blocks, inside the content area on a long day (T041), a block across pages with its `x` and a bar on each page, the sizes of FR-025, and SC-001 and SC-006 again.

### The owner's check

The tests check positions, sizes and colors, not whether the page reads well. T040 renders the PDFs of 17, 18 and 20 December, 3 January and a long day to images and shows them to the owner. The PR is updated only after the owner approves them.

## Open Items

- **pdfkit's module format**: settled in T001. 0.21 does not load in Jest (its `fontkit` 3 is ESM only), so `pdfkit` is pinned to 0.20 (research R1). Moving to 0.21 later means running Jest with ESM support first.
- **Obtaining the fonts**: the implementation task downloads `dejavu-fonts-ttf@2.37.3` once, with the owner's ok, to copy the two TTF files and the license.
- **The app's side**: the APK must download the binary answer and hand it to the phone's viewer or share sheet. The API answers with the file and its name; nothing else is needed from it.
- **Validate on Vercel**: the fonts and pdfkit are checked locally only (`dist/pdf/fonts`, the quickstart), with no production check before the MVP is ready. The first production deploy, before 2026-12-13, is the first run on the serverless runtime.
- **Ship before 2026-12-13**: no migration is needed, but from that date only fixes ship (Principle III).
- **The redesign and the deadline**: User Story 3 adds about a day of work before 2026-12-12. If it slips, the owner decides whether the first layout ships first, with the redesign as a fix after it.

## Complexity Tracking

No violation of the constitution to justify.
