# Feature Specification: Day PDF

**Feature Branch**: `feat/6-day-pdf`

**Issue**: #6 (PDF do dia)

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "PDF do dia (issue #6). Exportar o roteiro de um dia da viagem em PDF, em português e no fuso da viagem, gerado na hora e nunca guardado. Fora: PDF da viagem inteira ou de vários dias, envio por e-mail ou WhatsApp, guardar ou listar PDFs já gerados, personalizar layout." From the issue: "o roteiro de um dia em PDF, em português e no fuso da viagem, gerado na hora e sem ser guardado."

## Clarifications

### Session 2026-12-05

- Q: By when must the day's PDF be in production, given that from 2026-12-13 only fixes ship (Principle III)? → A: By 2026-12-12. It is a new feature, so it reaches production before the cut-off, as Today did, and only fixes follow.
- Q: How does the app send the day it wants? → A: As the `date` query detail of a request on the trip, `GET /trips/{id}/pdf?date=YYYY-MM-DD`, like Today's `at`. A missing or invalid day is then an invalid detail (`VAL-001`), never an unknown route.
- Q: What does the PDF show when the trip or its appointments change while it is being generated? → A: A consistent picture: the trip and its appointments are read together, as of one moment. A change shows completely or not at all, and a trip deleted during the request gives `TRIP-001`, never a PDF of an empty day.
- Q: What is the PDF file named? → A: After the destination and the day, `roteiro-<destination>-YYYY-MM-DD.pdf`, such as `roteiro-salvador-2026-12-20.pdf`, so the PDFs of two trips on a day of change never share a name.
- Q: When a day takes more than one page, what do the later pages show? → A: Only "Página N de M". The header and the generation moment are on the first page only.

### Session 2026-12-06

After the first PDFs were read, the owner found the layout poor and asked for a new one before any more code (User Story 3 and the Layout section):

- Q: What does the header show? → A: The date in full, large; "Dia N de M"; the trip's name and destination; the time zone in small print.
- Q: Where does the lodging go? → A: In a band at the top, "Hoje dormimos em", with its address and booking code, outside the list. Its check-in and check-out enter the list at their times.
- Q: What do the check-in and check-out items show? → A: The check-in shows every detail of the lodging. The check-out shows only its name: the family is already there.
- Q: How is each appointment drawn? → A: As a block: a time column on the left (start and end, large and bold), the title prominent, the details below, a bar colored by type, and a line between blocks.
- Q: Does a block still name its type, next to the colored bar? → A: Yes, above the title, in the bar's color, so a black-and-white print keeps it.
- Q: How small may the text be? → A: The body is at least 12 points.
- Q: What happens to emoji and other characters the font cannot draw? → A: They are left out, and leave no "□".
- Q: What if the band is too long for the first page, with many lodgings in one night? → A: It goes on at the top of the next page, with its background and bar, and never splits a lodging (T041).

## User Scenarios & Testing _(mandatory)_

The three stories are required for the 2026-12-15 delivery, and reach production by 2026-12-12 (Principle III). Their order is the order of implementation: User Story 3 redraws the PDF of the first two.

The examples below use the trip "Férias de dezembro" to "Salvador", from 2026-12-17 (a Thursday) to 2027-01-03, 18 days, in `America/Bahia`, with these appointments, unless a scenario says otherwise:

- flight or transport "Voo GRU → SSA", from 2026-12-17T08:10 to 2026-12-17T10:35, booking code "ABC123", place "Aeroporto de Guarulhos, Terminal 2";
- lodging "Pousada do Farol", from 2026-12-17T14:00 to 2027-01-03T12:00, address "Rua da Paciência, 100, Rio Vermelho", booking code "RES-7781", link "https://example.com/reserva/7781";
- meal or tour "Passeio no Pelourinho", from 2026-12-20T10:00 to 2026-12-20T12:00, place "Largo do Pelourinho", notes "Levar protetor solar." and, on a second line, "Encontro na frente da igreja.";
- meal or tour "Almoço no Mercado Modelo", from 2026-12-20T12:30 to 2026-12-20T14:00;
- meal or tour "Jantar na Barra", from 2026-12-20T20:00 to 2026-12-20T22:00;
- meal or tour "Praia do Forte", a day trip from 2026-12-21T08:00 to 2026-12-21T17:00.

