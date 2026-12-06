# Research: Day PDF

Phase 0 of the plan for [spec.md](./spec.md). Each decision was checked against the code on `main` after Today (#5): NestJS 11, TypeORM 0.3.31, class-validator 0.14.4, and Node 22.23.2 with ICU 78.2. The spec left no `NEEDS CLARIFICATION`. The library was chosen by the owner during planning, after a look at how the Força e Luz API makes its PDFs (`pdf-lib`, one fixed page, Helvetica).

## R1. pdfkit makes the PDF inside the request

**Decision**:

- `pdfkit` 0.20 (`^0.20.2`, MIT) as a runtime dependency, with `@types/pdfkit` 0.17 as a dev dependency, since pdfkit ships no types.
- **Why not 0.21**: pdfkit 0.21 (November 2026) moved to `fontkit` 3, which is ESM only. Node 22 loads it through `require`, but Jest's CommonJS runtime cannot, so no unit test could load pdfkit. 0.20.2, the last release before it, uses `fontkit` 2, which has a CommonJS build. Checked at install (T001): `require('pdfkit')` writes a PDF in Node, in Jest, and the build passes. Moving to 0.21 means running Jest with ESM support first.
- It is pure JavaScript, with no native binary, no browser and no external service, so the PDF is made within the API's own request (FR-015, Principles II and VII).
- It gives what the spec needs without layout code of our own:
  - line wrapping (UAX #14 through `linebreak`), splitting a word longer than the line, such as a link with no spaces (FR-008);
  - automatic page breaks (FR-017);
  - link annotations, so the link opens when tapped (FR-008);
  - TrueType fonts embedded as a subset of the glyphs used, through `fontkit` (R2, SC-001).

**Rationale**: the spec asks for wrapped text, several pages, page numbers, tappable links and characters beyond the standard PDF fonts. pdfkit covers all of it, and the rest of this feature is pure functions around it.

**Alternatives considered**:

- **`pdf-lib`, as in the Força e Luz API**: rejected by the owner. Its standard Helvetica uses WinAnsi, which cannot encode "→" (the example flight "Voo GRU → SSA") nor Latin Extended-A, so it would need `@pdf-lib/fontkit` and a TTF anyway. Wrapping, page breaks and link annotations would be written by hand. No release since 2021.
- **A headless browser** (`puppeteer` with a serverless Chromium): rejected. It is tens of megabytes in the function and seconds of cold start, for a single page of text.
- **`pdfmake`**: rejected. It is a declarative layer over pdfkit with its own font file system, more than one layout needs.
- **A PDF rendering service**: rejected. A third party would receive the itinerary (FR-015, Principle II), and most cost money (Principle VII).

## R2. DejaVu Sans, committed with the code

**Decision**:

- Two files of DejaVu Sans 2.37.3, `DejaVuSans.ttf` and `DejaVuSans-Bold.ttf`, with the font's license file, in `src/pdf/fonts/`.
- **Shipping**: they reach `dist` through a new `nest-cli.json` assets entry, `pdf/fonts/**/*`, like the email templates. `vercel.json` already includes `dist/**` in the function.
- **Loading**: by path, `path.join(__dirname, '..', 'fonts', file)`, as `MailTemplateRenderer` finds its templates.
- **Obtaining them**: copied once from the npm package `dejavu-fonts-ttf@2.37.3`, which is not kept as a dependency. The implementation task asks the owner before the download.

**Rationale**:

- DejaVu Sans covers every block FR-016 names: Basic Latin, Latin-1, Latin Extended-A, General Punctuation, Currency Symbols, Arrows, and the replacement mark "□" (U+25A1).
- Its license (Bitstream Vera, with DejaVu's changes in the public domain) allows redistribution with the license file.
- pdfkit embeds only the glyphs used, so a PDF stays in the tens of kilobytes although each file is about 700 KB.

**Alternatives considered**:

- **The 14 standard PDF fonts**: rejected, for the same encoding limits as Helvetica in R1.
- **Noto Sans**: rejected. Its base font lacks most of the Arrows block, so it would need a second font and a fallback rule.
- **Reading the font from `node_modules` at runtime**: rejected. The function includes `dist/**` only, and file tracing of a path built at runtime is not guaranteed.

## R3. Printable text: every character the font cannot draw is left out

> Changed on 2026-12-06 (R11): a cluster the font cannot draw was first replaced by one "□". The owner wants no emoji and no "□" in the PDF, so step 5 now leaves it out.

**Decision**: a pure function `printable(text)` in `src/pdf/printable-text.ts`, applied to every text that comes from the family (trip name and destination, appointment title and details):

1. Normalize to NFC, so "é" typed as "e" plus a combining accent is one code point the font has.
2. Turn `\r\n` and `\r` into `\n`, a tab into a space, and U+2028 and U+2029 into `\n`.
3. Split into user-perceived characters (grapheme clusters) with `Intl.Segmenter('pt-BR', { granularity: 'grapheme' })`.
4. In each cluster, drop every code point with the Unicode property `Default_Ignorable_Code_Point` (`/\p{Default_Ignorable_Code_Point}/gu`): zero-width characters (U+200B to U+200D, U+2060, U+FEFF), variation selectors (U+FE00 to U+FE0F, U+E0100 to U+E01EF), the bidirectional marks (U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069), U+034F and the soft hyphen. They draw nothing, so none of them may become a "□" (T027).
5. A cluster with nothing left disappears. A cluster whose code points are all in the supported set stays as it is. Any other cluster is left out too, and a space it leaves doubled, or at the start or end of a line, goes with it (R11).

The supported set is a constant, `SUPPORTED_CODE_POINTS`, made of ranges: `\n`, U+0020 to U+007E, U+00A0 to U+017F, General Punctuation from U+2010 to U+205E without its format characters, Currency Symbols, Arrows (U+2190 to U+21FF), and U+25A1. A unit test opens the bundled font with `fontkit` and asserts a glyph for every code point in the set. A sign DejaVu lacks, such as a currency sign newer than its release, is left out of the ranges, and is left out of the text as FR-016 allows. The five signs FR-016 names ("$", "£", "¥", "€", and "R$", made of "R" and "$") must be in the set.

**Rationale**:

- A family emoji (several code points joined by U+200D), a flag (two regional indicators) or an emoji with a skin tone is one character to the reader, so it becomes one "□", as FR-016 asks.
- Dropping the ignorable code points before the check keeps "❤️" (U+2764 with U+FE0F) as one "□", and a lone zero-width space leaves no mark. A phone number copied on a phone often comes wrapped in bidirectional marks, and prints without a "□" on each side.
- A fixed set, tested against the font, keeps the rule deterministic and needs no `fontkit` call at runtime.
- `Intl.Segmenter` needs full ICU. Node 22's official builds, locally and on Vercel, have it (ICU 78.2 locally).

**Alternatives considered**:

- **Let pdfkit draw the missing glyph**: rejected. It draws the font's `.notdef` box per code point, so a family emoji would show several boxes, and some readers show nothing.
- **Asking the font at runtime** (`fontkit`'s `hasGlyphForCodePoint`): rejected. It works, but it reaches into pdfkit's internals or adds a runtime dependency, for a set that does not change between requests.
- **Removing unsupported characters**: first rejected, when FR-016 asked for a visible mark. Chosen on 2026-12-06 (R11).

## R4. The content of the PDF is built by a pure function

**Decision**: `dayPdfContent(trip, appointments, date, generatedAt)` in `src/pdf/day-pdf-content.ts` returns every text of the PDF, already in Portuguese and printable, and the file name. The renderer (R5) only lays it out. The structure is in [data-model.md](./data-model.md).

- **The day's appointments**: `appointmentsOn(appointments, date)` from `src/appointments/itinerary.ts`, the same function behind the trip view and Today, so the PDF and the app always agree (FR-007, SC-002).
- **Weekdays and months**: fixed tables of Portuguese names, with the weekday from `Date.UTC(...).getUTCDay()`. ICU's locale data never changes the text, and the process's zone never moves the date.
- **"Dia N de M"**: the number of days from the start date, counted with `Date.UTC`, plus one.
- **Times**: `HH:MM` from the saved time. When the start or end date is not the PDF's day, `DD/MM` comes first. Start and end are joined by " – ".
- **The generation moment**: `localAt(clock.now(), trip.timeZone)` from `src/appointments/local-time.ts`, read once (R8), shown as "Gerado em DD/MM/AAAA às HH:MM".
- **The file name** (FR-005): the destination is decomposed (NFD), its combining marks are removed, it is lowercased, each run of characters other than `a` to `z` and `0` to `9` becomes one hyphen, and hyphens at either end go. An empty result leaves the name `roteiro-YYYY-MM-DD.pdf`.

**Rationale**: the spec's acceptance scenarios are about texts and their order. A pure function lets the tests check them exactly, with no PDF parsing.

**Alternatives considered**:

- **Formatting dates with `Intl.DateTimeFormat('pt-BR')`**: rejected. Its output may change with the ICU release, and it needs a zone to read a calendar date safely.
- **Letters beyond `a` to `z` in the file name**: rejected. A non-ASCII name needs the `filename*` form of `Content-Disposition`, which some download managers ignore. "ß", "æ" or "ø" become hyphens. No Brazilian destination is affected.

## R5. The layout

> Replaced on 2026-12-06 by R11 for the sizes, the header, the band and the blocks. The page, the page numbers, the output and the metadata below still hold.

**Decision**: `renderDayPdf(content)` in `src/pdf/day-pdf-renderer.ts` returns a `Promise<Buffer>`.

- **Page**: A4 portrait, with margins of 48 points, and 64 at the bottom to leave room for the page number.
- **Sizes**, in one constant, `FONT_SIZES`, every one at least 10 points (FR-019): trip name 18 bold, other header lines 12, appointment title 13 bold, type and times 11, labels 10 bold, values and notes 11, page number 10.
- **First page** (FR-006, FR-012): trip name, destination, weekday and date, "Dia N de M", the time zone line and the generation line, then the appointments, or "Nenhum compromisso neste dia.".
- **Each appointment**: type and times on one line, the title in bold, then each detail it has as one paragraph, "Label: value", the label in bold, starting on its own line and wrapped (FR-008). A link is drawn with pdfkit's `link` option. Before an appointment, if less than a block's first three lines fit on the page, a new page starts, so a title is never left alone at the bottom.
- **Page numbers**: the document is created with `bufferPages: true`. After the content, each page is visited with `switchToPage`, and "Página N de M" is drawn in its bottom margin with `lineBreak: false`, after setting that page's bottom margin to 0 so that pdfkit does not add a page for it. Later pages show nothing else.
- **Output**: the chunks are gathered into one `Buffer` when the document ends. The whole PDF is built before the answer starts, so a failure becomes the catalog's `SRV-003` and never a cut file. Nothing touches the disk (FR-013).
- **Metadata**: title "Roteiro – {trip name} – DD/MM/AAAA" and language `pt-BR`.

**Rationale**: one simple, readable layout (FR-019, no options) that prints on A4 and reads on a phone at the page's width.

**Alternatives considered**:

- **Streaming the PDF to the response**: rejected. A failure in the middle would send a cut file with a `200`. A day is a few pages, so memory is not a concern.
- **A header on every page**: rejected by the owner in the clarify session. Later pages show only the page number.

## R6. One consistent read of the trip and its appointments

**Decision**:

- A new `TripsService.findWithAppointments(id)` reads the trip and its appointments in one transaction at `REPEATABLE READ` isolation: `dataSource.transaction('REPEATABLE READ', ...)`. It refuses a malformed or unknown id with `TRIP-001`, as `findOne` does.
- `findItinerary` (the trip view) uses it too, so both read the same way.
- `TripsModule` exports `TripsService`, for the PDF module.

**Rationale**:

- Today, `findItinerary` reads the trip, then its appointments, in two queries outside a transaction. A trip deleted between them gives a trip with no appointments, and a PDF of an empty day. FR-013 forbids it.
- At `REPEATABLE READ`, Postgres takes one snapshot at the first query, and every later query in the transaction sees it. A read takes no lock, so it never waits for a write, nor makes one wait.
- A transaction is the unit PgBouncer's transaction mode keeps on one connection, so this works behind Neon's pooler.

**Alternatives considered**:

- **One query joining the trip and its appointments**: rejected. It is also one snapshot, but it changes the entity mapping for a gain the transaction already gives.
- **Taking the itinerary advisory lock**: rejected. A read would wait for writes and make them wait, with no gain over a snapshot.
- **A transaction at the default `READ COMMITTED`**: rejected. Each query sees what was committed before it started, so the gap between the two queries stays.

## R7. Endpoint, module and refusals

**Decision**:

- **Module**: a new `src/pdf/` module, `PdfModule`, imported by `AppModule`. It imports `TripsModule` and provides `Clock` (as `TodayModule` does).
- **Endpoint**: `GET /trips/:id/pdf?date=YYYY-MM-DD`, in `DayPdfController` (`@Controller('trips')`, `@Get(':id/pdf')`), guarded by `AuthJwtGuard`.
- **Query**: `DayPdfQueryDto` with one field, `date`, composed with `requestField`: `BlankAsEmpty()`, then `IsNotEmpty` ("Informe o dia."), then `IsCalendarDate` from 2000 to 2099 ("Data inválida. Use AAAA-MM-DD.", "A data deve estar entre 2000 e 2099."). The DTO also makes the global pipe refuse any other parameter (`VAL-001`). A repeated `date` keeps the last value, through `hpp`.
- **Answer**: a `StreamableFile` of the buffer, with `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="roteiro-salvador-2026-12-20.pdf"` and `Cache-Control: no-store` (FR-013).
- **Refusals**: a new catalog `src/pdf/constants/pdf.errors.ts`, `PDF_ERRORS`, with `DAY_NOT_IN_TRIP`, a `BadRequestException` with id `PDF-001`. The order follows from where each check runs: the guard (`AUTH-003`), the pipe (`VAL-001`), then the service (`TRIP-001`, then `PDF-001`).
- **Swagger**: `@ApiProduces('application/pdf')`, a binary `200`, and the `400`, `401` and `404` answers with their ids.

**Rationale**:

- The route sits under the trip it reads, and the day travels as a query detail, as the owner chose, so a missing day is a `VAL-001` with a message, not a `404` for an unknown route.
- A module of its own keeps the PDF's dependency (`pdfkit`) and its fonts out of the trips module, and the dependencies one way: `pdf` imports `trips`, which imports `appointments`.

**Alternatives considered**:

- **The endpoint in `TripsController`**: rejected. The trips module would carry the PDF's dependency, fonts and catalog.
- **`404` for a day outside the trip**: rejected. The trip exists; the request asks for a day it does not have, like the other trip refusals, which answer `400`.
- **`Content-Disposition: inline`**: rejected. The app saves or shares the file, and `attachment` carries the name it should use.

## R8. Clock and zones

**Decision**: `DayPdfService` calls `Clock.now()` once per request, only for the generation moment. Every other text comes from saved dates and clock times, which never pass through a zone. The service tests fix the clock and set `process.env.TZ` far from UTC, such as `Pacific/Kiritimati`.

**Rationale**: SC-003 asks for the same content whatever the zones of the phone and the server. Only the generation moment depends on the clock, and it is read in the trip's zone (FR-012).

## R9. Tests without a database or a PDF reader

**Decision**:

- **Content** (`day-pdf-content.unit.spec.ts`): every text of US1, scenarios 1 to 8, and the edge cases on times, details and the file name, checked as strings.
- **Printable text** (`printable-text.unit.spec.ts`): Portuguese letters and symbols kept, an emoji, a family emoji, a flag, a skin tone, "❤️", a tab, U+2028, a lone zero-width space, the bidirectional marks around a phone number, a combining accent. A second suite opens the bundled font with `fontkit` (a dev dependency, the major version pdfkit uses) and checks a glyph for every supported code point.
- **Renderer** (`day-pdf-renderer.unit.spec.ts`): the real pdfkit and fonts, with a spy on `PDFDocument.prototype.text` and `fontSize` to record what is drawn on which page and at which size. It checks:
  - the header and the generation line only on page 1;
  - "Página N de M" on every page;
  - no size under 10;
  - the `%PDF-` signature, and more than one page for a long day;
  - a 2000-character link with no spaces drawn without error;
  - SC-001: 10 appointments in under 2 seconds and under 1 MB;
  - SC-006: 50 appointments at maximum length with emoji, complete, in under 10 seconds.
- **Service** (`day-pdf.service.unit.spec.ts`): mocked `TripsService`, `Clock` and renderer. `TRIP-001` before `PDF-001`, the first and last day accepted, the days just outside refused, one clock call, the generation moment in the trip's zone with the process far from UTC.
- **Controller** (`day-pdf.controller.unit.spec.ts`): supertest with the real guard and strategy, as Today's tests do. `AUTH-003`, every `VAL-001` message of US1 scenario 11, an unknown parameter, the three headers, and a body that starts with `%PDF-`.
- **Trips service**: `findWithAppointments` opens a `REPEATABLE READ` transaction, reads both through its manager, and answers `TRIP-001` for a missing trip. `findItinerary` uses it.

**Rationale**: pdfkit encodes text as glyph ids of the subset font, so the PDF's bytes cannot be searched for words. Checking the texts in the pure content and recording the renderer's calls covers the spec without adding a PDF parser.

**Alternatives considered**:

- **Extracting the text with `pdfjs-dist` or `pdf-parse`**: rejected for now. It is a large dev dependency, and the spy gives the same assurance. It can be added later if the layout grows.
- **Mocking pdfkit, as the Força e Luz tests mock `pdf-lib`**: rejected. Page breaks and wrapping are what can go wrong, and a mock would hide them.

## R10. No migration, no new environment variable

**Decision**: the feature only reads. No table, column or index changes, and no new environment variable. The changes outside `src/pdf/` are `nest-cli.json` (the fonts as assets), `package.json` (`pdfkit`, and `fontkit` and maybe `@types/pdfkit` as dev dependencies), `TripsModule` (exports `TripsService`), `TripsService` (R6) and `AppModule`.

**Rationale**: with no migration, nothing has to run against production by hand. The feature still reaches production by 2026-12-12 (Principle III, spec clarification).

## R11. The layout, redrawn (2026-12-06)

The owner read the first PDFs and found them hard to scan: every line had nearly the same size, the lodging was repeated as a block on every day of the stay, and an emoji left a "□". The spec's Layout section (FR-021 to FR-026) and User Story 3 describe the new page. The endpoint, the service, the snapshot read and the refusals do not change.

**Decision**:

- **Which lodging goes where** (FR-022, FR-023), in a new pure file, `src/pdf/day-items.ts`:
  - a lodging covers the night of day D when `appointmentsOn` lists it on D and on the next day: its start date is D or before, and its end is after `nextDay(D)T00:00`;
  - the lodgings that cover the night form the band, in `appointmentsOn`'s order;
  - a lodging that covers at least one night is never an item. It gives a check-in item on its start date and a check-out item on the last day `appointmentsOn` lists it (its end date, or the day before when it ends at 00:00);
  - the items are sorted with `compareAppointments` (`src/appointments/itinerary.ts`), a check-in or check-out counting as starting and ending at its one time, so the order rule stays the trip view's.
- **Content** (`dayPdfContent`): the day line gets a capital first letter, the trip's name and destination become one line joined by " · ", and the blocks carry their times as separate marks (`{ date?, time }`) for the time column, and the type that decides their color. A title with nothing printable left shows its type's label.
- **Printable text** (R3): a cluster the font cannot draw is left out. A space it leaves doubled, or at the start or end of a line, goes with it. No "□" is ever added.
- **Drawing** (`renderDayPdf`), with every measure and color in `src/pdf/constants/layout.ts`:
  - the header of FR-021, then the band: a light rectangle in the lodging color, measured with `heightOfString` before it is filled, and its bar;
  - each block: the times written at the left margin, the content at an `x` past the time column and the bar, with an explicit `width`;
  - the bar segments of each block, one per page it spans, are recorded while drawing and filled at the end, with the page numbers, through `switchToPage`;
  - a thin line between one block and the next;
  - a block starts on a new page unless its times, type, title and first detail fit, measured with `heightOfString`.
- **Sizes** (FR-025): the body at 12 points or more, titles and times larger, and only the zone line, the generation line and the page numbers at 10.
- **Colors**: one per type, each with a contrast of at least 4.5:1 on white, so the type's label can be written in it. The type is always written, so color only helps.

**Rationale**:

- The band answers "where do we sleep tonight" once, at the top, and the list keeps only what happens at a time: the check-in and check-out are the moments the family acts on.
- A time column read from top to bottom gives the day's rhythm at a glance, as on a printed agenda.
- Measures and colors in one constants file keep the renderer's tests exact, as `FONT_SIZES` already does.
- Leaving an emoji out loses only decoration: the family types emoji as ornaments, never as the only word for something.

**Alternatives considered**:

- **The lodging as a block on every day**: the first layout. Rejected by the owner: it repeats itself on every day of the stay.
- **Every detail of the lodging in the band**: rejected by the owner, who listed its address and booking code. The rest is on its check-in.
- **Color only, with no type label**: rejected by the owner. It is lost in a black-and-white print.
- **An emoji font**: rejected. A color emoji font weighs about 10 MB, pdfkit draws no color glyphs, and the owner wants no emoji.
- **One "□" per character**: the first rule. Rejected by the owner.
- **Moving the PDF to HTML and a headless browser**: rejected. It needs Chromium in the serverless function, far beyond its size limit (Principle VII).
