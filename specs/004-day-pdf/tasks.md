---
description: 'Task list for the Day PDF feature (issue #6)'
---

# Tasks: Day PDF

**Input**: Design documents from `specs/004-day-pdf/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: required. CLAUDE.md asks for the tests to be written from the spec before the code, and Principle VIII asks for unit tests without a database.

- Every test task comes before the code it covers, and its tests must fail first.
- A test that calls a function, method or DTO that does not exist yet fails at compile time. That is its first failure.
- User Story 2 is mostly met by the design of User Story 1. Its tests may pass at once, and the task says so.

**Organization**: tasks are grouped by user story. The three stories are P1 and required for delivery, in production by 2026-12-12 (spec clarification). User Story 3, the layout, was added on 2026-12-06, after Phases 1 to 5 were done.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story the task belongs to (US1, US2, US3)

## Path Conventions

A single NestJS project: `src/` and `tests/unit/` at the repository root, as in [plan.md](./plan.md#project-structure).

---

## Phase 1: Setup

**Purpose**: the dependency, the fonts and the empty module, so that later tasks have something to build on.

- [x] T001 Add the dependencies to package.json and package-lock.json (research R1, R10):
  - `pdfkit` 0.21 as a dependency;
  - `fontkit`, at the major version `pdfkit` depends on, as a dev dependency, for the coverage test of T004;
  - `@types/pdfkit` as a dev dependency only if `pdfkit` ships no types.
  - Check that `require('pdfkit')` works in the CommonJS build (`npm run build`) and in ts-jest (a throwaway test, not committed). If `pdfkit` 0.21 is ESM only, pin the last version that loads, and record it in research.md R1 (plan, Open Items).
- [x] T002 Add DejaVu Sans to src/pdf/fonts/ (research R2):
  - ask the owner before downloading `dejavu-fonts-ttf@2.37.3`, then copy `DejaVuSans.ttf`, `DejaVuSans-Bold.ttf` and the font's license file into src/pdf/fonts/ (the license as `LICENSE`), without keeping the package as a dependency;
  - add `{ "include": "pdf/fonts/**/*", "outDir": "dist" }` to the `assets` of nest-cli.json;
  - check that `npm run build` puts the three files in dist/pdf/fonts/.
- [x] T003 Create an empty `PdfModule` in src/pdf/pdf.module.ts and add it to the `imports` of src/app.module.ts.

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: the printable text, the snapshot read, the catalog, the empty service and controller, and the test helpers. Both stories depend on them.

**⚠️ CRITICAL**: no story work starts before this phase is done.

### Tests first

- [x] T004 [P] Write tests in tests/unit/pdf/printable-text.unit.spec.ts for `printable(text)` and `SUPPORTED_CODE_POINTS` of src/pdf/printable-text.ts (research R3, FR-016):
  - every row of the data-model.md "Printable text" table: letters and symbols kept ("ç", "ã", "º", "ª", "–", "“", "…", "→", "R$", "$", "€", "£", "¥"), NFC ("e" plus U+0301 gives "é"), a tab as a space, `\r\n`, `\r`, U+2028 and U+2029 as `\n`, a lone zero-width space, joiner, non-joiner, U+2060, U+FEFF or variation selector removed, and "🏖️", "❤️", "👍🏽", "🇧🇷" and "👨‍👩‍👧" as one "□" each;
  - the text around a replaced character is kept as typed;
  - notes keep their line breaks;
  - a second `describe` opens src/pdf/fonts/DejaVuSans.ttf and DejaVuSans-Bold.ttf with `fontkit` and checks that both have a glyph for every code point of `SUPPORTED_CODE_POINTS`, "□" (U+25A1) included.
- [x] T005 [P] Add tests to tests/unit/trips/services/trips.service.unit.spec.ts for `TripsService.findWithAppointments(id)` (research R6, FR-013, data-model.md "Read consistency"), with the mocked data source of tests/unit/appointments/helpers/mock-data-source.ts:
  - it opens one transaction with isolation `REPEATABLE READ`, and reads the trip and then `AppointmentsService.findByTrip(id, manager)` through that transaction's manager;
  - it returns `{ trip, appointments }`;
  - a malformed id gives `TRIP-001` with no query; an unknown id, or a trip deleted before the read, gives `TRIP-001`;
  - it takes no lock: `lockItineraryWrites` is not called;
  - `findItinerary(id)` goes through it and still returns `{ trip, days }` as before.

### Implementation

- [x] T006 [P] Implement src/pdf/printable-text.ts so that T004 passes: `printable(text)` and the `SUPPORTED_CODE_POINTS` ranges of research R3, trimmed to what the font covers. A comment says why the clusters, not the code points, are replaced.
- [x] T007 [P] Implement `findWithAppointments` in src/trips/services/trips.service.ts, make `findItinerary` use it, and export `TripsService` from src/trips/trips.module.ts, so that T005 passes. A comment says why the read is `REPEATABLE READ` (FR-013).
- [x] T008 [P] Create the catalog src/pdf/constants/pdf.errors.ts: `PDF_ERRORS.DAY_NOT_IN_TRIP`, a `BadRequestException` with id `PDF-001` and the message of contracts/errors.md.
- [x] T009 Create `DayPdfService` in src/pdf/services/day-pdf.service.ts and `DayPdfController` in src/pdf/controllers/day-pdf.controller.ts, with no routes yet (depends on T003 and T007):
  - **Service**: injects `TripsService` and `Clock`.
  - **Controller**: `@Controller('trips')`, `@UseGuards(AuthJwtGuard)`, `@ApiTags('Trips')`, `@ApiBearerAuth()` and `@ApiUnauthorizedResponse`.
  - **Module**: in src/pdf/pdf.module.ts, `TripsModule` in `imports`, the controller, and `DayPdfService` and `Clock` as providers.
- [x] T010 Create the test helpers in tests/unit/pdf/helpers/ (depends on T009). They are not test files: jest only runs `*.unit.spec.ts`.
  - **tests/unit/pdf/helpers/day-pdf-fixtures.ts**: `exampleTrip()` and the six `exampleAppointments()` of the spec, with the booking codes, place, address, link and two-line notes it lists, as the database returns them; `longDay(count, options)`, appointments on one date with every text at its maximum length of feature #4 and optional emoji. Built with `aTrip` and `anAppointment` of the existing helpers.
  - **tests/unit/pdf/helpers/day-pdf-test-app.ts**: a Nest app with `configureApp()`, the real `DayPdfController`, `AuthJwtGuard`, and `AuthJwtStrategy` with the test `JWT_SECRET`, plus a mocked `DayPdfService`. It reuses `tokens` from tests/unit/trips/helpers/trips-test-app.ts.

**Checkpoint**: T004 and T005 pass, and `npm run test:unit` is green.

---

## Phase 3: User Story 1 - Get one day of the trip as a PDF (Priority: P1) 🎯 MVP

**Goal**: `GET /trips/:id/pdf?date=YYYY-MM-DD` returns the day's PDF, in Portuguese, with its appointments in the trip view's order and every detail they have.

**Independent Test**: with the example trip, `GET /trips/{id}/pdf?date=2026-12-20` answers `200` with `roteiro-salvador-2026-12-20.pdf`, whose content holds the header, "Dia 4 de 18", the four appointments of the 20th in order, their times and details, "Gerado em" and "Página 1 de 1".

### Tests for User Story 1 (write first, see them fail)

- [x] T011 [P] [US1] Write tests in tests/unit/pdf/day-pdf-content.unit.spec.ts for `dayPdfContent(trip, appointments, date, generatedAt)` of src/pdf/day-pdf-content.ts, with the T010 fixtures. Each expectation is the exact string of data-model.md:
  - **Header** (scenario 1): `DayPdfContent.tripName`, `.destination`, `.dayLine` "domingo, 20 de dezembro de 2026", `.positionLine` "Dia 4 de 18", `.zoneLine` with `America/Bahia`, `.documentTitle`; every weekday from 2026-12-20 to 2026-12-26 and every month name; "Dia 1 de 18" on 2026-12-17 and "Dia 18 de 18" on 2027-01-03 (scenario 8); "Dia 1 de 1" for a one-day trip.
  - **Generation** (scenario 5): `DayPdfContent.generatedLine` "Gerado em 15/12/2026 às 10:00" from `2026-12-15T10:00`.
  - **Appointments** (scenarios 2, 3, 6): `DayPdfContent.appointments` holds Pousada, Passeio, Almoço, Jantar in that order, the same as `appointmentsOn` for that date, and not "Praia do Forte"; on 2026-12-18 only the lodging; overlapping appointments of the trip all listed.
  - **Each block** (scenarios 3, 4): `AppointmentBlock.type` for the four types of data-model.md "Type labels"; `AppointmentBlock.times` "10:00 – 12:00", "17/12 14:00 – 03/01 12:00", and "20:00 – 21/12 00:00" for an end at the next midnight; `AppointmentBlock.details` in the order Local, Endereço, Código de reserva, Link, Observações, only those present, the link with its `href`, the notes with their line break; none for "Almoço no Mercado Modelo".
  - **Empty day** (scenario 7): `DayPdfContent.emptyLine` "Nenhum compromisso neste dia." and no blocks; absent when there are appointments.
  - **File name** (FR-005): `DayPdfContent.fileName` for every row of the table in contracts/day-pdf-api.md, including `roteiro-2026-12-20.pdf` for "🏝️".
  - **Printable** (FR-016): an emoji in a title, a place or the trip's name comes out as "□".
  - **No ids** (FR-018): no string of the content holds the trip's or an appointment's id, or `createdAt`/`updatedAt`.
  - **Zones** (SC-003): the content is the same with `process.env.TZ` set to `Pacific/Kiritimati` and to `Pacific/Pago_Pago`.
- [x] T012 [P] [US1] Write tests in tests/unit/pdf/day-pdf-renderer.unit.spec.ts for `renderDayPdf(content)` of src/pdf/day-pdf-renderer.ts, with the real pdfkit and fonts and spies on `PDFDocument.prototype.text`, `fontSize` and `addPage` that record what is drawn on which page and at which size (research R9):
  - the buffer starts with `%PDF-`;
  - page 1 draws the header fields and `generatedLine`; no later page draws any of them (FR-006, FR-012);
  - every page draws "Página N de M" with the right N and M, and nothing else on later pages besides appointment blocks (FR-012);
  - every size passed to `fontSize` is at least 10, and every value of `FONT_SIZES` is at least 10 (FR-019, data-model.md "Layout constants");
  - the empty day draws `emptyLine`;
  - the link detail is drawn with the `link` option set to its `href` (FR-008);
  - a 2000-character link with no spaces is drawn without error (FR-008);
  - a long day spans more than one page, and every title and every detail value of the content is drawn (FR-017);
  - SC-001: 10 appointments with every detail filled render in under 2 seconds and under 1 MB;
  - SC-006: 50 appointments at maximum length with emoji render, complete, in under 10 seconds.
- [x] T013 [P] [US1] Write tests in tests/unit/pdf/services/day-pdf.service.unit.spec.ts, with `TripsService.findWithAppointments` mocked, `Clock` fixed, `renderDayPdf` mocked with `jest.mock`, and `process.env.TZ` set to `Pacific/Kiritimati` for the suite and restored afterwards:
  - `find(id, date)` returns `{ fileName, buffer }`, the buffer from `renderDayPdf` and the content it gets equal to `dayPdfContent` for that day;
  - `TRIP-001` from `findWithAppointments` comes out as is, and `PDF-001` is not checked (FR-004, FR-020 order);
  - `2026-12-16` and `2027-01-04` give `PDF-001`, and the renderer is not called; `2026-12-17` and `2027-01-03` render (scenarios 8, 9);
  - `Clock.now` is called once per call; `2026-12-15T13:00:00Z` gives the generation moment `2026-12-15T10:00` in `America/Bahia` (FR-012, SC-003).
- [x] T014 [P] [US1] Write `GET /trips/:id/pdf` tests in tests/unit/pdf/controllers/day-pdf.controller.unit.spec.ts with the T010 app:
  - **Success** (contracts/day-pdf-api.md): `200`, `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="roteiro-salvador-2026-12-20.pdf"`, `Cache-Control: no-store`, `Content-Length`, and a body equal to the service's buffer;
  - **Session** (scenario 12): no token, or an expired or wrongly signed one, gives `401 AUTH-003`, and the service is not called;
  - **Query** (scenario 11, data-model.md `DayPdfQuery.date`): no `date`, `date=`, `date=%20%20`, `20/12/2026`, `2026-12-20T10:00`, `2027-02-30`, `1999-12-31`, `2100-01-01`, and `formato=a4` each give `400 VAL-001` with the message of contracts/errors.md, all problems in one refusal, and the service is not called; `?date=2026-12-19&date=2026-12-20` passes `2026-12-20` to the service;
  - **Refusals from the service**: `TRIP-001` and `PDF-001` come back as the JSON error body, never as a PDF.

### Implementation for User Story 1

- [x] T015 [P] [US1] Create src/pdf/constants/labels.ts with the texts of data-model.md "Type labels" and "Names", and the fixed texts of `DayPdfContent.zoneLine`, `.generatedLine`, `.emptyLine` and the page number.
- [x] T016 [US1] Implement src/pdf/day-pdf-content.ts so that T011 passes (depends on T006 and T015):
  - `dayPdfContent` returns data-model.md `DayPdfContent.fileName`, `.documentTitle`, `.tripName`, `.destination`, `.dayLine`, `.positionLine`, `.zoneLine`, `.generatedLine`, `.appointments` and `.emptyLine`, each block with `AppointmentBlock.type`, `.title`, `.times` and `.details`;
  - the day's appointments come from `appointmentsOn` (src/appointments/itinerary.ts), and every family text through `printable`;
  - dates are computed with `Date.UTC`, never with the process's zone (research R4).
- [x] T017 [US1] Implement src/pdf/day-pdf-renderer.ts so that T012 passes (depends on T002 and T016): `renderDayPdf(content): Promise<Buffer>` and `FONT_SIZES`, with the page, margins and sizes of data-model.md "Layout constants", the fonts loaded by path from `__dirname`, buffered pages for "Página N de M", and the PDF gathered in memory (research R5). A comment says why the bottom margin is set to 0 before drawing a page number.
- [x] T018 [P] [US1] Create `DayPdfQueryDto` in src/pdf/dto/day-pdf-query.dto.ts with `date`, composed with `requestField`, `BlankAsEmpty`, `IsNotEmpty` and `IsCalendarDate` from 2000 to 2099, as data-model.md `DayPdfQuery.date` sets (research R7).
- [x] T019 [US1] Implement `DayPdfService.find(id, date)` in src/pdf/services/day-pdf.service.ts so that T013 passes (depends on T016 and T017):
  1. `findWithAppointments(id)`;
  2. `PDF-001` unless `trip.startDate <= date <= trip.endDate` (data-model.md "Validation rules");
  3. read `Clock.now()` once and `localAt(now, trip.timeZone)`;
  4. `dayPdfContent`, then `renderDayPdf`;
  5. return `{ fileName, buffer }`.
- [x] T020 [US1] Add `GET :id/pdf` to src/pdf/controllers/day-pdf.controller.ts, taking `@Param('id')` and `@Query() query: DayPdfQueryDto`, returning a `StreamableFile` with the type, disposition and length of contracts/day-pdf-api.md and `@Header('Cache-Control', 'no-store')`, so that T014 passes (depends on T018 and T019).
  - Swagger: `@ApiOperation`, `@ApiProduces('application/pdf')`, a binary `@ApiOkResponse`, `@ApiBadRequestResponse` for `VAL-001` and `PDF-001`, and `@ApiNotFoundResponse` for `TRIP-001`.

**Checkpoint**: the day's PDF downloads, with every US1 scenario passing. This is the MVP.

---

## Phase 4: User Story 2 - Always the itinerary as it is now, never a kept copy (Priority: P1)

**Goal**: every PDF is made from the data as saved at the request, and nothing about it is kept.

**Independent Test**: download a day, change one of its appointments, download again: the change shows, and nothing about either PDF was saved.

### Tests for User Story 2

These tests may pass at once: User Story 2 is met by the design of User Story 1 (research R5, R6). A failure is a bug in that code, fixed in T022.

- [x] T021 [P] [US2] Add tests for User Story 2:
  - **tests/unit/pdf/services/day-pdf.service.unit.spec.ts**:
    - two calls read the trip twice: nothing is cached between requests (scenarios 1, 2, FR-013);
    - when `findWithAppointments` returns a changed appointment on the second call, the second content shows it ("20:30 – 22:00", scenario 1) and an added appointment (scenario 2);
    - a trip deleted between two calls gives `TRIP-001` on the second (scenario 5);
    - `TripsService` is only asked to read: no other method is called (scenario 4, FR-014).
  - **tests/unit/pdf/day-pdf-renderer.unit.spec.ts**: rendering never calls `fs.writeFile`, `fs.writeFileSync`, `fs.createWriteStream` or `fs.promises.writeFile` (scenario 3, FR-013).
  - **tests/unit/pdf/controllers/day-pdf.controller.unit.spec.ts**: two requests call the service twice, and every answer carries `Cache-Control: no-store`.

### Implementation for User Story 2

- [x] T022 [US2] Fix in src/pdf/ whatever T021 shows, if anything. If T021 passed at once, mark this task done with no code change and say so in its report.

**Checkpoint**: both stories pass. The feature is complete.

---

## Phase 5: Polish & Cross-Cutting Concerns

- [x] T023 [P] Update CLAUDE.md:
  - **Pitfall**: the PDF fonts reach `dist` only through the `nest-cli.json` assets glob (`pdf/fonts/**/*`), like the email templates. A font anywhere else won't ship.
  - **Decision**: the day's PDF is built with pdfkit and DejaVu Sans, inside the request and never stored. Every family text goes through `printable`, and a character outside the supported set becomes one "□".
- [x] T024 [P] Update README.md:
  - a "Day PDF" section with `GET /trips/:id/pdf?date=`, its answer and a link to specs/004-day-pdf/contracts/day-pdf-api.md;
  - `PDF-001` among the refusals;
  - src/pdf/ in the project structure, and DejaVu Sans with its license among the third-party files.
- [x] T025 Run the package.json scripts `typecheck`, `lint:check`, `format:check`, `test:unit`, `test:hooks`, `test:scripts` and `build` from the repository root, and check dist/pdf/fonts/. All must pass.
- [x] T026 Run [quickstart.md](./quickstart.md) against the local Docker Postgres and the built API, then delete the test rows:
  - sections 1–8: the PDF of 2026-12-20 opened in a reader and on a phone, the first and last day, the empty day, the long day with emoji, the change shown on the next download, every refusal, and the trip view;
  - time the 10-appointment day (SC-001) and the 50-appointment day (SC-006).

  Local only: nothing runs against production.

- [x] T027 Have the `reviewer` subagent compare the diff with specs/004-day-pdf/spec.md and CLAUDE.md. Fix what it reports, rerun T025, and show its report.
- [x] T028 Commit on `feat/6-day-pdf` with a message ending in `(#6)` and at most 72 characters in total, then:
  1. push;
  2. open the PR in English with `Closes #6`;
  3. move the issue #6 card to "Em revisão".

  The PR has to be merged by the owner by 2026-12-12, so the PDF reaches production before only fixes ship.

---

## Phase 6: User Story 3 - A day that reads at a glance (Priority: P1)

**Goal**: the page of User Story 3 and the spec's Layout section (FR-021 to FR-026). It has the day in full as its title, the lodging band, the check-in and check-out in the list, one block per item with a time column and a bar colored by type, the body at 12 points or more, and no emoji and no "□". Added on 2026-12-06, after the owner read the first PDFs (spec, session 2026-12-06; research R11; plan.md, "Layout").

**Independent Test**: generate the PDFs of 2026-12-17, 2026-12-18, 2026-12-20 and 2027-01-03 of the example trip, and of a long day, and check them against User Story 3's scenarios.

### Tests for User Story 3 (write first, see them fail)

- [x] T029 [P] [US3] Change the printable tests in tests/unit/pdf/printable-text.unit.spec.ts (US3 scenario 9, FR-016, data-model.md "Printable text"):
  - an emoji, a flag, a family, a skin tone, "❤️", "₿" and a control character are left out, with no "□";
  - "Praia 🏖️ do Forte" gives "Praia do Forte", "🎉 Réveillon" gives "Réveillon" and "Jantar ❤️" gives "Jantar". A character left out at the start or end of a line of notes leaves no space there;
  - a text of emoji only gives "";
  - spaces the family typed elsewhere stay as typed, and so does a "□" the family typed;
  - the ignorables, NFC, tabs, separators and font coverage tests stay.
- [x] T030 [P] [US3] Write the tests of `dayItems` in tests/unit/pdf/day-items.unit.spec.ts (US1 scenarios 2, 6 and 8; US3 scenarios 2, 4 to 6 and 8; FR-022, FR-023; data-model.md "Which lodging goes where"):
  - the example trip's 17, 18 and 20 December and 3 January, as in the data-model's table;
  - a lodging that ends at 00:00: it covers no night on its last evening, and its check-out is on the day before its end date;
  - two lodgings that cover one night, in `compareAppointments`' order, and a check-out and a check-in on the same day;
  - a lodging of one day: an item with its start and end, and no band;
  - a check-in among appointments that start at the same time, ordered by end, then title, then registration.
- [x] T031 [P] [US3] Change the content tests in tests/unit/pdf/day-pdf-content.unit.spec.ts (US1 scenarios 1 to 4, 6 and 8; US3 scenarios 1, 2, 4, 5, 7 and 9). Change the fixtures in tests/unit/pdf/helpers/day-pdf-fixtures.ts if they need a second lodging or a day use. The tests cover:
  - `dayLine` "Domingo, 20 de dezembro de 2026" and `positionLine`;
  - `tripLine` "Férias de dezembro · Salvador", and the one left when the name or the destination has nothing printable;
  - the `band` of 2026-12-20, with only the address and booking code, and no `band` on 2027-01-03;
  - the `type`, `typeLabel`, `title`, `start`, `end` and `details` of `items`, for:
    - the tour;
    - the check-in, with every detail and no `end`;
    - the check-out, with no detail and no `end`;
    - a dinner ending at 2026-12-21T00:30, whose `end.date` is "21/12";
  - a title of emoji only shows its type's label, and a detail of emoji only is left out;
  - `emptyLine` on 2026-12-18.
- [x] T032 [P] [US3] Rewrite the renderer tests in tests/unit/pdf/day-pdf-renderer.unit.spec.ts (US3 scenarios 1 to 3, 10 and 11; US1 scenario 5; FR-021 to FR-026; data-model.md "Layout constants"), with spies on `text`, `fontSize`, `fillColor`, `rect`, `moveTo` and `switchToPage`:
  - the header's texts, in order, at their sizes, on page 1 only;
  - the band on page 1 only, its background and bar before its text;
  - the times at the left margin, and the type, title and details at the content's `x`;
  - the type written in its type's color, and each block's bar in it. A check-in or check-out uses the lodging color;
  - one line between blocks, and none after the last;
  - the body at 12 points or more, and only the zone line, the generation line and the page numbers at 10;
  - on a long day:
    - a block starts on a new page unless its start fits;
    - a block across pages keeps its `x` and gets a bar segment on each page;
    - every page is numbered;
  - the link still tappable, nothing written to disk, and SC-001 and SC-006 still met.

### Implementation for User Story 3

- [x] T033 [US3] Leave out the clusters the font cannot draw in src/pdf/printable-text.ts, with the spaces they leave (data-model.md "Printable text"; research R3, R11). T029 goes green.
- [x] T034 [P] [US3] Add the texts and the layout constants (data-model.md "Type labels and colors", "Layout constants"):
  - in src/pdf/constants/labels.ts: `TEXTS.bandHeading`, `TEXTS.checkIn`, `TEXTS.checkOut` and `TEXTS.tripLine`;
  - in src/pdf/constants/layout.ts, new: `FONT_SIZES`, moved from the renderer, `TYPE_COLORS`, `COLORS` and `MEASURES`.
- [x] T035 [US3] Implement `dayItems(appointments, date)` in src/pdf/day-items.ts with `appointmentsOn`, `compareAppointments` and `nextDay` (data-model.md "Which lodging goes where"). T030 goes green.
- [x] T036 [US3] Rebuild `dayPdfContent` in src/pdf/day-pdf-content.ts on `dayItems` (data-model.md `DayPdfContent.dayLine`, `DayPdfContent.tripLine`, `DayPdfContent.band`, `DayPdfContent.items`, `LodgingBand.stays`, `DayItem.typeLabel`, `DayItem.title`, `DayItem.start`, `DayItem.end` and `DayItem.details`). T031 goes green.
- [x] T037 [US3] Redraw the PDF in src/pdf/day-pdf-renderer.ts, as plan.md "Drawing a block" says (data-model.md "Layout constants"). T032 goes green, and the service, controller and User Story 2 tests stay green.

**Checkpoint**: `npm run test:unit` is green, and the PDFs of the example days read as User Story 3 says.

---

## Phase 7: Polish for the layout

- [x] T038 [P] Update CLAUDE.md's decision on the day's PDF: a character outside the supported set is left out, never a "□". Update README.md where it describes the PDF's look or the "□".
- [ ] T039 Run the checks of T025 again: the package.json scripts `typecheck`, `lint:check`, `format:check`, `test:unit`, `test:hooks`, `test:scripts` and `build`, then check dist/pdf/fonts/. All must pass.
- [ ] T040 Update the expected outcomes of [quickstart.md](./quickstart.md) for the band, the check-in and check-out, and no "□". Then run it again, against the local Docker Postgres and the built API, and delete the test rows:
  - render the pages of the PDFs of 2026-12-17, 2026-12-18, 2026-12-20, 2027-01-03 and the long day as images, show them to the owner, and wait for the owner's ok on the layout;
  - time SC-001 and SC-006 again.

  Local only: nothing runs against production.

- [ ] T041 Have the `reviewer` subagent compare the diff since T028 with specs/004-day-pdf/spec.md and CLAUDE.md. Fix what it reports, rerun T039, and show its report.
- [ ] T042 Commit on `feat/6-day-pdf` with a message ending in `(#6)` and at most 72 characters in total, then:
  1. push, which updates PR #24;
  2. add the new layout to the PR's description, with the counts of T039;
  3. move the issue #6 card to "Em revisão".

  The PR still has to be merged by the owner by 2026-12-12.

---

## Dependencies & Execution Order

### Phase dependencies

- **Setup (Phase 1)**: no dependency. T001 before T002 only for the build check; T003 is independent.
- **Foundational (Phase 2)**: depends on Setup. Blocks both stories.
- **User Story 1 (Phase 3)**: depends on Foundational.
- **User Story 2 (Phase 4)**: depends on User Story 1, whose code it checks.
- **Polish (Phase 5)**: depends on both stories.
- **User Story 3 (Phase 6)**: depends on the code of User Stories 1 and 2, which it redraws.
- **Polish for the layout (Phase 7)**: depends on User Story 3.

### Task dependencies

- T001 → T004 (fontkit) and T017 (pdfkit). T002 → T004 (fonts) and T017.
- T004 → T006, and T005 → T007.
- T003 and T007 → T009 → T010.
- T010 → T011, T013 and T014. T006 and T015 → T016 → T017 and T019. T018 and T019 → T020.
- T020 → T021 → T022.
- T029 → T033. T030 → T035. T031, T034 and T035 → T036. T032, T034 and T036 → T037.
- T037 → T039 → T040 → T041 → T042. T038 is independent.

### Within each story

The tests (all [P]) come first and must fail. Then the constants and pure functions, the renderer, the service, and the route with its Swagger docs.

## Parallel Opportunities

- **Phase 2**:
  - the tests T004 and T005;
  - the implementation T006, T007 and T008.
- **User Story 1**:
  - its test tasks T011, T012, T013 and T014;
  - T015 and T018 alongside the content and renderer work.
- **Polish**: T023 and T024.
- **User Story 3**:
  - its test tasks T029, T030, T031 and T032;
  - T033 and T034 alongside the other work.
- **Polish for the layout**: T038 alongside T039.

## Parallel Example: User Story 1

```bash
# Write the four test files of User Story 1 together, then watch them fail:
Task: "T011 content tests in tests/unit/pdf/day-pdf-content.unit.spec.ts"
Task: "T012 renderer tests in tests/unit/pdf/day-pdf-renderer.unit.spec.ts"
Task: "T013 DayPdfService tests in tests/unit/pdf/services/day-pdf.service.unit.spec.ts"
Task: "T014 GET /trips/:id/pdf tests in tests/unit/pdf/controllers/day-pdf.controller.unit.spec.ts"
```

## Parallel Example: Phase 2

```bash
# Different modules, no shared file:
Task: "T006 printable in src/pdf/printable-text.ts"
Task: "T007 findWithAppointments in src/trips/services/trips.service.ts"
Task: "T008 PDF_ERRORS in src/pdf/constants/pdf.errors.ts"
```

---

## Implementation Strategy

### MVP first

1. Phases 1 and 2: the foundation.
2. Phase 3 (US1). Stop and validate: the day's PDF downloads and reads right, with quickstart sections 4, 5 and 7.
3. Phase 4 (US2): mostly a check of US1's design.
4. Phase 5, then the PR. The spec requires both stories for delivery.
5. Phase 6 (US3) and Phase 7: the layout the owner asked for after reading the first PDFs. Stop at T040 for the owner's ok on the pages before the PR is updated.

### Incremental delivery

- Each story ends at a checkpoint with `npm run test:unit` green. It can be checked locally with the matching quickstart section.
- There is a single PR, #24, opened in T028 and updated in T042, because the feature is one issue (#6).
- No migration: the PR can merge any day, but it has to reach production by 2026-12-12 (Principle III).

## Notes

- [P] tasks touch different files and depend on no unfinished task.
- Every test task cites the spec scenarios or requirements it covers.
- Every implementing task cites data-model.md for what it builds:
  - `DayPdfContent.<field>` and `AppointmentBlock.<field>` (replaced by `DayItem.<field>` and `LodgingBand.<field>` in User Story 3);
  - `DayPdfQuery.date` and the day's rule in "Validation rules";
  - "Printable text", "Type labels" (now "Type labels and colors"), "Names", "Which lodging goes where" and "Layout constants".
- The plan's Open Items stay open, as the owner's call: pdfkit's module format (checked in T001), the fonts' download (asked in T002), the app's side, and the first run on Vercel.
- Do not read `.env`. Local runs use the Docker Postgres and explicit environment variables (CLAUDE.md and project memory).