"Now" in a scenario is the clock at the destination at the moment of the request.

### User Story 1 - Get one day of the trip as a PDF (Priority: P1)

A logged-in family member picks a day of a trip and gets that day's itinerary as a PDF, to keep on the phone, share from it, or print. The PDF is in Portuguese and shows every appointment of the day with its times as the clock at the destination reads them, and with the details the family needs on the spot: where, the address, the booking code, notes and the link.

**Why this priority**: it is the third must-have of the delivery (Principle III). At an airport counter, a hotel desk or in a place with a weak signal, one page with the day's plan and its booking codes is faster to show than the app, and can be printed for the family members who prefer paper.

**Independent Test**: with the example trip, ask for the PDF of 2026-12-20 and check its header, the lodging band, the appointments in the order of the trip view, their times and details, the generation moment and the page numbers.

**Acceptance Scenarios**:

1. **Given** the example trip, **When** a family member asks for the PDF of 2026-12-20, **Then** they get a PDF document named `roteiro-salvador-2026-12-20.pdf` whose header shows "Domingo, 20 de dezembro de 2026", "Dia 4 de 18", "Férias de dezembro" and "Salvador", and says that the times are those of the destination, in `America/Bahia`.
2. **Given** the same request, **Then** the PDF shows "Pousada do Farol" in the band "Hoje dormimos em", and lists, in this order, "Passeio no Pelourinho", "Almoço no Mercado Modelo" and "Jantar na Barra": the appointments the trip view gives for that day, in its order, with the lodging in the band instead of the list. "Praia do Forte", on the 21st, is not in it.
3. **Given** the same request, **Then** each appointment shows its type in Portuguese ("Refeição ou passeio"), its title, and its start and end: "10:00" and "12:00" for the tour.
4. **Given** the same request, **Then** "Passeio no Pelourinho" shows "Local: Largo do Pelourinho" and its notes on two lines, as typed, and the band shows the address of "Pousada do Farol" and its booking code "RES-7781". "Almoço no Mercado Modelo", with no optional detail, shows no empty label.
5. **Given** the request is made on 2026-12-15T10:00, **Then** the first page says it was generated on "15/12/2026 às 10:00", the clock at the destination, and every page shows "Página N de M". A day long enough for a second page shows on it only the appointments that continue and its page number.
6. **Given** the example trip, **When** they ask for the PDF of 2026-12-18, a day with only the lodging, **Then** the band shows "Pousada do Farol", and the list is the line "Nenhum compromisso neste dia.".
7. **Given** a trip with a day that has no appointment at all, **When** they ask for that day's PDF, **Then** they get a PDF with the header and the line "Nenhum compromisso neste dia.", not a refusal.
8. **Given** the example trip, **When** they ask for the PDF of 2026-12-17, the first day, or of 2027-01-03, the last, **Then** they get it: "Dia 1 de 18", with the flight and the check-in at the "Pousada do Farol", and "Dia 18 de 18", with its check-out and no band.
9. **Given** the example trip, **When** they ask for the PDF of 2026-12-16 or of 2027-01-04, **Then** no PDF comes back, and they get the "day not in the trip" refusal (`PDF-001`).
10. **Given** a trip identifier that does not exist, or a malformed one, **When** they ask for a day's PDF, **Then** they get `TRIP-001`.
11. **Given** any trip, **When** the day is missing, sent empty, made only of spaces, sent as `20/12/2026`, `2026-12-20T10:00`, `2027-02-30` or with a year before 2000 or after 2099, or the request carries any other detail, **Then** they get the invalid-details refusal (`VAL-001`), which names every problem at once.
12. **Given** someone who is not logged in, or whose session is invalid or expired, **When** they ask for a day's PDF, **Then** they get the session refusal (`AUTH-003`).
13. **Given** the same request made with the phone and the server on different time zones and clocks, **When** the PDF comes back, **Then** its day, its appointments and their times are the same as in scenarios 1 to 4. Only the generation moment follows the moment of the request.

---

### User Story 2 - Always the itinerary as it is now, never a kept copy (Priority: P1)

Every time a family member asks for a day's PDF, it is made at that moment from the itinerary as saved. The API keeps no copy: there is no list of PDFs, nothing to clean up, and no old version to be found later.

