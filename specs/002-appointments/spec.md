# Feature Specification: Appointments by Day

**Feature Branch**: `feat/4-appointments`

**Issue**: #4 (Compromissos por dia)

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "Feature "Compromissos por dia" (issue do board "Compromissos por dia"). Cada viagem tem compromissos. Um compromisso tem tipo (voo/transporte, hospedagem, refeição/passeio, horário livre), título, início e fim, local, endereço, código de reserva, observações e link (estes quatro opcionais). Qualquer pessoa da família logada cria, edita e apaga compromissos. A viagem é retornada com os compromissos agrupados por dia, no fuso da viagem. Regras: o fim é depois do início; o compromisso fica dentro das datas da viagem (hospedagem pode começar no primeiro dia e terminar no último). Fora: tela Hoje, PDF e IA. Siga o fluxo de issue e board do CLAUDE.md."

## Clarifications

### Session 2026-12-05

- Q: Is the place required? The description lists five details after the times and calls "these four" optional. → A: No. Only the type, the title, the start and the end are required. The place is optional like the address, the booking code, the notes and the link.
- Q: What happens when a family member corrects the time zone of a trip that already has appointments? → A: The change is accepted, and every appointment keeps the date and clock time it was given, now read in the new zone. This replaces the rule the trips feature (#3) left for this one, which refused the change.
- Q: Is a return flight that leaves on the trip's last day and lands after midnight accepted? → A: No. The whole appointment must fit inside the trip's dates. The family sets the trip's end date to the landing day.
- Q: On which days does an appointment that spans several days appear? → A: On every day it covers, from the day it starts to the day it ends.

## User Scenarios & Testing _(mandatory)_

All five stories are required for the 2026-12-15 delivery (Principle III). Their order is the order of implementation.

The examples below use the trip "Férias de dezembro" to "Salvador", from 2026-12-17 to 2027-01-03, in `America/Bahia`, unless a scenario says otherwise.

### User Story 1 - Add an appointment to a trip (Priority: P1)

A logged-in family member adds an appointment to a trip: a flight, the place where the family sleeps, a dinner or a tour, or some free time. It has a title and the moments it starts and ends, and, when they have them, the place, the address, the booking code, notes and a link.

**Why this priority**: the itinerary is made of appointments. The "Today" screen (#5) and the day's PDF (#6) read them. Without appointments, a trip is only a name and two dates.

**Independent Test**: register a trip, add an appointment with valid details, and get it back with the same details, its times as the clock at the destination reads them, the trip's time zone, and an identifier that refers to it from then on.

**Acceptance Scenarios**:

1. **Given** the example trip, **When** a family member adds a flight or transport titled "Voo GRU → SSA" from 2026-12-17T08:10 to 2026-12-17T10:35, with the booking code "ABC123", **Then** the appointment is saved and returned with exactly those details and the trip's time zone, `America/Bahia`.
2. **Given** the example trip, **When** they add a lodging titled "Pousada do Farol" from 2026-12-17T14:00 to 2027-01-03T12:00, **Then** it is saved: an appointment may start on the trip's first day and end on its last day.
3. **Given** the example trip, **When** they add a meal or tour from 2027-01-03T20:00 to 2027-01-04T00:00, ending exactly when the trip's last day ends, **Then** it is saved.
4. **Given** the example trip, **When** they add an appointment that ends at the moment it starts, or before it, **Then** nothing is saved and they get the "end not after start" refusal (`APPT-002`).
5. **Given** the example trip, **When** they add an appointment that starts on 2026-12-16 at 23:00, or ends on 2027-01-04 at 00:30, **Then** nothing is saved and they get the "outside the trip" refusal (`APPT-003`).
6. **Given** the example trip, **When** they leave out the type, the title, the start or the end, or send one of them empty, made only of spaces or null, **Then** nothing is saved and the refusal says which detail is missing.
7. **Given** the example trip, **When** they send a type that is not one of the four, **Then** nothing is saved and the refusal says the type is invalid and lists the accepted ones.
8. **Given** the example trip, **When** they send a time in another format, such as `2026-12-17T08:10:00-03:00`, `2026-12-17 08:10` or `17/12/2026 08:10`, or a time that does not exist, such as `2026-12-17T24:00`, **Then** nothing is saved and the refusal says which time is invalid and the format to use.
9. **Given** the example trip, **When** they add an appointment with only the type, the title, the start and the end, **Then** it is saved, and the place, address, booking code, notes and link come back absent.
10. **Given** the example trip, **When** they send the address, the notes or another optional detail empty, made only of spaces or null, **Then** the appointment is saved with that detail absent.
11. **Given** the example trip, **When** they send a link that is not a web address starting with `http://` or `https://`, such as `www.pousada.com.br` or `javascript:alert(1)`, **Then** nothing is saved and the refusal says the link is invalid.
12. **Given** a trip identifier that does not refer to any trip, including one already deleted or one that is malformed, **When** a family member adds an appointment to it, **Then** nothing is saved and they get the "trip not found" refusal (`TRIP-001`).
13. **Given** someone who is not logged in, or whose session is invalid or expired, **When** they try to add an appointment, **Then** they get the session refusal (`AUTH-003`) and nothing is saved.

---

### User Story 2 - See the trip day by day (Priority: P1)

A logged-in family member opens a trip and sees every day of it, from the first to the last, each with that day's appointments in the order they happen, as the clock at the destination reads them.

**Why this priority**: the family plans and follows the trip by day. This is the screen the app opens during the trip, and the grouping the day's PDF (#6) will print.

**Independent Test**: with a trip and appointments on different days, some registered by different family members, open the trip and check that each appointment is under the right day, in the right order.

**Acceptance Scenarios**:

1. **Given** a trip from 2026-12-17 to 2026-12-19 with appointments on the 17th and the 19th, **When** a family member opens it, **Then** they get the trip's details, its time zone, and three days in order: the 17th and the 19th with their appointments, and the 18th with none.
2. **Given** a trip in `America/Manaus` (UTC−4) and an appointment from 2026-12-17T22:30 to 2026-12-17T23:30, **When** a family member opens the trip, whatever the time zone of their phone or of the server, **Then** the appointment is on 2026-12-17, from 22:30 to 23:30. At that moment it is already 2026-12-18 in UTC.
3. **Given** appointments on the same day starting at 15:00, 09:00 and 12:30, **When** the trip is opened, **Then** that day lists them as 09:00, 12:30, 15:00.
4. **Given** two appointments on the same day that start at the same moment, **When** the trip is opened, **Then** the one that ends first comes first. If they also end at the same moment, they come in Portuguese alphabetical order of title, ignoring case and accents, and then in the order they were registered, every time.
5. **Given** a lodging from 2026-12-17T14:00 to 2026-12-19T12:00, **When** the trip is opened, **Then** it appears on the 17th, the 18th and the 19th, always with its own start and end. On the 18th and the 19th it comes first, because it started before the day did.
6. **Given** a dinner from 2026-12-17T20:00 to 2026-12-18T00:00, **When** the trip is opened, **Then** it appears only on the 17th: it ends exactly when the 18th begins.
7. **Given** an appointment registered by one family member, **When** another family member opens the trip, **Then** they see it too.
8. **Given** a trip with no appointments, **When** a family member opens it, **Then** they get all its days, each with no appointments, not an error.
9. **Given** an identifier that does not refer to any trip, **When** a family member opens it, **Then** they get the "trip not found" refusal (`TRIP-001`).
10. **Given** trips with appointments, **When** a family member lists the trips, **Then** the list is the same as before this feature: it does not carry appointments.

---

### User Story 3 - Correct an appointment (Priority: P1)

A logged-in family member changes any detail of an appointment: a delayed flight, a new booking code, a dinner moved to another day, a note added or removed.

**Why this priority**: required for delivery. Plans change during a trip, and deleting and adding the appointment again would lose its other details.

**Independent Test**: add an appointment, change one detail, and see it return with the change and everything else as before.

**Acceptance Scenarios**:

1. **Given** an appointment, **When** a family member changes only its title, **Then** the title changes and the other details stay as they were.
2. **Given** a meal or tour, **When** a family member changes its type to free time, **Then** the type changes.
3. **Given** an appointment from 2026-12-20T19:00 to 2026-12-20T21:00, **When** a family member changes only its end to 2026-12-20T18:00, **Then** nothing changes and they get the "end not after start" refusal (`APPT-002`).
4. **Given** an appointment, **When** a family member moves its start and end to 2027-01-05, after the trip, **Then** nothing changes and they get the "outside the trip" refusal (`APPT-003`).
5. **Given** an appointment with notes and a link, **When** a family member sends the notes empty and the link null, **Then** both are cleared and the other details stay as they were.
6. **Given** an appointment, **When** a family member sends its title empty, made only of spaces or null, **Then** nothing changes and the refusal says the title is missing.
7. **Given** an appointment, **When** a family member sends an edit with no details, or with the values it already has, **Then** it is returned unchanged and its "last changed" moment stays the same.
8. **Given** an appointment of another trip, or an identifier that does not refer to any appointment, **When** a family member edits it through this trip, **Then** they get the "appointment not found" refusal (`APPT-001`).
9. **Given** an identifier that does not refer to any trip, **When** a family member edits an appointment through it, **Then** they get the "trip not found" refusal (`TRIP-001`).

---

### User Story 4 - Delete an appointment (Priority: P1)

A logged-in family member deletes an appointment that was cancelled or registered by mistake.

**Why this priority**: required for delivery. A cancelled tour left on the itinerary would send the family to the wrong place.

**Independent Test**: add an appointment, delete it, and check that it no longer appears when the trip is opened.

**Acceptance Scenarios**:

1. **Given** an appointment, **When** a family member deletes it, **Then** it no longer appears on any day of the trip, for any family member.
2. **Given** an appointment already deleted, one of another trip, or an identifier that does not refer to any appointment, **When** a family member deletes it through this trip, **Then** they get the "appointment not found" refusal (`APPT-001`).
3. **Given** an identifier that does not refer to any trip, **When** a family member deletes an appointment through it, **Then** they get the "trip not found" refusal (`TRIP-001`).

---

### User Story 5 - Keep a trip and its appointments together (Priority: P1)

A logged-in family member edits or deletes a trip that already has appointments. No appointment ever ends up outside its trip, on another day, or at another hour because of it.

**Why this priority**: the trips feature (#3) left this rule to this one (its FR-010, FR-011 and edge cases). Without it, correcting a trip's time zone would move every appointment to another hour, and shrinking its dates would leave appointments on days the trip no longer has.

**Independent Test**: add appointments to a trip, change its time zone and check that every appointment keeps its clock time. Then try to shrink its dates past an appointment and check that it is refused and nothing moved. Then delete the trip and check that its appointments are gone.

**Acceptance Scenarios**:

1. **Given** a trip created by mistake in `America/Sao_Paulo`, with a tour from 2026-12-20T10:00 to 2026-12-20T12:00, **When** a family member changes its time zone to `America/Manaus`, **Then** the change is saved and the tour still reads 2026-12-20, from 10:00 to 12:00, now in Manaus time.
2. **Given** a trip with no appointments, **When** a family member changes its time zone, **Then** the change is saved, as in the trips feature.
3. **Given** a trip from 2018 in `America/Bahia` with an appointment at 2018-11-04T00:30, **When** a family member changes its time zone to `America/Sao_Paulo`, where the clocks skipped from 00:00 to 01:00 that day, **Then** nothing changes and they get the "time missing in the new time zone" refusal (`TRIP-003`).
4. **Given** the example trip with an appointment on 2027-01-02, **When** a family member changes the trip's end date to 2026-12-31, **Then** nothing changes and they get the "appointments outside the new dates" refusal (`TRIP-004`).
5. **Given** the same trip, **When** a family member changes the end date to 2027-01-02, where the appointment still fits, **Then** the change is saved.
6. **Given** a trip with appointments, **When** a family member moves its start earlier or its end later, **Then** the change is saved.
7. **Given** a trip with appointments, **When** a family member deletes the trip, **Then** its appointments are deleted with it, and none of them can be reached again.

---

### Edge Cases

- **Times**:
  - A start or an end is a date and a time of day, to the minute, as the clock at the destination reads it. It is exchanged in the `YYYY-MM-DDTHH:MM` format and read in the trip's time zone.
  - Seconds, offsets (`-03:00`, `Z`) and other formats are refused, so a time never depends on the zone of the phone or of the server.
  - A date or an hour that does not exist (`2027-02-30T10:00`, `2026-12-17T24:00`, `2026-12-17T10:60`) is refused.
- **One time zone per trip**: every appointment of a trip is read in the trip's time zone, even a flight that leaves from a city in another zone. The family enters its departure as the clock at the destination reads it. A time zone per appointment is out of scope.
- **Daylight saving time**:
  - Brazil has had none since 2019, but trips from 2000 to 2019, in zones that had it, can fall on a change of the clock.
  - A time that does not exist in the trip's zone, because the clocks skipped that hour, is refused (`APPT-004`).
  - A time that happens twice, because the clocks went back an hour, is read as the first of the two.
- **Inside the trip**: an appointment starts no earlier than 00:00 of the trip's first day and ends no later than 00:00 after its last day, both in the trip's time zone. An appointment may start on the first day and end on the last.
  - The start and the end must both fit. A return flight from 2027-01-03T23:30 to 2027-01-04T02:00 does not fit a trip that ends on 2027-01-03 and is refused (`APPT-003`). The family sets the trip's end date to 2027-01-04, and that day shows only the landing.
- **End after start**: the end is strictly after the start. An appointment that ends at the moment it starts is refused. The two are compared as moments, not as text.
- **Appointments that span several days**:
  - Any type may span midnight or several days, inside the trip: a lodging, an overnight bus or flight, a tour of two days.
  - It appears on every day it covers, so each day shows where the family sleeps that night. One that ends exactly at 00:00 does not reach the next day.
- **Overlapping appointments**: allowed. A lodging overlaps everything that happens during the stay, and the family may split up. Nothing checks for conflicts.
- **Whitespace in text**:
  - Any whitespace around a text (spaces, tabs, line breaks) is removed before saving.
  - A required text made only of whitespace counts as missing. An optional one counts as absent.
  - Title, place, address, booking code and link are one line: a line break inside them is refused. Notes may have several lines.
- **Text too long**: anything over the limit of its detail is refused, and the refusal gives the limit. Characters are counted as Unicode characters (code points), as in the trips feature. The limits are:
  - title: 100;
  - place: 150;
  - address: 200;
  - booking code: 100;
  - notes: 2000;
  - link: 2000.
- **Links**: a link is a full web address starting with `http://` or `https://`, with no spaces. Other kinds (`javascript:`, `file:`, `mailto:`) and addresses without the start (`www.pousada.com.br`) are refused. Whether the page exists is not checked.
- **Empty values in an edit**:
  - A required detail sent empty, made only of whitespace or null is refused as missing, never read as "keep the saved value".
  - An optional detail sent empty, made only of whitespace or null is cleared. One that is left out keeps its value.
- **An edit that changes nothing** (no details, or the values already saved): the appointment is returned as it is, and its "last changed" moment does not move.
- **Editing only the start or only the end**: the rules "end after start" and "inside the trip" are checked against the appointment as it would be after the edit.
- **The wrong trip**:
  - An appointment is reached only through its own trip. Through another trip's identifier it is not found (`APPT-001`).
  - An appointment never moves to another trip. To move one, the family deletes it and adds it to the other trip.
- **Unknown details sent with an appointment** (any detail other than the nine above): the request is refused, with the unknown detail named in Portuguese, and nothing is saved.
- **Several problems in one request**: every problem with the details sent is reported in a single refusal. Checks that need saved data come after, in the order of FR-020.
- **The days of a trip**:
  - Every day from the trip's start date to its end date is listed, in order, even a day with no appointments.
  - A day is a calendar date in the trip's time zone.
- **Two family members at the same time**:
  - Two edits of the same appointment: the last one saved wins.
  - An edit of a trip's dates or time zone and an appointment saved for that trip at the same time: they are applied one after the other, and the second is checked against the first, so one of them may be refused. No appointment ever ends up outside its trip, or with a clock time other than the one it was given.
- **Changing the trip's time zone**:
  - Allowed at any time, with or without appointments.
  - Every appointment keeps its date and clock time, now read in the new zone. It stays on the same days and at the same hours, and the moment it happens changes with the zone.
  - If an appointment's time does not exist in the new zone, because the clocks skipped that hour, the change is refused (`TRIP-003`) and nothing moves. A time that happens twice in the new zone is read as the first of the two.
  - This replaces the rule the trips feature (#3) left for this one, which refused the change while the trip had appointments.
- **Changing the trip's dates**: allowed as long as every appointment still fits inside the new dates. Otherwise the change is refused (`TRIP-004`) and nothing moves: appointments are never shifted to follow the trip's dates.
- **Past trips**: appointments can be added to a trip that already happened, so the family keeps its history.
- **Number of appointments**: there is no limit per trip or per day.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Only logged-in family members can add, see, edit or delete appointments. A request without a valid session is refused with `AUTH-003` before any data is read or changed.
- **FR-002**: Every logged-in family member can see, edit and delete every appointment of every trip, whoever registered it. There are no owners, roles or per-appointment participants.
- **FR-003**: Every appointment belongs to exactly one trip, for as long as it exists. It is added, edited and deleted only through that trip.
- **FR-004**: Adding an appointment requires its type, a title, a start and an end. A required detail sent empty, made only of whitespace or null counts as missing.
  - The type is one of four: flight or transport, lodging, meal or tour, and free time.
- **FR-005**: The place, the address, the booking code, the notes and the link are optional, for every type. One left out, sent empty, made only of whitespace or null is saved as absent and returned as absent.
- **FR-006**: Text details follow these rules, after removing the whitespace around them:
  - they are counted in Unicode characters (code points), within the limits in the edge cases;
  - title, place, address, booking code and link are one line, and notes may have several.
- **FR-007**: A link is a full web address that starts with `http://` or `https://` and has no spaces.
- **FR-008**: The start and the end are a date and a time to the minute, exchanged in the `YYYY-MM-DDTHH:MM` format and read in the trip's time zone.
  - A time that does not exist in the calendar is refused as an invalid detail.
  - A time that does not exist in the trip's zone, because of a daylight saving change, is refused with `APPT-004`.
  - A time that happens twice in the trip's zone is read as the first of the two.
- **FR-009**: The end is strictly after the start, compared as moments.
- **FR-010**: An appointment stays inside its trip: it starts no earlier than 00:00 of the trip's first day and ends no later than 00:00 after its last day, in the trip's time zone. This holds when the appointment is added or edited, when the trip is edited, and when both happen at the same time.
- **FR-011**: Opening a trip returns its details, as in the trips feature, and its days: every calendar date from its start date to its end date, in order, each with the appointments of that day, possibly none.
- **FR-012**: An appointment appears on every day it covers, in the trip's time zone: from the day it starts to the day it ends.
  - One that ends exactly at 00:00 does not appear on the day that begins then.
  - On every day it appears, it keeps its own start and end, and takes its place in the order of FR-013 by them.
- **FR-013**: Within a day, appointments come in this order:
  1. by start, from the earliest;
  2. then by end, from the earliest;
  3. then by title, in Portuguese alphabetical order, ignoring case and accents;
  4. then by registration moment, from the earliest.
- **FR-014**: Every answer that returns appointment times returns them as the clock at the destination reads them, in the `YYYY-MM-DDTHH:MM` format, together with the trip's time zone.
- **FR-015**: Editing an appointment changes only the details sent and keeps the rest.
  - FR-004 to FR-010 apply to the appointment as it would be after the edit, and a refused edit changes nothing.
  - An edit with no details, or with the values already saved, returns the appointment unchanged.
  - The "last changed" moment moves only when at least one detail actually changes.
- **FR-016**: Deleting an appointment removes it. Deletion cannot be undone.
- **FR-017**: Adding, editing or deleting an appointment through an identifier that does not refer to an existing trip, malformed identifiers included, is refused with `TRIP-001`. Editing or deleting an identifier that does not refer to an appointment of that trip, malformed identifiers and appointments of other trips included, is refused with `APPT-001`.
- **FR-018**: Changes to a trip keep its appointments in place, completing FR-010 of the trips feature:
  - a trip may change its time zone at any time, and every appointment keeps its date and clock time, read in the new zone;
  - the change is refused when an appointment's time does not exist in the new zone (`TRIP-003`);
  - a trip's dates cannot change so that an appointment falls outside them (`TRIP-004`);
  - moving the start earlier or the end later is always allowed.
- **FR-019**: Deleting a trip deletes all its appointments, completing FR-011 of the trips feature.
- **FR-020**: Every refusal comes from the error catalog, with a stable identifier and a message in Brazilian Portuguese that tells the family member what to fix (see Refusals below). They come in this order:
  1. every problem with the details sent, all in one refusal;
  2. "trip not found";
  3. "appointment not found";
  4. "time that does not exist in the trip's zone";
  5. "end not after start";
  6. "outside the trip".
- **FR-020a**: For an edit of a trip, the order of the trips feature holds, followed by "time missing in the new time zone" and then "appointments outside the new dates".
- **FR-021**: A request that carries any detail beyond those listed for appointments is refused, and nothing is saved.
- **FR-022**: Each appointment records when it was registered and when it was last changed. These are returned for display only and never restrict access.

### Refusals

| Refusal                                                                     | Identifier | Message (pt-BR)                                                                                                                                                                                                                                                              |
| --------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No session, or an invalid or expired one                                    | `AUTH-003` | "Sessão inválida. Entre de novo."                                                                                                                                                                                                                                            |
| One or more details missing, invalid or unknown                             | `VAL-001`  | One message per problem, all listed together. For example: "Informe o título do compromisso.", "O título pode ter até 100 caracteres.", "Início inválido. Use o formato AAAA-MM-DDTHH:MM.", "O link deve começar com http:// ou https://.", "O campo preco não é permitido." |
| The trip does not exist                                                     | `TRIP-001` | "Viagem não encontrada."                                                                                                                                                                                                                                                     |
| The new time zone skips the time of an appointment (daylight saving change) | `TRIP-003` | "No novo fuso, o horário de um compromisso não existe por causa do horário de verão. Mude esse compromisso antes."                                                                                                                                                           |
| The trip's new dates leave an appointment outside                           | `TRIP-004` | "Há compromissos fora das novas datas. Mude ou apague esses compromissos antes."                                                                                                                                                                                             |
| The appointment does not exist in this trip                                 | `APPT-001` | "Compromisso não encontrado."                                                                                                                                                                                                                                                |
| The end is not after the start                                              | `APPT-002` | "O fim do compromisso deve ser depois do início."                                                                                                                                                                                                                            |
| The appointment falls outside the trip's dates                              | `APPT-003` | "O compromisso precisa ficar dentro das datas da viagem."                                                                                                                                                                                                                    |
| A time that does not exist in the trip's time zone (daylight saving change) | `APPT-004` | "Esse horário não existe no fuso da viagem por causa do horário de verão. Escolha outro."                                                                                                                                                                                    |

`AUTH-003`, `VAL-001` and `TRIP-001` already exist and keep their messages.

### Key Entities

- **Appointment**: something the family does at a given time during a trip. It has a type (flight or transport, lodging, meal or tour, free time), a title, a start and an end (dates and clock times at the destination, read in the trip's time zone), and optionally a place, an address, a booking code, notes and a link. It records when it was registered and last changed. It belongs to one trip, is shared by the whole family, and is deleted with its trip.
- **Trip** (from the trips feature): owns its appointments. Its dates always cover all of them, and a change of its time zone keeps their clock times.
- **Day**: a calendar date of a trip, in the trip's time zone, from its start date to its end date. It is not stored: it groups the trip's appointments when the trip is opened.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A family member adds a complete appointment in a single submission, and it appears under the right day for every family member right after.
- **SC-002**: 100% of attempts with a missing, empty or invalid detail, an end not after the start, an appointment outside the trip, or an unknown detail are refused. Nothing is saved, and every problem is named in Portuguese.
- **SC-003**: Every appointment appears on the same day and at the same time for every family member, whatever the time zone of their phone or of the server. An appointment at 23:30 at the destination is never shown on the next day.
- **SC-004**: Opening a trip lists its days and appointments in the same order every time for the same data, ties included.
- **SC-005**: After any sequence of edits to a trip and its appointments, by one or several family members, no appointment is outside its trip's dates, and every appointment reads the date and clock time it was last given, in its trip's current time zone.
- **SC-006**: With a 30-day trip holding 200 appointments, the trip opens with all its days in under 2 seconds on a typical mobile connection.
- **SC-007**: After a trip is deleted, none of its appointments can be found.
- **SC-008**: No refusal from these operations carries an unknown identifier or a message in English: every one comes from the catalog above.

## Assumptions

- **Audience**: the users are the family members on the allow list, already able to log in. No new access rules are needed.
- **Four fixed types**: the API names them, and the app shows them in Portuguese. Adding a type is a change in code, with no migration.
- **Multi-day appointments of any type**: the description names lodging, but an overnight bus or flight also spans midnight. Every type may span days, inside the trip.
- **One time zone per trip** (Principle VI): a flight from another zone is entered as the clock at the destination reads it. The December 2026 trip goes from São Paulo to Salvador, which keep the same time.
- **Times to the minute**: seconds are never needed to follow an itinerary.
- **Every day of the trip is listed**, even the empty ones, so the app shows the whole trip without working out its calendar.
- **No authorship**: who registered or last changed an appointment is not recorded, as in the trips feature.
- **Confirmation lives in the app**: deleting an appointment is immediate and permanent. The app asks before sending the request.
- **The trip view replaces nothing**: opening a trip gains its days, and the trip list stays as it is. Both changes add to the contract, so they are compatible with the app (Principle V).
- **Limits**: chosen for a phone screen and the free database tier. A booking code of 100 characters fits a code pasted with its label ("Localizador ABC123, e-ticket 957-2134567890").
- **Trip rules**: a trip's dates always cover its appointments, and appointments never move to follow a trip's dates. The trips feature (#3) also decided that a trip with appointments would keep its time zone. The clarification of 2026-12-05 replaced that: the zone may change, and appointments keep their clock times, because the family types them as the clock at the destination reads them.
- **Schema decisions are frozen with the migration**: from 2026-12-13 no migration runs against production (Principle III). The appointments table, its limits and its link to the trip have to be final when it reaches production. When to apply it is the owner's call.
- **Out of scope**: the "Today" screen (#5), the day's PDF (#6), the AI chat, attachments, a time zone per appointment, recurring appointments, reminders and notifications, costs, maps and the lookup of addresses, previews of links, search, and moving an appointment to another trip.
- **Dependency**: the trips feature (#3), merged.
