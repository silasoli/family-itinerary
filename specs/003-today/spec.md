# Feature Specification: Today Screen

**Feature Branch**: `feat/5-today`

**Issue**: #5 (Tela Hoje)

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "tela hoje". From the issue: "um endpoint com o próximo compromisso da viagem em andamento e a lista do dia, para a tela inicial do app."

## Clarifications

### Session 2026-12-05

- Q: What does Today answer when no trip is in progress, before the trip starts or after it ends? → A: It says no trip is in progress and brings the next trip to start, with its first appointment as the next one, so the first screen already shows the trip on the days before it. With no trip in progress and none to come, it says there is no trip.
- Q: What does Today answer when two trips are in progress at once? → A: Only one. A day trip is an appointment of the main trip, not a trip of its own. Which one is set by the last answer of this list, about the day of change.

### Session 2026-12-05 (review against the constitution)

- Q: Can two trips overlap? → A: No. A family member has one trip at a time, and every trip belongs to the whole family, so two trips may not overlap: registering or editing a trip whose dates cross another's is refused (`TRIP-005`). The last answer of this list allows one shared day, the day of change. This replaces two rules of the trips feature (#3): overlapping trips were allowed, and the app was to pick the trip in progress. Today picks it from the dates, and the app needs no selector.
- Q: What shape does the answer take? → A: Always a success answer with the same parts: a status with three values (in progress, yet to start, no trip), and an empty list or an absent value for each part that has nothing.
- Q: How is the next appointment's start compared with now? → A: As clock times at the destination, in the `YYYY-MM-DDTHH:MM` text, as feature #4 compares appointment times.
- Q: How many times is the clock read? → A: Once per request. Every part of the answer uses that one reading.
- Q: Should the answer say which appointment is happening now? → A: No. The app works it out from today's list and the current time in the answer.
- Q: Can free time be the next appointment? → A: Yes. Every type counts.
- Q: Can the family see Today for another moment? → A: Yes. The request may carry a date, or a date and a time, and Today answers as if it were that moment at the destination. A date alone means 00:00 of that day.
- Q: Can a trip start on the day another ends? → A: Yes, and that day of change is the only one two trips may share. On it, Today shows the trip that ends while it still has an appointment left to start, then the trip that starts. The appointments of the two trips may not cross in time: one that would is refused (`APPT-005`, or `TRIP-006` when a change of a trip's time zone causes it).

## User Scenarios & Testing _(mandatory)_

Stories 1 to 4 are required for the 2026-12-15 delivery (Principle III). Story 5 ships only if the first four are done in time. Their order is the order of implementation.

The examples below use the trip "Férias de dezembro" to "Salvador", from 2026-12-17 to 2027-01-03, in `America/Bahia` (UTC−3), with these appointments, unless a scenario says otherwise:

- flight or transport "Voo GRU → SSA", from 2026-12-17T08:10 to 2026-12-17T10:35;
- lodging "Pousada do Farol", from 2026-12-17T14:00 to 2027-01-03T12:00;
- meal or tour "Passeio no Pelourinho", from 2026-12-20T10:00 to 2026-12-20T12:00;
- meal or tour "Almoço no Mercado Modelo", from 2026-12-20T12:30 to 2026-12-20T14:00;
- meal or tour "Jantar na Barra", from 2026-12-20T20:00 to 2026-12-20T22:00;
- meal or tour "Praia do Forte", a day trip from 2026-12-21T08:00 to 2026-12-21T17:00.

"Now" in a scenario is the clock at the destination at the moment of the request.

### User Story 1 - See the day of the trip in progress (Priority: P1)

During a trip, a logged-in family member opens the app and its first screen shows, in a single answer, the trip in progress, what today is at the destination, what comes next, and everything planned for today.

**Why this priority**: this is the screen the family looks at the most during the trip: at breakfast, in the car, at the airport. It answers "what do we do now, and where do we go next?" without opening the whole trip and finding the right day.

**Independent Test**: with the example trip and the clock set to a moment during it, open Today and check the status, the trip, today's date and current time at the destination, today's appointments in order, and the next appointment.

**Acceptance Scenarios**:

1. **Given** now is 2026-12-20T11:00, **When** a family member opens Today, **Then** they get the status "in progress", the example trip, today's date `2026-12-20`, the current time `2026-12-20T11:00`, today's appointments in this order: "Pousada do Farol", "Passeio no Pelourinho", "Almoço no Mercado Modelo", "Jantar na Barra", and the next appointment "Almoço no Mercado Modelo", which is also in today's list. The tour has already started, so it is not the next one.
2. **Given** now is 2026-12-20T12:30, **When** Today is opened, **Then** the next appointment is still "Almoço no Mercado Modelo": it starts in the current minute. **Given** now is 2026-12-20T12:31, **Then** it is "Jantar na Barra".
3. **Given** now is 2026-12-20T22:30, after the last appointment of the day, **When** Today is opened, **Then** today's appointments are still those of the 20th, and the next appointment is "Praia do Forte", on the 21st.
4. **Given** now is 2026-12-17T06:00, the first day of the trip, **When** Today is opened, **Then** the status is "in progress", today's appointments are "Voo GRU → SSA" and "Pousada do Farol", and the next appointment is "Voo GRU → SSA".
5. **Given** now is 2026-12-17T08:20, with the flight late and not yet boarded, **When** Today is opened, **Then** the next appointment is "Pousada do Farol": the flight's start has passed. The flight is still in today's list, and the app tells from the current time that it may be happening now.
6. **Given** now is 2027-01-03T13:00, the last day, after the lodging ended, **When** Today is opened, **Then** the status is still "in progress", today's appointments hold only "Pousada do Farol", and there is no next appointment.
7. **Given** now is 2026-12-18T09:00, a day with no appointment other than the lodging, **When** Today is opened, **Then** today's appointments hold only "Pousada do Farol", which keeps its own start (2026-12-17T14:00) and end (2027-01-03T12:00), and the next appointment is "Passeio no Pelourinho", on the 20th.
8. **Given** a trip in `America/Manaus` (UTC−4) from 2026-12-17 to 2026-12-19, and the moment 2026-12-18T02:30 UTC, **When** a family member opens Today, whatever the time zone and the clock of their phone or of the server, **Then** today's date is `2026-12-17` and the current time is `2026-12-17T22:30`.
9. **Given** a trip in progress with no appointments, **When** Today is opened, **Then** they get the status "in progress", the trip, today's date and current time, an empty list for today and no next appointment, not an error.
10. **Given** an appointment of type free time is the first left to start, **When** Today is opened, **Then** it is the next appointment, like any other type.
11. **Given** an appointment added or changed by one family member, **When** another family member opens Today right after, **Then** the answer already shows it as it was saved.
12. **Given** someone who is not logged in, or whose session is invalid or expired, **When** they open Today, **Then** they get the session refusal (`AUTH-003`).

---

### User Story 2 - Open the app before a trip, or with none (Priority: P1)

A family member opens the app before a trip starts, between trips, or after the last one ended. The first screen still loads: it shows the next trip to start and its first appointment, or says there is no trip.

**Why this priority**: the family installs and tests the app on 2026-12-15 and 2026-12-16, before the trip starts. On those days the first screen has to show the trip to Salvador and its flight, and it has to keep working on every day after the trip.

**Independent Test**: with the example trip and the clock set before it starts, check that Today brings it as yet to start, with its first appointment. Then set the clock after it ends, with no other trip, and check that Today answers "no trip", without an error.

**Acceptance Scenarios**:

1. **Given** now is 2026-12-15T10:00 in Salvador, two days before the example trip, **When** a family member opens Today, **Then** they get the status "yet to start", the example trip, today's date `2026-12-15` and the current time `2026-12-15T10:00` at its destination, an empty list for today, and the next appointment "Voo GRU → SSA".
2. **Given** the example trip and a trip "Carnaval" starting on 2027-02-12, and now is 2026-12-15T10:00, **When** Today is opened, **Then** the example trip comes back: it is the next one to start.
3. **Given** the next trip to start has no appointments yet, **When** Today is opened, **Then** it comes back with the status "yet to start" and no next appointment.
4. **Given** the example trip has ended, the trip "Carnaval" starts on 2027-02-12, and now is 2027-01-10T09:00, **When** Today is opened, **Then** "Carnaval" comes back with the status "yet to start".
5. **Given** now is 2027-01-04T00:00 in Salvador, the minute after the example trip's last day ended, and no other trip is to come, **When** Today is opened, **Then** the answer is a success with the status "no trip", no trip, no date or current time, an empty list for today and no next appointment. The trip that just ended does not come back.
6. **Given** there are no trips at all, **When** Today is opened, **Then** the answer is the same as in scenario 5.

---

### User Story 3 - One trip at a time (Priority: P1)

A logged-in family member registers or edits a trip. If its dates would overlap another trip's, the change is refused, so the family always has one trip at a time and Today never has to guess which one to show. The only day two trips may share is the day of change: the last day of one and the first day of the next.

**Why this priority**: Today picks the trip from the dates. Two trips on the same days would make the first screen show one of them and hide the other. A day trip, or a few days in another town of the same trip, is registered as an appointment of the main trip.

**Independent Test**: with the example trip, try to register a trip that shares two days with it and check that it is refused and nothing is saved. Then register one that starts on the day it ends, and check that it is saved.

**Acceptance Scenarios**:

1. **Given** the example trip, **When** a family member registers "Carnaval" from 2027-01-02 to 2027-01-10, **Then** nothing is saved and they get the "another trip on these dates" refusal (`TRIP-005`): both trips would include 2027-01-02 and 2027-01-03.
2. **Given** the example trip, **When** they register "Recife" from 2027-01-03 to 2027-01-07, **Then** it is saved: the two share only 2027-01-03, the day of change.
3. **Given** the example trip, **When** they register "Natal em São Paulo" from 2026-12-10 to 2026-12-17, **Then** it is saved: it ends on the day the example trip starts.
4. **Given** the example trip, **When** they register "Morro de São Paulo" from 2026-12-22 to 2026-12-23, inside the example trip, **Then** nothing is saved and they get `TRIP-005`. The family adds it as an appointment of the example trip instead.
5. **Given** the example trip and "Recife" from 2027-01-03 to 2027-01-07, **When** they register "Aracaju" from 2027-01-03 to 2027-01-03, **Then** nothing is saved and they get `TRIP-005`: two trips never start on the same day.
6. **Given** the example trip and "Carnaval" from 2027-02-12 to 2027-02-17, **When** a family member changes the start of "Carnaval" to 2027-01-02, **Then** nothing changes and they get `TRIP-005`. **When** they change it to 2027-01-03, **Then** it is saved.
7. **Given** the example trip in `America/Bahia`, **When** a trip in `America/Manaus` is registered from 2027-01-02, **Then** it is refused with `TRIP-005`: dates are compared as calendar dates, whatever the zones.
8. **Given** a trip, **When** a family member changes only its name, its destination or its time zone, **Then** its dates are not checked against the other trips' dates.
9. **Given** the example trip was deleted, **When** a family member registers another trip on the same dates, **Then** it is saved.
10. **Given** two family members register trips that overlap, at the same moment, **When** both requests arrive, **Then** one is saved and the other is refused with `TRIP-005`.
11. **Given** a registration with an invalid detail and dates that overlap another trip, **When** it is sent, **Then** only the invalid-details refusal (`VAL-001`) comes back, as FR-016 orders.

---

### User Story 4 - The day one trip ends and the next begins (Priority: P1)

On the day of change, the family finishes one trip and starts the next. The first screen follows the day: it shows the trip that ends while it still has something left to start, then the trip that begins. The appointments of the two trips never overlap in time.

**Why this priority**: the rule of one trip at a time allows this shared day, so Today needs a rule for it, and the family must not find two appointments of different trips at the same hour on the day they move.

**Independent Test**: with two trips that share the day of change, open Today before and after the last appointment of the ending trip starts, and check which trip comes back. Then add an appointment to one trip that crosses one of the other, and check that it is refused.

The scenarios below add to the example trip the meal or tour "Almoço de despedida", from 2027-01-03T12:30 to 2027-01-03T13:30, and a trip "Recife" from 2027-01-03 to 2027-01-07 in `America/Recife` (UTC−3), with the flight or transport "Voo SSA → REC", from 2027-01-03T15:00 to 2027-01-03T16:10, and the lodging "Hotel em Boa Viagem", from 2027-01-03T17:00 to 2027-01-07T11:00.

**Acceptance Scenarios**:

1. **Given** now is 2027-01-03T10:00, **When** a family member opens Today, **Then** they get the example trip with the status "in progress", today's appointments "Pousada do Farol" and "Almoço de despedida", and the next appointment "Almoço de despedida".
2. **Given** now is 2027-01-03T12:30, **When** Today is opened, **Then** the example trip still comes back: its lunch starts in the current minute. **Given** now is 2027-01-03T12:31, **Then** "Recife" comes back with the status "in progress", today's appointments "Voo SSA → REC" and "Hotel em Boa Viagem", and the next appointment "Voo SSA → REC".
3. **Given** the example trip has no appointment left to start on 2027-01-03 (no lunch), **When** Today is opened at 2027-01-03T00:00, **Then** "Recife" comes back.
4. **Given** now is 2027-01-03T23:00, with nothing left to start in either trip that day, **When** Today is opened, **Then** "Recife" comes back.
5. **Given** the two trips, **When** a family member adds to "Recife" an appointment from 2027-01-03T11:30 to 2027-01-03T12:00, **Then** nothing is saved and they get the "crosses an appointment of another trip" refusal (`APPT-005`): it overlaps "Pousada do Farol", which ends at 12:00. **When** they add it from 12:00 to 12:20, **Then** it is saved: it starts when the lodging ends.
6. **Given** the two trips, **When** a family member changes "Almoço de despedida" to 14:30–15:30, **Then** nothing changes and they get `APPT-005`: it would overlap "Voo SSA → REC".
7. **Given** "Recife" also has an appointment from 2027-01-03T13:45 to 2027-01-03T14:15, **When** a family member changes the zone of "Recife" to `America/Noronha` (UTC−2), **Then** nothing changes and they get the "appointments would cross another trip's" refusal (`TRIP-006`): that appointment would start at 12:45 in Salvador time, during "Almoço de despedida".
8. **Given** the two trips, **When** two family members add, at the same moment, one appointment to each trip that would overlap each other, **Then** one is saved and the other is refused with `APPT-005`.
9. **Given** the example trip, **When** a family member adds an appointment that overlaps another appointment of the same trip, **Then** it is saved, as in feature #4: only appointments of different trips may not cross.

---

### User Story 5 - Preview Today for another moment (Priority: P2)

Before the trip, a family member asks for Today as it will be at a given moment of the trip, to check what the first screen will show on that day.

**Why this priority**: it lets the family test the app on 2026-12-15 and 2026-12-16 with the screens of the trip days. It is useful, not essential: if time runs short, it is left out of the delivery, and nothing in stories 1 to 4 depends on it.

**Independent Test**: with the clock set before the trip, ask for Today at a moment during it and check that the answer is the same as stories 1, 2 and 4 give at that moment.

**Acceptance Scenarios**:

1. **Given** now is 2026-12-15T10:00, **When** a family member asks for Today at `2026-12-20T12:31`, **Then** they get the status "in progress", today's date `2026-12-20`, the current time `2026-12-20T12:31`, the appointments of the 20th, and the next appointment "Jantar na Barra".
2. **Given** now is 2026-12-15T10:00, **When** they ask for Today at `2026-12-20`, a date alone, **Then** it answers as at `2026-12-20T00:00`: the current time is `2026-12-20T00:00` and the next appointment is "Passeio no Pelourinho".
3. **Given** the example trip, **When** they ask for Today at `2027-01-04`, **Then** it answers as stories 1 and 2 would at that moment: the next trip to start, or "no trip".
4. **Given** a trip that ended in 2025, **When** they ask for Today at a moment during it, **Then** it comes back with the status "in progress", as it was then.
5. **Given** any moment, **When** they send it as `2026-12-20T12:31:00`, `2026-12-20T12:31-03:00`, `20/12/2026`, `2026-12-20T24:00`, `2027-02-30` or a year before 2000 or after 2099, **Then** they get the invalid-details refusal (`VAL-001`), which says the format to use or the accepted years.
6. **Given** any request to Today, **When** it carries a detail other than the moment, **Then** they get `VAL-001`, naming the detail that is not allowed.
7. **Given** any request to Today, **When** the moment is sent empty or made only of spaces, **Then** Today answers for now.

---

### Edge Cases

- **Whose clock**:
  - "Now" is the moment the API receives the request, read once. Every part of the answer uses that one reading, so a request that arrives at 23:59:59 never mixes one day's trip with the next day's date.
  - The reading is cut to the minute: seconds are dropped, never rounded up.
  - The clock and the time zone of the family member's phone are never used: a phone left on São Paulo time, or set to the wrong hour, gets the same answer as any other.
  - Each trip reads that moment in its own time zone. Today's date and the current time are those at the trip's destination.
- **Midnight at the destination**:
  - At 23:59 at the destination, today is that day. At 00:00 it is the next one. The day changes at the destination's midnight, not the server's nor the phone's.
  - A trip is in progress from 00:00 of its first day to 23:59 of its last day, at its destination, even while the family is still at home on the first morning. Until 23:59 of the day before, it is yet to start. At 00:00 after its last day it has ended.
- **Which trip comes back**: at most one.
  - A trip in progress always wins over one yet to start.
  - Two trips are in progress at once on a day of change, and also for up to a few hours around midnight when consecutive trips are in different zones. Then the first in the order of the trip list that still has an appointment left to start comes back. If none has, the last of them in that order comes back.
  - Among trips yet to start, the one that starts first comes back, in the order of the trip list: by start date, then end date, then name in Portuguese alphabetical order, then registration.
  - A trip that has ended never comes back.
  - Trips registered before this feature are not checked. Should any of them overlap, Today still picks one by the rules above, and the checks below apply to them as to any other trip when they change.
- **One trip at a time**:
  - Two trips may share at most one calendar date: the last day of the one that starts first, which is the first day of the other. This is the day of change.
  - Two trips never start on the same date, so no date belongs to more than two trips. A one-day trip on a day of change counts as the trip that starts that day.
  - Dates are compared as calendar dates, whatever the zones of the two trips.
  - The check runs when a trip is registered and when its start or end date changes. An edit that changes only other details is not checked against the other trips' dates.
  - When two family members save trips that would overlap at the same time, the second is checked against the first and refused.
- **Appointments of different trips**:
  - They never overlap in time. One that ends exactly when the other starts does not overlap it.
  - They are compared as moments, each read in the time zone of its own trip, since consecutive trips may be in different zones. A time that happens twice is read as the first of the two, as in feature #4.
  - The check applies when an appointment is added or changed (`APPT-005`), and when a trip's time zone changes, since a new zone moves the moments of all its appointments (`TRIP-006`). A change of a trip's dates never moves its appointments, so it cannot make them cross.
  - Appointments of the same trip may still overlap, as in feature #4.
  - When two family members save appointments of different trips that would overlap, at the same time, the second is checked against the first and refused.
- **Today's appointments**: for a trip in progress, the same list the trip view gives for today's date (feature #4): every appointment that covers today, one that spans several days included, each with its own start and end, in the same order.
  - One that ends exactly at 00:00 today belongs to yesterday only, and is not in today's list.
  - Appointments that already ended today stay in the list. The current time in the answer lets the app tell which ones have passed, which one is happening and which ones are still to come, without reading the phone's zone.
  - For a trip yet to start, the list is empty: no appointment of the trip covers a day before its first one.
  - On a day of change, the list holds only the appointments of the trip that comes back.
- **The next appointment**:
  - It is the first appointment of the trip, in the order of the trip view, whose start, as the `YYYY-MM-DDTHH:MM` text of the clock at the destination, is not before the current time in the same text. One that starts in the current minute is still the next one during that minute.
  - An appointment that has already started is never the next one, even while it is still going on: a lodging that started days ago, a tour in progress, or a late flight. It stays in today's list.
  - Any type can be the next one, free time included.
  - It may be on a later day than today. It is never on an earlier one.
  - When it falls on today, it is also in today's list, with the same details.
  - When two appointments start in the same minute, only the first in the order of the trip view (end, then title, then registration) is the next one. The other is in the day's list.
  - For a trip yet to start, every appointment is still to come, so the next one is its first appointment.
  - When no appointment of the trip is left to start, there is no next appointment, and the trip stays in progress until its last day ends.
  - It is always an appointment of the trip that comes back, never of the next trip.
- **Days until the trip**: the answer carries today's date at the destination and the trip's start date, so the app can show how many days are left. The API does not count them.
- **A trip changed while in progress or yet to start**:
  - A change of the trip's dates may make it in progress, yet to start or ended from that moment, and another trip may come back in its place.
  - A change of the trip's time zone reads now in the new zone at the next request: today's date and the current time follow the new zone.
- **Daylight saving time**: no Brazilian zone has had it since 2019.
  - Should one have it again, today's date and the current time are what the clock at the destination shows, and the appointments of one trip are compared as that clock's text.
  - During an hour the clocks repeat, an appointment of that hour may be the next one twice. Where the clocks go back at midnight, as Brazil's did until 2019, today goes back to the day before for that hour.
  - A preview moment is a clock time and is not checked against the zone's changes.
- **The preview moment**:
  - It is a date (`YYYY-MM-DD`) or a date and a time to the minute (`YYYY-MM-DDTHH:MM`), with years from 2000 to 2099, as trip dates.
  - It is read as the clock at the destination of every trip: the same date and time in each trip's zone.
  - A date alone means 00:00 of that day.
  - Sent empty or made only of spaces, it counts as absent. Sent twice, the last one counts, as for every request to the API.
  - It changes only the answer. Nothing is saved, and the next request without it answers for now.
- **Two family members at the same time**: each gets the data as saved at the moment of their request. Nothing is kept from an earlier answer.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Only logged-in family members can open Today. A request without a valid session is refused with `AUTH-003` before any data is read.
- **FR-002**: Every logged-in family member gets the same answer at the same moment. There are no owners, roles or per-trip participants: every trip counts, whoever registered it.
- **FR-003**: "Now" is the moment the API receives the request, read once per request and cut to the minute. Every part of the answer uses that one reading. For each trip, today's date and the current time are that moment as the clock at the trip's destination reads it, in its time zone. The phone's clock and time zone are never used.
- **FR-004**: Today shows at most one trip, chosen in this order:
  1. a trip in progress: today's date at its destination is on or after its start date and on or before its end date;
  2. otherwise, a trip yet to start: today's date at its destination is before its start date;
  3. otherwise, no trip.
  - When several trips are in progress, the first in the order of the trip list that still has an appointment left to start (FR-007) comes back. If none has, the last of them in that order comes back.
  - When several trips are yet to start, the first in the order of the trip list comes back.
  - The order of the trip list is by start date, then end date, then name in Portuguese alphabetical order, then registration.
  - A trip that has ended never comes back.
- **FR-005**: Today always answers with success, and the answer always carries the same parts:
  - a status: in progress, yet to start, or no trip;
  - the trip, with its details as the trip list returns them, or none;
  - today's date at the trip's destination, or none;
  - the current time at the trip's destination, to the minute, or none;
  - today's appointments (FR-006), as a list that may be empty;
  - the next appointment (FR-007), or none.
- **FR-006**: For a trip in progress, today's appointments are exactly those the trip view lists for today's date (feature #4, FR-011 to FR-013): every appointment of that trip that covers today, one spanning several days included with its own start and end, in the same order. For a trip yet to start, and with no trip, the list is empty.
- **FR-007**: The next appointment is the first of the trip's appointments, in the order of the trip view (feature #4, FR-013), whose start is not before the current time. Both are compared as the `YYYY-MM-DDTHH:MM` text of the clock at the destination.
  - Any type may be the next appointment.
  - It may fall on a later day than today. When it falls on today, it is also in today's list.
  - An appointment that has already started is not the next one, even while it is still going on.
  - For a trip yet to start, it is the trip's first appointment.
  - When no appointment of the trip is left to start, or there is no trip, there is none.
- **FR-008**: Every appointment in the answer carries the same details as anywhere else in the API, its times as the clock at the destination reads them, in the `YYYY-MM-DDTHH:MM` format, together with the trip's time zone (feature #4, FR-014). Today's date is in the `YYYY-MM-DD` format, and the current time in `YYYY-MM-DDTHH:MM`.
- **FR-009**: With no trip in progress and none yet to start, the status is "no trip", and the trip, today's date, the current time and the next appointment are absent, and today's list is empty.
- **FR-010**: Today reflects the data as saved at the moment of the request: any change by any family member shows the next time Today is opened. Nothing is kept between requests.
- **FR-011**: Opening Today never creates, changes or deletes any data.
- **FR-012**: The request may carry one detail, a preview moment, and nothing else.
  - It is a date (`YYYY-MM-DD`) or a date and a time to the minute (`YYYY-MM-DDTHH:MM`), with a year from 2000 to 2099. A date alone means 00:00 of that day.
  - When it is present, it replaces now in FR-003: today's date and the current time are that date and time at every trip's destination.
  - Sent empty or made only of whitespace, it counts as absent.
  - Any other format, a date or time that does not exist in the calendar, a year out of range, or any other detail is refused with `VAL-001`.
- **FR-013**: Two trips may share at most one calendar date, the last day of the one that starts first and the first day of the other, and never start on the same date. Registering a trip, or changing a trip's start or end date, against this rule is refused with `TRIP-005`, and nothing changes.
  - The dates are compared as calendar dates, whatever the time zones of the trips.
  - An edit that changes neither date is not checked against the other trips' dates.
  - The rule holds when two family members save at the same time: the second is checked against the first.
- **FR-014**: Two appointments of different trips never overlap in time. They are compared as moments, each read in its own trip's time zone, a time that happens twice read as the first of the two. One that ends exactly when the other starts does not overlap it.
  - Adding or changing an appointment so that it would overlap an appointment of another trip is refused with `APPT-005`.
  - Changing a trip's time zone so that one of its appointments would overlap an appointment of another trip is refused with `TRIP-006`.
  - Nothing changes when a refusal comes back, and the rule holds when two family members save at the same time.
  - Appointments of the same trip may still overlap (feature #4).
- **FR-015**: This replaces two rules of the trips feature (#3): trips that overlap in time are no longer allowed, beyond the day of change, and the trip in progress is deduced from the dates, not selected in the app.
- **FR-016**: Every refusal comes from the error catalog, with a stable identifier and a message in Brazilian Portuguese (see Refusals below). They come in this order:
  - Today: `AUTH-003`, then `VAL-001`, with every problem with the details sent in one refusal.
  - Registering a trip: the order of the trips feature (`VAL-001`, then `TRIP-002`), then `TRIP-005`.
  - Editing a trip: the order of the appointments feature (feature #4, FR-020a: `VAL-001`, `TRIP-001`, `TRIP-002`, `TRIP-003`, `TRIP-004`), then `TRIP-005`, then `TRIP-006`.
  - Adding or changing an appointment: the order of the appointments feature (feature #4, FR-020: `VAL-001`, `TRIP-001`, `APPT-001`, `APPT-004`, `APPT-002`, `APPT-003`), then `APPT-005`.

### Refusals

| Refusal                                                                      | Identifier | Message (pt-BR)                                                                                                                                                                         |
| ---------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No session, or an invalid or expired one                                     | `AUTH-003` | "Sessão inválida. Entre de novo."                                                                                                                                                       |
| The preview moment is invalid, or an unknown detail is sent                  | `VAL-001`  | One message per problem, all listed together. For example: "Data inválida. Use AAAA-MM-DD ou AAAA-MM-DDTHH:MM.", "A data deve estar entre 2000 e 2099.", "O campo dia não é permitido." |
| The trip's dates would overlap another trip's                                | `TRIP-005` | "Já existe uma viagem nessas datas. Só pode haver uma viagem por vez, e uma só pode começar no dia em que a outra termina."                                                             |
| The trip's new time zone would make an appointment cross one of another trip | `TRIP-006` | "No novo fuso, um compromisso desta viagem cruzaria o horário de um compromisso de outra viagem. Mude esse compromisso antes."                                                          |
| The appointment would cross the time of an appointment of another trip       | `APPT-005` | "Esse horário cruza com um compromisso de outra viagem. Escolha outro horário."                                                                                                         |

`AUTH-003` and `VAL-001` already exist and keep their messages. `TRIP-005`, `TRIP-006` and `APPT-005` are new. A moment with no trip in progress, or with no trip at all, is not a refusal.

### Key Entities

- **Today** (not stored): what the app's first screen shows, worked out at each request from the moment and the saved data. It holds a status, at most one trip, today's date and the current time at its destination, today's appointments and the next appointment.
- **Trip** (from feature #3): in progress while today's date at its destination is within its dates, yet to start before them, ended after them. Its time zone sets what today and now are. Two trips share at most the day of change, and never start on the same date.
- **Appointment** (from feature #4): appears in today's list when it covers today, and is the next one when it is the first left to start. It never overlaps in time an appointment of another trip.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: The app's first screen gets everything it shows in a single request. Measured locally, with a 30-day trip holding 200 appointments, Today answers in under 300 milliseconds.
- **SC-002**: At the same moment, every family member gets the same answer, whatever the time zone or the clock of their phone and of the server.
- **SC-003**: The day changes exactly at midnight at the destination: at 23:59 the answer shows that day, and at 00:00 the next one, for each of Brazil's 16 time zones, on days with no clock change. The same holds for the moment a trip starts and the moment it ends.
- **SC-004**: The next appointment is never one that has already started, and no appointment still to start comes before it in the trip's order.
- **SC-005**: Opening Today on every day from 2026-12-15 to 2027-01-04 gives a success answer, never an error: on 2026-12-15 and 2026-12-16 it shows the trip to Salvador as yet to start, with its flight; from 2026-12-17 to 2027-01-03 the trip in progress; and on 2027-01-04 no trip, unless another one is to come.
- **SC-006**: After any sequence of registrations and edits of trips and appointments, by one or several family members, no two trips registered or edited under these rules share more than the day of change or start on the same date, and no two appointments of different trips overlap in time.
- **SC-007**: Opening Today never changes any data, and no answer carries an identifier outside the catalog or a message in English.

## Assumptions

- **Audience**: the family members on the allow list, already able to log in. No new access rules are needed.
- **The API's clock is the reference**: the server's clock is kept in sync, and the phone's may be on another zone or simply wrong. The app sends nothing about time, except a preview moment when it asks for one.
- **Times to the minute**, as in feature #4: the current time has no seconds, and an appointment is still the next one during the minute it starts.
- **One trip at a time is the family's, not a person's**: every trip belongs to the whole family (Principle I), so "one trip at a time for each family member" means trips do not overlap. A day trip, such as "Praia do Forte" in the examples, is an appointment of the main trip.
- **The day of change**: the move from one trip to the next, such as the flight from Salvador to Recife, is an appointment of one of the two trips, at the family's choice. The December 2026 trip has no day of change, so stories 3 and 4 protect later trips and keep Today unambiguous.
- **Trips that already overlap**: trips registered before this feature are not checked or changed. The app is not in use yet, so none is expected.
- **"Happening now" lives in the app**: the answer carries today's list and the current time, and the app marks which appointment is under way. The API does not.
- **One request per screen**: the app asks again when the screen opens or the family member refreshes it. The API sends nothing on its own: no push, no notifications, no reminders.
- **No schema change expected**: Today only reads, and the rules of one trip at a time and of appointments that do not cross compare data already saved. If the plan finds a schema change is needed, it has to reach production before 2026-12-13, when only fixes ship and no migration runs (Principle III). Today itself also ships before that date.
- **Contract**: Today is a new endpoint, and the trip and appointment endpoints only gain refusals. Nothing is renamed or removed, so the app already installed keeps working (Principle V).
- **Out of scope**: the day's PDF (#6), the AI chat, notifications and reminders, a countdown to an appointment, weather, maps and directions, and widgets on the phone's home screen.
- **Dependencies**: the trips feature (#3) and the appointments feature (#4), both merged.