**Why this priority**: the constitution says exported PDFs are generated on request and never stored (Principle II), and the free database tier has no room for files. It also means a PDF never shows a booking code or a time that was already corrected.

**Independent Test**: ask for a day's PDF, change an appointment of that day, ask again, and check that the second PDF shows the change and that nothing about either PDF was saved.

**Acceptance Scenarios**:

1. **Given** the PDF of 2026-12-20 was generated, **When** a family member changes "Jantar na Barra" to start at 20:30 and asks for the PDF again, **Then** the new PDF shows "20:30 – 22:00".
2. **Given** a family member adds an appointment to 2026-12-20, **When** another family member asks for that day's PDF right after, **Then** it is in it.
3. **Given** any number of PDFs generated, **When** the saved data is inspected, **Then** no PDF, no part of one and no record that one was generated is found, and no request lists or opens a PDF generated before.
4. **Given** a PDF is generated, **Then** no trip, appointment or other data has been created, changed or deleted.
5. **Given** the trip was deleted after a PDF of one of its days was generated, **When** the PDF of that day is asked for again, **Then** they get `TRIP-001`.

---

### User Story 3 - A day that reads at a glance (Priority: P1)

A family member opens the day's PDF on the phone, or prints it, and sees at once which day it is, where the family sleeps that night, and each appointment with its times in a column on the left, so the next thing to do is found without reading the whole page.

**Why this priority**: the owner read the first PDFs and found them hard to scan: every line looked alike, the lodging repeated itself on every day of the stay, and an emoji left a "□". The PDF is meant to be glanced at, at a counter or on paper, so its layout is part of the must-have.

**Independent Test**: generate the PDFs of 2026-12-17, 2026-12-18, 2026-12-20 and 2027-01-03 of the example trip and of a long day, and check each part against the Layout section: the header, the band, the blocks, the sizes, the page breaks and what is left out.

**Acceptance Scenarios**:

1. **Given** the example trip, **When** a family member asks for the PDF of 2026-12-20, **Then** the first page starts with "Domingo, 20 de dezembro de 2026", the largest text of the page, then "Dia 4 de 18", then "Férias de dezembro · Salvador", then, in small print, "Horários no fuso do destino: America/Bahia" and the generation moment.
2. **Given** the same request, **Then** below the header a band reads "Hoje dormimos em", "Pousada do Farol", "Endereço: Rua da Paciência, 100, Rio Vermelho" and "Código de reserva: RES-7781". Its link is not in the band, and "Pousada do Farol" is not one of the list's blocks.
3. **Given** the same request, **Then** each appointment is a block: "10:00" over "12:00" in a column on the left, large and bold; on the right, "Refeição ou passeio" in the color of its type, "Passeio no Pelourinho" in bold, then its details; a bar in the color of its type along the block; and a thin line between one block and the next.
4. **Given** the example trip, **When** they ask for the PDF of 2026-12-17, **Then** the band shows "Pousada do Farol", and the list has, in this order, "Voo GRU → SSA" ("08:10" over "10:35") and the check-in: "14:00" alone, "Check-in", "Pousada do Farol", and every detail of the lodging: its address, its booking code and its link.
5. **Given** the example trip, **When** they ask for the PDF of 2027-01-03, **Then** there is no band, and the list has the check-out: "12:00" alone, "Check-out", "Pousada do Farol", and no detail.
6. **Given** a second lodging from 2026-12-22T14:00 to 2026-12-24T11:00 added to the example trip, **When** they ask for the PDF of 2026-12-23, **Then** the band lists "Pousada do Farol" and the second lodging, in the trip view's order.
7. **Given** a dinner from 2026-12-20T20:00 to 2026-12-21T00:30, **When** they ask for the PDF of 2026-12-20, **Then** its time column shows "20:00", then "21/12" above "00:30".
8. **Given** a lodging that starts and ends on the same day, such as a day use from 10:00 to 18:00, **Then** it is a block like any other: "10:00" over "18:00", "Hospedagem" and its title, with no band, check-in or check-out of its own.
9. **Given** a title "Passeio de barco 🚤 na Baía", **Then** the PDF shows "Passeio de barco na Baía": no emoji, no "□" and no doubled space. A title with nothing left, such as "🎉🎉", shows the name of its type instead.
10. **Given** any PDF, **Then** no text of the band, the blocks or the empty line is under 12 points, and only the time zone line, the generation moment and the page numbers are smaller, at 10 points.
11. **Given** a day long enough for several pages, **Then** a block starts on a new page unless its times, type, title and first detail fit; a block longer than what is left continues on the next page, with its bar and in its column; and the header and the band are on the first page only, but for a band too long for it, which goes on at the top of the next page (FR-022).

