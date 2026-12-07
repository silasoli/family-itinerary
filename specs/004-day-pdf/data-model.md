# Data Model: Day PDF

Nothing is stored. The PDF is computed at each request from a trip and its appointments, read in one snapshot ([research.md](./research.md), R6), and the moment of the request. No table, column, index or migration changes.

## Inputs

| Input        | Source                                                                  | Used for                                                            |
| ------------ | ----------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Trip         | `trips` row (feature #3): name, destination, dates, time zone           | Header, the days that can be exported, the generation moment        |
| Appointments | `appointments` rows of the trip (feature #4)                            | The band and the day's list, through `dayItems(appointments, date)` |
| Day          | `date` query detail, `YYYY-MM-DD`, years 2000–2099                      | Which day; refused with `PDF-001` outside the trip's dates          |
| Now          | `Clock.now()`, once per request, read in the trip's zone, to the minute | "Gerado em"                                                         |

## DayPdfContent (computed by `dayPdfContent`)

Every text is in Brazilian Portuguese and already passed through `printable` (R3) when it comes from the family. The layout of 2026-12-06 (research R11) gave this shape.

| Field           | Example (spec's example trip, 2026-12-20, generated on 2026-12-15T10:00) | Rule                                                                                     |
| --------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `fileName`      | `roteiro-salvador-2026-12-20.pdf`                                        | FR-005 and research R4. Without a usable destination: `roteiro-2026-12-20.pdf`           |
| `documentTitle` | `Roteiro – Férias de dezembro – 20/12/2026`                              | PDF metadata only                                                                        |
| `dayLine`       | `Domingo, 20 de dezembro de 2026`                                        | Weekday and month from fixed tables, the first letter a capital, no leading zero         |
| `positionLine`  | `Dia 4 de 18`                                                            | Days since the start date plus one, of the trip's number of days                         |
| `tripLine`      | `Férias de dezembro · Salvador`                                          | The trip's name and destination joined by " · ", or the one left when the other is empty |
| `zoneLine`      | `Horários no fuso do destino: America/Bahia`                             | The trip's zone as saved                                                                 |
| `generatedLine` | `Gerado em 15/12/2026 às 10:00`                                          | `localAt(now, trip.timeZone)`                                                            |
| `band`          | one stay, "Pousada do Farol", below                                      | `LodgingBand`. Absent when no lodging covers the night (FR-022)                          |
| `items`         | three items, below                                                       | `dayItems(appointments, date)` (R11), in the trip view's order                           |
| `emptyLine`     | `Nenhum compromisso neste dia.`                                          | Present only when `items` is empty                                                       |

### LodgingBand (`DayPdfContent.band`)

| Field     | Example (2026-12-20)                                                      | Rule                                                            |
| --------- | ------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `heading` | `Hoje dormimos em`                                                        | Fixed text                                                      |
| `stays`   | `[{ title: 'Pousada do Farol', details: [Endereço, Código de reserva] }]` | One per lodging that covers the night, in the trip view's order |

Each stay's `details` holds only its address and booking code, those it has, in that order (FR-022). A stay whose title has nothing printable left shows `Hospedagem`.

### DayItem (each item of `DayPdfContent.items`)

| Field       | Example ("Passeio no Pelourinho" on 2026-12-20) | Rule                                                                                                                   |
| ----------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `type`      | `meal_or_tour`                                  | The saved type. It picks the color; a check-in or check-out is `lodging`                                               |
| `typeLabel` | `Refeição ou passeio`                           | From the type table below. `Check-in` or `Check-out` for those                                                         |
| `title`     | `Passeio no Pelourinho`                         | The appointment's title. With nothing printable left, its saved type's label: `Hospedagem` for a check-in or check-out |
| `start`     | `{ time: '10:00' }`                             | A `TimeMark`: `HH:MM`, and `date` as `DD/MM` only when it falls on another day than the PDF's                          |
| `end`       | `{ time: '12:00' }`                             | A `TimeMark`. Absent for a check-in or check-out, which have one time                                                  |
| `details`   | `Local`, `Observações`                          | In the order Local, Endereço, Código de reserva, Link, Observações. All a check-in has; none for a check-out           |

Each detail is a `{ label, value }`. The link's detail also carries `href`, the saved link, so the renderer makes it tappable. Notes keep their line breaks. A detail with nothing printable left is not included.

### Which lodging goes where (`dayItems`, research R11)

- A lodging **covers the night** of day D when `appointmentsOn` lists it on D and on the next day: `startDate <= D` and its end is after `nextDay(D)T00:00`.
- The lodgings that cover the night of the PDF's day are the band's stays.
- A lodging that covers **at least one night** is never an item. It gives:
  - a check-in item on its start date, at its start;
  - a check-out item on the last day `appointmentsOn` lists it (its end date, or the day before when it ends at 00:00), at its end.
- A lodging that covers **no night** is an item like any appointment, with its start and end.
- The items are sorted with `compareAppointments`, a check-in or check-out counting as starting and ending at its one time.

| Day of the example trip | Band               | Items                                                         |
| ----------------------- | ------------------ | ------------------------------------------------------------- |
| 2026-12-17              | "Pousada do Farol" | "Voo GRU → SSA" 08:10–10:35, check-in 14:00 with every detail |
| 2026-12-18              | "Pousada do Farol" | none: the empty line                                          |
| 2026-12-20              | "Pousada do Farol" | the tour, the lunch and the dinner                            |
| 2027-01-03              | none               | check-out 12:00, title only                                   |

### Type labels and colors

| Saved type     | Label in the PDF      | Color     |
| -------------- | --------------------- | --------- |
| `transport`    | `Voo ou transporte`   | `#1D4ED8` |
| `lodging`      | `Hospedagem`          | `#6D28D9` |
| `meal_or_tour` | `Refeição ou passeio` | `#C2410C` |
| `free_time`    | `Horário livre`       | `#15803D` |

Every color has a contrast of at least 4.5:1 on white, so the type's label is written in it. A check-in or check-out uses the lodging color, and so does the band.

### Names

- **Weekdays**, from Sunday: domingo, segunda-feira, terça-feira, quarta-feira, quinta-feira, sexta-feira, sábado.
- **Months**: janeiro, fevereiro, março, abril, maio, junho, julho, agosto, setembro, outubro, novembro, dezembro.

## Validation rules

- `DayPdfQuery.date`: present and not blank ("Informe o dia."), `YYYY-MM-DD` and a real date ("Data inválida. Use AAAA-MM-DD."), year 2000 to 2099 ("A data deve estar entre 2000 e 2099."). Any other query parameter: "O campo `<name>` não é permitido.". All under `VAL-001`, every problem in one refusal.
- The trip id: malformed or unknown gives `TRIP-001`.
- The day: `trip.startDate <= date <= trip.endDate`, compared as text, else `PDF-001`.

## Printable text (research R3 and R11)

| Input                                                                      | In the PDF                                                     |
| -------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Letters and symbols in the supported set ("ç", "→", "€", "“")              | As typed                                                       |
| "e" followed by a combining acute accent                                   | "é" (NFC)                                                      |
| A tab                                                                      | A space                                                        |
| `\r\n`, `\r`, U+2028, U+2029                                               | A line break                                                   |
| A code point that draws nothing (`Default_Ignorable_Code_Point`)           | Nothing                                                        |
| An emoji or any cluster the font cannot draw: "🏖️", "❤️", "👍🏽", "🇧🇷", "👨‍👩‍👧" | Nothing, and a space left doubled or at a line's edge goes too |
| "Praia 🏖️ do Forte"                                                        | "Praia do Forte"                                               |
| A no-break space (U+00A0, U+202F)                                          | As typed; next to a cluster left out, a space like any other   |
| A space the font lacks, such as a thin space (U+2009)                      | A space                                                        |
| A line with nothing but spaces left once its clusters are left out         | Gone, with its line break                                      |

## Layout constants (research R11, in `src/pdf/constants/layout.ts`)

- **Page**: A4 portrait (595.28 × 841.89 points), margins 48 points, 64 at the bottom.
- **Columns of a block**: the time column, 64 points wide, at the left margin; the bar, 4 points wide, 10 points after it; the content, 10 points after the bar, to the right margin.
- **`FONT_SIZES`**:

  | Text                                    | Size | Weight     |
  | --------------------------------------- | ---- | ---------- |
  | Day line                                | 22   | Bold       |
  | Position line                           | 14   | Bold       |
  | Trip line                               | 13   | Regular    |
  | Zone line, generation line, page number | 10   | Regular    |
  | Band heading                            | 12   | Regular    |
  | Band title                              | 14   | Bold       |
  | Block times                             | 16   | Bold       |
  | A time's other date (`DD/MM`)           | 12   | Regular    |
  | Type label                              | 12   | Bold       |
  | Title                                   | 15   | Bold       |
  | Detail label and value, empty line      | 12   | Label bold |

  The body is never under 12 points, and only the zone line, the generation line and the page number are at 10 (FR-025).

- **Colors**: the type colors above; text `#1A1A1A`; small print `#555555`; the line between blocks `#D4D4D4`, 0.75 points; the band's background `#F3EEFC`.
- **Spacing**: 10 points above and below the line between blocks; 10 points of padding inside the band; 16 points between the header and the band, and between the band and the list.
- **Page 1**: the header, the band, then the items or the empty line. **Every page**: "Página N de M" at the bottom. **Later pages**: items only, after the rest of a band too long for page 1, which goes on at the top of page 2 with its background and bar, each lodging whole.
- **Page breaks**: a block starts on a new page unless its times, type, title and first detail fit. A longer block continues on the next page, in its column, with a bar segment on each page it spans.

## Read consistency (research R6)

`TripsService.findWithAppointments(id)` reads the trip and its appointments in one `REPEATABLE READ` transaction, so both come from one snapshot. It takes no lock. `findItinerary` (the trip view) uses it too.
