# Data Model: Day PDF

Nothing is stored. The PDF is computed at each request from a trip and its appointments, read in one snapshot ([research.md](./research.md), R6), and the moment of the request. No table, column, index or migration changes.

## Inputs

| Input        | Source                                                                  | Used for                                                     |
| ------------ | ----------------------------------------------------------------------- | ------------------------------------------------------------ |
| Trip         | `trips` row (feature #3): name, destination, dates, time zone           | Header, the days that can be exported, the generation moment |
| Appointments | `appointments` rows of the trip (feature #4)                            | The day's list, through `appointmentsOn(appointments, date)` |
| Day          | `date` query detail, `YYYY-MM-DD`, years 2000–2099                      | Which day; refused with `PDF-001` outside the trip's dates   |
| Now          | `Clock.now()`, once per request, read in the trip's zone, to the minute | "Gerado em"                                                  |

## DayPdfContent (computed by `dayPdfContent`)

Every text is in Brazilian Portuguese and already passed through `printable` (R3) when it comes from the family.

| Field           | Example (spec's example trip, 2026-12-20, generated on 2026-12-15T10:00) | Rule                                                                           |
| --------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| `fileName`      | `roteiro-salvador-2026-12-20.pdf`                                        | FR-005 and research R4. Without a usable destination: `roteiro-2026-12-20.pdf` |
| `documentTitle` | `Roteiro – Férias de dezembro – 20/12/2026`                              | PDF metadata only                                                              |
| `tripName`      | `Férias de dezembro`                                                     | The trip's name                                                                |
| `destination`   | `Salvador`                                                               | The trip's destination                                                         |
| `dayLine`       | `domingo, 20 de dezembro de 2026`                                        | Weekday and month from fixed tables, day without a leading zero                |
| `positionLine`  | `Dia 4 de 18`                                                            | Days since the start date plus one, of the trip's number of days               |
| `zoneLine`      | `Horários no fuso do destino: America/Bahia`                             | The trip's zone as saved                                                       |
| `generatedLine` | `Gerado em 15/12/2026 às 10:00`                                          | `localAt(now, trip.timeZone)`                                                  |
| `appointments`  | four blocks, below                                                       | `appointmentsOn(appointments, date)`, in the trip view's order                 |
| `emptyLine`     | `Nenhum compromisso neste dia.`                                          | Present only when `appointments` is empty                                      |

### AppointmentBlock (each item of `DayPdfContent.appointments`)

| Field     | Example ("Pousada do Farol" on 2026-12-20)             | Rule                                                                                         |
| --------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `type`    | `Hospedagem`                                           | From the type table below                                                                    |
| `title`   | `Pousada do Farol`                                     | The appointment's title                                                                      |
| `times`   | `17/12 14:00 – 03/01 12:00`                            | `HH:MM`, preceded by `DD/MM` when its date is not the PDF's day; joined by " – "             |
| `details` | `Endereço`, `Código de reserva`, `Link`, in that order | Only the details present, in the order Local, Endereço, Código de reserva, Link, Observações |

Each detail is a `{ label, value }`. The link's detail also carries `href`, the saved link, so the renderer makes it tappable. Notes keep their line breaks.

### Type labels

| Saved type     | Label in the PDF      |
| -------------- | --------------------- |
| `transport`    | `Voo ou transporte`   |
| `lodging`      | `Hospedagem`          |
| `meal_or_tour` | `Refeição ou passeio` |
| `free_time`    | `Horário livre`       |

### Names

- **Weekdays**, from Sunday: domingo, segunda-feira, terça-feira, quarta-feira, quinta-feira, sexta-feira, sábado.
- **Months**: janeiro, fevereiro, março, abril, maio, junho, julho, agosto, setembro, outubro, novembro, dezembro.

## Validation rules

- `DayPdfQuery.date`: present and not blank ("Informe o dia."), `YYYY-MM-DD` and a real date ("Data inválida. Use AAAA-MM-DD."), year 2000 to 2099 ("A data deve estar entre 2000 e 2099."). Any other query parameter: "O campo `<name>` não é permitido.". All under `VAL-001`, every problem in one refusal.
- The trip id: malformed or unknown gives `TRIP-001`.
- The day: `trip.startDate <= date <= trip.endDate`, compared as text, else `PDF-001`.

## Printable text (research R3)

| Input                                                          | In the PDF   |
| -------------------------------------------------------------- | ------------ |
| Letters and symbols in the supported set ("ç", "→", "€", "“")  | As typed     |
| "e" followed by a combining acute accent                       | "é" (NFC)    |
| A tab                                                          | A space      |
| `\r\n`, `\r`, U+2028, U+2029                                   | A line break |
| A zero-width space, joiner or non-joiner, U+2060, U+FEFF alone | Nothing      |
| A variation selector alone                                     | Nothing      |
| "🏖️", "❤️", "👍🏽", "🇧🇷", "👨‍👩‍👧"                                   | One "□" each |

## Layout constants (research R5)

- Page: A4 portrait (595.28 × 841.89 points), margins 48 points, 64 at the bottom.
- `FONT_SIZES`: trip name 18, header lines 12, appointment title 13, type and times 11, labels 10, values and notes 11, page number 10. None under 10 (FR-019).
- Each detail: one paragraph, "Label: value", the label in bold, starting on its own line and wrapping. Notes keep their line breaks after the label.
- Page 1: the header, the generation line, then the appointments or the empty line. Every page: "Página N de M" at the bottom. Later pages: nothing else.

## Read consistency (research R6)

`TripsService.findWithAppointments(id)` reads the trip and its appointments in one `REPEATABLE READ` transaction, so both come from one snapshot. It takes no lock. `findItinerary` (the trip view) uses it too.