---

### Edge Cases

- **Which day**:
  - A day is a calendar date of the trip, from its start date to its end date, both included, as in the trip view (feature #4).
  - It is sent as the `date` query detail, `YYYY-MM-DD`, with a year from 2000 to 2099, as trip dates. A date that does not exist, any other format, or a date with a time is an invalid detail.
  - A date that is valid but outside the trip's dates is refused with `PDF-001`. Days of a trip that has ended, or not started yet, are accepted.
  - The API never picks the day: there is no "today" by default. The app knows the date it wants, from the trip view or from Today (feature #5).
- **Which appointments**: exactly those the trip view lists for that day (feature #4, FR-011 to FR-013), except a lodging that covers a night, which is in the band and enters the list only as its check-in and check-out (FR-022, FR-023).
  - One that spans several days appears on each of them, with its own start and end.
  - One that ends exactly at 00:00 of the day belongs to the day before only.
  - The order is the trip view's: by start, then end, then title in Portuguese alphabetical order, then registration.
  - Appointments that overlap in the same trip are all listed, in that order.
  - On a day of change, the PDF of a trip shows only that trip's appointments, never those of the other trip (feature #5).
- **Times**:
  - Times are shown as the clock at the destination, exactly as the family typed them, to the minute, in 24-hour `HH:MM`.
  - A start or an end that falls on another date than the PDF's day shows that date, `DD/MM`, above its time in the time column. An end at 00:00 of the next day shows that date: "20:00", then "21/12" above "00:00".
  - The phone's and the server's time zones and clocks never change what the PDF shows, except the generation moment, which is the moment of the request.
  - No Brazilian zone has daylight saving time since 2019. Should a trip fall on a change of the clock, its times are still shown as typed.
- **Details**:
  - Only the details an appointment has are shown. An absent one leaves no label and no blank line.
  - Notes keep their line breaks. Every text is shown in full, never cut, whatever its length within the limits of feature #4.
  - Each detail is one paragraph, "Label: value", that starts on its own line and wraps onto as many lines as it needs. A long address or link is never shrunk or cut.
  - The link is shown in full, so it can be read on paper. With no spaces to break at, it may break at any character, and it still opens whole when tapped in a PDF reader that allows it.
  - Characters the PDF cannot draw, such as emoji or flags, are left out, each whole, however many code points make it up, and leave no mark: no "□". A space left doubled, or at the start or end of a line, by one of them goes with it: "Praia 🏖️ do Forte" becomes "Praia do Forte". A no-break space, or a space the font lacks, counts as a space there. A line left with nothing but spaces goes with its line break, so it leaves no blank line, and a detail left with nothing, such as notes of emoji only on two lines, is not shown, like an absent one. The rest of the text is kept and the PDF is still produced.
  - A title with nothing left shows the name of its type. A detail with nothing left is not shown, like an absent one. A trip name or destination with nothing left leaves only the other in the header's trip line.
  - A tab is shown as a space, and a line or paragraph separator (U+2028, U+2029) as a line break. Characters that draw nothing, such as zero-width characters, variation selectors and bidirectional marks, are left out too.
- **Long days**: when the appointments do not fit on one page, they continue on the next pages. Nothing is lost between pages. The header and the generation moment are on the first page only, and so is the band unless it is too long for it (FR-022). Every page, the first included, shows its number and the total. A block that does not fit continues on the next page as FR-026 says.
- **What the PDF never shows**: identifiers, email addresses, who registered or changed anything, and when appointments were registered or last changed.
- **The generation moment**: read once from the API's clock at the request, cut to the minute, and shown as the date and time at the destination, in the trip's time zone, as Today reads it (feature #5).
- **Two family members at the same time**: each gets a PDF of the data as saved at the moment of their request. The trip and its appointments are read together, as of one moment: a change saved during the request either shows completely or not at all, never half of it, and a trip deleted during the request gives `TRIP-001`, never a PDF of an empty day.
- **Repeated requests**: two requests for the same day with the same data give the same content, except the generation moment.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Only logged-in family members can get a day's PDF. A request without a valid session is refused with `AUTH-003` before any data is read.
- **FR-002**: Every logged-in family member can get the PDF of any day of any trip, whoever registered it. There are no owners, roles or per-trip participants.
- **FR-003**: The request is made on a trip, `GET /trips/{id}/pdf`, and carries one detail, the day, as the `date` query detail, and nothing else. The day is a date in the `YYYY-MM-DD` format, with a year from 2000 to 2099. A missing, empty or whitespace-only day, any other format, a date that does not exist, or any other detail is refused with `VAL-001`, every problem named in one refusal.
- **FR-004**: The day must be one of the trip's days, from its start date to its end date, both included. Any other date is refused with `PDF-001`. A trip identifier that does not refer to an existing trip, malformed identifiers included, is refused with `TRIP-001`.
- **FR-005**: A successful answer is a PDF document of that day, and nothing else, named `roteiro-<destination>-YYYY-MM-DD.pdf`. The destination is written in lowercase, without accents, with each run of characters other than the letters `a` to `z` and the digits `0` to `9` turned into one hyphen, and no hyphen at either end, so the name is plain ASCII. Letters that keep no ASCII form once the accents are removed, such as "ß" or "ø", become hyphens too: "São Miguel dos Milagres" becomes `sao-miguel-dos-milagres`. A destination with no letter or digit left gives `roteiro-YYYY-MM-DD.pdf`.
- **FR-006**: The PDF's header, on the first page only and laid out as FR-021 says, shows:
  - the trip's name and destination;
  - the day as a weekday and a date in Portuguese, its first letter a capital, such as "Domingo, 20 de dezembro de 2026";
  - its position in the trip, as "Dia N de M", counting calendar days from the start date;
  - that every time is the clock at the destination, naming the trip's time zone as saved.
- **FR-007**: The PDF lists exactly the appointments the trip view lists for that day (feature #4, FR-011 to FR-013), in the same order, except a lodging that covers a night: it is in the band, and enters the list only as its check-in and check-out (FR-022, FR-023). For each one it shows:
  - its type in Portuguese: "Voo ou transporte", "Hospedagem", "Refeição ou passeio" or "Horário livre";
  - its title;
  - its start and end as the clock at the destination, in 24-hour `HH:MM`, each preceded by its date as `DD/MM` when it falls on another day than the PDF's.
- **FR-008**: For each appointment, the PDF shows every optional detail it has, labeled in Portuguese, and nothing for those it lacks:
  - "Local", "Endereço", "Código de reserva", "Link" and "Observações", each as "Label: value" starting on its own line, in full, wrapping onto as many lines as it needs, never shrunk or cut;
  - the notes keep their line breaks;
  - a link with no spaces may break at any character, and still opens whole from the PDF where the reader allows it.
- **FR-009**: A day with no appointments gives a PDF with the header and the line "Nenhum compromisso neste dia.".
- **FR-010**: Every text the PDF adds is in Brazilian Portuguese: labels, type names, weekdays, months, "Hoje dormimos em", the empty-day line, the generation line and the page numbers. "Check-in" and "Check-out" are the words Brazilians use for them, and count as Portuguese.
- **FR-011**: Times are shown exactly as saved, the clock at the destination in the trip's time zone. Neither the phone's nor the server's time zone or clock changes the day, the appointments or their times.
- **FR-012**: Every page shows "Página N de M", and the later pages show nothing else besides the appointments that continue on them. The first page shows when the PDF was generated, as "Gerado em DD/MM/AAAA às HH:MM": the moment of the request, read once from the API's clock, cut to the minute, at the destination in the trip's time zone.
- **FR-013**: The PDF is generated at each request from the data as saved at that moment. The trip and its appointments are read together, as of one moment, so a change made during the request shows completely or not at all, and a trip deleted during it is refused with `TRIP-001`. The PDF is never stored, in the database, in files or in any cache, and no request lists, opens or deletes a PDF generated before.
- **FR-014**: Getting a PDF never creates, changes or deletes any data.
- **FR-015**: No third party receives the trip's data to produce the PDF: it is made within the API's own request, as required by Principles II and VII.
- **FR-016**: Any text saved under the rules of feature #4 produces a PDF. Every letter and symbol of the Latin alphabets of Western Europe, typographic punctuation (dashes, curly quotation marks, ellipsis), arrows, and the currency signs the PDF's font covers, at least "R$", "$", "€", "£" and "¥", is shown as typed, such as "ç", "ã", "º", "ª", "–", "“", "…" and "→". A currency sign the font lacks is left out like any other character it cannot draw. Any other character the PDF cannot draw, emoji and flags included, is left out as in the edge cases, with no "□" and no doubled space; tabs become spaces, line and paragraph separators line breaks, and characters that draw nothing are left out. The rest of the text is kept.
- **FR-017**: Content longer than a page continues on the next pages. Nothing is cut or left out.
- **FR-018**: The PDF shows no identifiers, email addresses, authors, or registration and last-change moments.
- **FR-019**: The PDF is laid out for A4 paper, portrait, and stays readable on a phone screen at the page's width, with the sizes of FR-025. There is one layout, with no options.
- **FR-020**: Every refusal comes from the error catalog, with a stable identifier and a message in Brazilian Portuguese (see Refusals below), as the usual error answer, never as a PDF. They come in this order: `AUTH-003`, `VAL-001`, `TRIP-001`, `PDF-001`.

### Layout

How the page looks (User Story 3). FR-006 to FR-008 say what the PDF shows; these say where and how.

- **FR-021**: The header, on the first page only, from top to bottom:
  - the day in full, the largest text of the page, bold: "Domingo, 20 de dezembro de 2026";
  - "Dia N de M";
  - the trip's name and destination on one line, joined by " · ": "Férias de dezembro · Salvador";
  - in small print: "Horários no fuso do destino: America/Bahia", then "Gerado em DD/MM/AAAA às HH:MM" (FR-012).
- **FR-022**: The lodging band, on the first page only, below the header and above the list, when the family sleeps in a lodging that night:
  - it reads "Hoje dormimos em", then, for each such lodging, its title in bold and, as "Label: value", only its address and booking code, those it has;
  - a lodging covers the night of the day when the trip view lists it both on that day and on the next one;
  - several lodgings that cover the night are listed in the trip view's order. With none, on the trip's last day or with no lodging registered, there is no band;
  - the band has a light background in the lodging color, and the bar of FR-024 along its side;
  - a band too long for the first page goes on at the top of the next one, with its background and bar there too. A lodging is never split between two pages, and the list starts right after the band.
- **FR-023**: Check-in and check-out. A lodging that covers at least one night is never a block of the list. Instead:
  - its check-in is in the list on the first day the trip view lists it, at its start: "Check-in" as the type, its one time, its title and every detail it has (FR-008);
  - its check-out is in the list on the last day the trip view lists it, at its end: "Check-out" as the type, its one time and its title only;
  - in the list's order, each one counts as starting and ending at its time: by start, then end, then title in Portuguese alphabetical order, then registration.

  A lodging that covers no night, one that starts and ends on the same day, is a block like any other.

- **FR-024**: Each item of the list is a block, the width of the page:
  - **the time column**, on the left: the start over the end, each "HH:MM", large and bold. A time on another date than the PDF's has its "DD/MM" above it, at body size. A check-in or check-out has only its one time;
  - **the content**, on the right: the type in Portuguese, at body size, in the type's color; the title, bold and larger than the body; then the details of FR-008, at body size, with their labels in bold;
  - **a bar** in the type's color, along the whole block, between the two columns;
  - **a thin gray line** between one block and the next.

  There is one color per type, the same in every PDF: transport, lodging (also its check-in, its check-out and the band), meal or tour, and free time. Each is dark enough to read as text on white, and the type is always written too, so a print in black and white loses nothing.

- **FR-025**: Sizes. The body, the band, the type, the details of each block and the empty-day line, is at least 12 points, and the titles and times are larger. Only the time zone line, the generation moment and the page numbers are smaller, at 10 points, never less.
- **FR-026**: Page breaks. A block starts on a new page unless its times, type, title and first detail fit on the current one. A block longer than the space left continues on the next page, with its bar on each page it spans and its text in its column. Later pages show only blocks, the rest of a band too long for the first page (FR-022), and the page number (FR-012).

### Refusals

| Refusal                                                     | Identifier | Message (pt-BR)                                                                                                                                                                           |
| ----------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No session, or an invalid or expired one                    | `AUTH-003` | "Sessão inválida. Entre de novo."                                                                                                                                                         |
| The day is missing or invalid, or an unknown detail is sent | `VAL-001`  | One message per problem, all listed together. For example: "Informe o dia.", "Data inválida. Use AAAA-MM-DD.", "A data deve estar entre 2000 e 2099.", "O campo formato não é permitido." |
| The trip does not exist                                     | `TRIP-001` | "Viagem não encontrada."                                                                                                                                                                  |
| The day is not one of the trip's days                       | `PDF-001`  | "Esse dia não faz parte da viagem. Escolha um dia entre o início e o fim dela."                                                                                                           |

`AUTH-003`, `VAL-001` and `TRIP-001` already exist and keep their messages. `PDF-001` is new.

### Key Entities

- **Day PDF** (not stored): one day of one trip, as a document generated at each request from the saved data. It holds a header (day, position in the trip, trip, destination, time zone), the lodging band, the day's blocks (appointments, check-ins and check-outs) with their details, the generation moment and page numbers.
- **Trip** (from feature #3): its name, destination, dates and time zone fill the header and decide which days can be exported.
- **Appointment** (from feature #4): appears in the PDF of every day it covers, with its type, title, times and the optional details it has.
- **Day** (from feature #4): a calendar date of the trip, in its time zone, from its start date to its end date.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A family member gets a day's PDF in a single request. Measured locally, a day with 10 appointments, every detail filled, comes back in under 2 seconds, in a file under 1 MB.
- **SC-002**: For every day of a trip, the PDF lists the same appointments as the trip view, in the same order, with the same start and end: 100% of them, and no other. The one exception is a lodging that covers a night, shown in the band and as its check-in and check-out (FR-022, FR-023).
- **SC-003**: The same day with the same data gives the same PDF content for every family member, whatever the time zone or the clock of their phone and of the server, except the generation moment.
- **SC-004**: After any change to a trip or its appointments, the next PDF of an affected day shows it, every time.
- **SC-005**: After any number of PDFs generated, none of them, nor any record of them, can be found in the API's data or storage.
- **SC-006**: A day with 50 appointments, every text at its maximum length and with emoji in them, still gives a complete PDF, with every appointment and every detail, measured locally in under 10 seconds.
- **SC-007**: No PDF carries text in English, and no refusal carries an identifier outside the catalog or a message in English.

## Assumptions

- **Audience**: the family members on the allow list, already able to log in. No new access rules are needed.
- **The day is required**: the app always knows which day it wants, from the trip view or from Today. A default of "today" would add a rule without saving the app any work.
- **Delivery is a download**: the API answers with the file, and the app opens, saves or shares it with the phone's own options. Sending it by email or WhatsApp from the API is out of scope.
- **The time zone is shown as saved**: the PDF names the trip's IANA zone (such as `America/Bahia`). A friendlier name for each zone is not needed for the December trip, whose zone is the same as São Paulo's.
- **The generation moment helps with paper**: a printed day may be outdated by a later edit, so the PDF says when it was made.
- **The booking codes are on purpose**: the PDF exists to be shown at counters, so it carries every optional detail the family typed. It carries no data the API does not already store (Principle II).
- **No schema change expected**: the PDF only reads trips and appointments. No migration is needed.
- **In production by 2026-12-12**: from 2026-12-13 only fixes ship (Principle III), so the PDF, a new feature, reaches production before that date, as Today did. After it, only fixes follow.
- **A new dependency**: making a PDF inside the API likely needs a library. The plan justifies it, and it must be free, run within the request on the serverless runtime, and send no data to any third party (Principle VII).
- **Contract**: the PDF is a new endpoint. Nothing is renamed or removed, so the app already installed keeps working (Principle V).
- **Colors help, never carry meaning alone**: the type is written in every block, so a black-and-white print or a reader who does not tell the colors apart loses nothing.
- **The band shows the essentials**: the address and the booking code are what the family needs to reach the lodging and be let in. The lodging's other details are on its check-in.
- **Out of scope**: a PDF of the whole trip or of several days, sending by email or WhatsApp, storing or listing generated PDFs, customizing the layout, and also images, logos, maps, QR codes, emoji, other languages and other paper sizes.
- **Dependencies**: the trips feature (#3), the appointments feature (#4) and Today (#5), whose clock the generation moment reads, all merged.
