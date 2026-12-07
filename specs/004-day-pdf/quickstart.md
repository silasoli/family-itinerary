# Quickstart: validating the day's PDF locally

How to check that the feature works, end to end, on your machine. Everything here is local: the Docker Postgres and the API running with `npm run start:dev`, with no production check before the MVP is ready. The endpoint is in [contracts/day-pdf-api.md](./contracts/day-pdf-api.md), the refusals in [contracts/errors.md](./contracts/errors.md), and the content of the PDF in [data-model.md](./data-model.md).

## 1. Prerequisites

```bash
npm install              # brings pdfkit
docker compose up -d     # local Postgres
npm run migration:run    # nothing new: InitSchema, CreateTrips, CreateAppointments
npm run start:dev        # API on PORT (3000 below)
```

This feature has no migration. Check that the schema still matches the entities:

```bash
npm run migration generate Nothing   # expected: "No changes in database schema were found"
```

## 2. Automated checks

```bash
npm run test:unit
npm run lint:check
npm run format:check
npm run build
```

All must pass. The unit tests cover the spec's acceptance scenarios without a database, with a fixed `Clock` and the process's zone set far from UTC.

After the build, check that the fonts shipped:

```bash
ls dist/pdf/fonts   # DejaVuSans.ttf, DejaVuSans-Bold.ttf and the license file
```

## 3. A session token and the example trip

Get a token as in the trips feature's [quickstart](../001-trips/quickstart.md), section 3, then:

```bash
API=http://localhost:3000
AUTH="Authorization: Bearer $TOKEN"
```

On Windows, Git Bash passes arguments to `curl` in the system code page, which mangles accents. Send every body with accents from a UTF-8 file, with `--data-binary @file.json`.

Register the example trip of the spec ("Férias de dezembro", Salvador, 2026-12-17 to 2027-01-03, `America/Bahia`) and its six appointments, with the booking codes, address, link and two-line notes the spec lists, as in the appointments feature's [quickstart](../002-appointments/quickstart.md). Keep the trip's `id` as `TRIP`.

## 4. The PDF of a day (User Stories 1 and 3)

```bash
curl -s -D - -o dia.pdf "$API/trips/$TRIP/pdf?date=2026-12-20" -H "$AUTH"
```

- **Headers**: `200`, `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="roteiro-salvador-2026-12-20.pdf"`, `Cache-Control: no-store`.
- **Open `dia.pdf`** in a PDF reader and on a phone, and check the layout of User Story 3:
  - the header, from top to bottom: "Domingo, 20 de dezembro de 2026", the largest text of the page, then "Dia 4 de 18", "Férias de dezembro · Salvador", and in small print "Horários no fuso do destino: America/Bahia" and "Gerado em" with today's date and time in Salvador;
  - the band, on a light purple background with a purple bar on its side: "Hoje dormimos em", "Pousada do Farol", "Endereço: Rua da Paciência, 100, Rio Vermelho" and "Código de reserva: RES-7781", with no link;
  - the blocks in this order, with a thin gray line between them: "Passeio no Pelourinho" ("10:00" over "12:00" on the left, "Refeição ou passeio" in orange above the title, "Local: Largo do Pelourinho", notes on two lines), "Almoço no Mercado Modelo" (no detail and no empty label), "Jantar na Barra". Each has an orange bar along its whole height, and the lodging is not a block;
  - "Página 1 de 1" at the bottom; the text can be selected and searched, and nothing is smaller than the page numbers.
- **The first day**: `date=2026-12-17` gives "Dia 1 de 18", the band with "Pousada do Farol", then "Voo GRU → SSA" ("08:10" over "10:35", "Voo ou transporte" and a bar in blue, the "→" drawn), then the check-in: "14:00" alone, "Check-in" in purple, "Pousada do Farol", its address, its booking code and its link, which opens when tapped.
- **A day with only the lodging**: `date=2026-12-18` gives the band with "Pousada do Farol", then the line "Nenhum compromisso neste dia.".
- **The last day**: `date=2027-01-03` gives "Dia 18 de 18", no band, and the check-out: "12:00" alone, "Check-out" in purple, "Pousada do Farol", and no detail.
- **An empty day**: on a trip with a day with no appointment and no lodging, the PDF has the header, no band, and the line "Nenhum compromisso neste dia.".

## 5. A long day and odd characters (FR-016, FR-017)

Add to 2026-12-22 about 20 appointments, some with notes of 2000 characters, a link of 2000 characters with no spaces, titles with "🏖️", "👨‍👩‍👧", "🇧🇷", a tab and a combining accent, and one titled "🎉🎉" only. Then:

```bash
curl -s -o longo.pdf "$API/trips/$TRIP/pdf?date=2026-12-22" -H "$AUTH"
```

- several pages, the header, "Gerado em" and the band only on page 1, "Página N de M" on every page;
- every emoji left out with no "□" and no doubled space ("Praia 🏖️ 1" gives "Praia 1"), the title "🎉🎉" shown as "Horário livre", the tab as a space, the accent joined to its letter;
- a block starts on a new page unless its times, type, title and first detail fit; one that goes on to the next page keeps its bar there, in its column;
- the long link wrapped over several lines, never cut, and still opening whole;
- every appointment and every detail present.

## 6. Always current, never kept (User Story 2)

- Change "Jantar na Barra" to start at 20:30 and download 2026-12-20 again: its time column shows "20:30" over "22:00".
- After a few downloads, nothing about them is in the database:

```bash
docker compose exec -T postgres psql -U itinerary -d itinerary -c '\dt'   # still trips, appointments, users, otp_codes, migrations
```

- Delete the trip and download again: `404 TRIP-001`.

## 7. Refusals

```bash
curl -s "$API/trips/$TRIP/pdf?date=2026-12-16" -H "$AUTH"           # 400 PDF-001
curl -s "$API/trips/$TRIP/pdf" -H "$AUTH"                           # 400 VAL-001 "Informe o dia."
curl -s "$API/trips/$TRIP/pdf?date=20/12/2026" -H "$AUTH"           # 400 VAL-001 "Data inválida. Use AAAA-MM-DD."
curl -s "$API/trips/$TRIP/pdf?date=2100-01-01" -H "$AUTH"           # 400 VAL-001 "A data deve estar entre 2000 e 2099."
curl -s "$API/trips/$TRIP/pdf?date=2026-12-20&formato=a4" -H "$AUTH" # 400 VAL-001 "O campo formato não é permitido."
curl -s "$API/trips/nao-existe/pdf?date=2026-12-20" -H "$AUTH"      # 404 TRIP-001
curl -s "$API/trips/$TRIP/pdf?date=2026-12-20"                      # 401 AUTH-003
```

Every refusal is JSON with its `id` and a Portuguese `message`, never a PDF.

## 8. The trip view still works

```bash
curl -s "$API/trips/$TRIP" -H "$AUTH"
```

The same answer as before this feature: the trip and its days. It now reads both in one snapshot (research R6), which changes no field.
