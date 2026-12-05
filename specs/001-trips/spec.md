# Feature Specification: Trips

**Feature Branch**: `feat/3-trips`

**Issue**: #3 (Viagens)

**Created**: 2026-12-05

**Status**: Draft, revised after the constitution review

**Input**: User description: "Feature "Viagens" (issue do board "Viagens"). Uma viagem tem nome, destino, data de início, data de fim e o fuso IANA do destino (ex.: America/Sao_Paulo). Qualquer pessoa da família logada pode criar, listar, ver, editar e apagar viagens. Regras: a data de fim não pode ser antes da de início; o fuso tem que ser válido; a listagem vem ordenada pela data de início. Apagar uma viagem apaga tudo dela. Fora desta feature: compromissos, tela Hoje, PDF e IA."

## User Scenarios & Testing _(mandatory)_

All four stories are required for the 2026-12-15 delivery (Principle III). Their order is the order of implementation.

### User Story 1 - Register a trip (Priority: P1)

A logged-in family member registers an upcoming trip with its name, destination, start date, end date and the time zone of the destination, so the family has a place to organize it.

**Why this priority**: every other part of the MVP (appointments, the "Today" screen, the PDF of the day) hangs off a trip. Without a way to register one, nothing else can be used.

**Independent Test**: log in, register a trip with valid details, and get it back with the same details and an identifier that refers to it from then on.

**Acceptance Scenarios**:

1. **Given** a logged-in family member, **When** they register a trip named "Férias de dezembro" to "Salvador", from 2026-12-17 to 2027-01-03, in `America/Bahia`, **Then** the trip is saved and returned with exactly those details.
2. **Given** a logged-in family member, **When** they register a trip whose end date is the same as its start date, **Then** the trip is saved (a one-day trip is valid).
3. **Given** a logged-in family member, **When** they register a trip whose end date is before its start date, **Then** nothing is saved and they get the "end before start" refusal (`TRIP-002`).
4. **Given** a logged-in family member, **When** they register a trip with a time zone that is not one of Brazil's IANA zones (for example `BRT`, `GMT-3`, `-03:00`, `America/SaoPaulo` or `Europe/Lisbon`), **Then** nothing is saved and the refusal says the time zone is invalid.
5. **Given** a logged-in family member, **When** they register a trip with the time zone `america/sao_paulo`, **Then** the trip is saved and returned with `America/Sao_Paulo`.
6. **Given** a logged-in family member, **When** they register a trip with the old alias `Brazil/East`, **Then** nothing is saved and the refusal says the time zone is invalid. Only the 16 zone names are accepted, so `America/Sao_Paulo` is the one to use.
7. **Given** a logged-in family member, **When** they leave out the name, the destination, either date or the time zone, or send one of them empty, made only of spaces or null, **Then** nothing is saved and the refusal says which detail is missing.
8. **Given** a logged-in family member, **When** they register a trip with no name and an invalid time zone, **Then** nothing is saved and a single refusal lists both problems.
9. **Given** a logged-in family member, **When** they register a trip that starts in 1999 or ends in 2100, **Then** nothing is saved and the refusal says the date must be between 2000 and 2099.
10. **Given** someone who is not logged in, or whose session is invalid or expired, **When** they try to register a trip, **Then** they get the session refusal (`AUTH-003`) and nothing is saved.

---

### User Story 2 - See the family's trips (Priority: P1)

A logged-in family member sees every trip the family has registered, ordered by start date, and opens one to see its details.

**Why this priority**: the app's trip picker and every screen after it start from this list. It ships with User Story 1 to make the feature usable.

**Independent Test**: with a few trips registered, possibly by different family members, list them and check the order. Then open one by its identifier.

**Acceptance Scenarios**:

1. **Given** trips starting on 2027-03-01, 2026-12-17 and 2027-07-10, **When** a family member lists the trips, **Then** they come in the order 2026-12-17, 2027-03-01, 2027-07-10.
2. **Given** two trips with the same start and end dates, named "Zurique" and "Ávila", **When** a family member lists the trips, **Then** "Ávila" comes before "Zurique" (Portuguese alphabetical order, ignoring case and accents).
3. **Given** two trips with the same start date, end date and name, **When** a family member lists the trips, **Then** the one registered first comes first, every time.
4. **Given** a trip registered by one family member, **When** another family member lists the trips, **Then** that trip is in their list too.
5. **Given** no trips registered, **When** a family member lists the trips, **Then** they get an empty list, not an error.
6. **Given** a registered trip, **When** a family member opens it by its identifier, **Then** they see its name, destination, start date, end date and time zone.
7. **Given** an identifier that does not refer to any trip, including one already deleted or one that is malformed, **When** a family member opens it, **Then** they get the "trip not found" refusal (`TRIP-001`).

---

### User Story 3 - Correct a trip (Priority: P1)

A logged-in family member changes any detail of a registered trip: a typo in the name, a new destination, shifted dates, or a different time zone.

**Why this priority**: required for delivery. Once a trip holds appointments (#4), deleting and registering it again would delete them, so a date or a time zone that changes before or during the trip has to be corrected in place.

**Independent Test**: register a trip, change one detail, and see the trip return with the change and everything else as before.

**Acceptance Scenarios**:

1. **Given** a registered trip, **When** a family member changes only its name, **Then** the name changes and the other details stay as they were.
2. **Given** a trip from 2026-12-17 to 2027-01-03, **When** a family member changes only its start date to 2027-01-05, **Then** nothing changes and they get the "end before start" refusal (`TRIP-002`).
3. **Given** a registered trip, **When** a family member changes its time zone to an invalid name, **Then** nothing changes and the refusal says the time zone is invalid.
4. **Given** a registered trip, **When** a family member sends its name empty, made only of spaces or null, **Then** nothing changes and the refusal says the name is missing.
5. **Given** a registered trip, **When** a family member sends an edit with no details, or with the values the trip already has, **Then** the trip is returned unchanged and its "last changed" moment stays the same.
6. **Given** a trip edited by another family member, **When** a family member edits it, **Then** they are allowed to (any family member can edit any trip).
7. **Given** an identifier that does not refer to any trip, **When** a family member sends a valid edit to it, **Then** they get the "trip not found" refusal (`TRIP-001`).

---

### User Story 4 - Delete a trip (Priority: P1)

A logged-in family member deletes a trip that was registered by mistake or is no longer happening, and with it everything that belongs to it.

**Why this priority**: required for delivery. Without it, a trip registered by mistake stays in every family member's list, and once trips hold appointments it is the only way to remove a trip with everything in it.

**Independent Test**: register a trip, delete it, and check that it no longer appears in the list or opens by its identifier.

**Acceptance Scenarios**:

1. **Given** a registered trip, **When** a family member deletes it, **Then** it no longer appears in any family member's list and opening it gives the "trip not found" refusal.
2. **Given** a trip that holds data belonging to it (such as appointments, once that feature exists), **When** the trip is deleted, **Then** that data is deleted with it and nothing of the trip remains.
3. **Given** an identifier that does not refer to any trip, including a trip already deleted, **When** a family member tries to delete it, **Then** they get the "trip not found" refusal (`TRIP-001`).

---

### Edge Cases

- **Whitespace in name or destination**:
  - Any whitespace around the text (spaces, tabs, line breaks) is removed before saving.
  - Text made only of whitespace counts as missing.
  - A line break inside the text is refused: name and destination are one-line titles.
- **Name or destination too long**: anything over 100 characters is refused, and the refusal gives the limit. Characters are counted as Unicode characters (code points): an `é` typed as one character counts 1, and an emoji counts as many characters as it is made of.
- **Dates**:
  - A date that does not exist (for example `2027-02-30`) or is not in the `YYYY-MM-DD` format is refused, and the refusal says which date is invalid.
  - Years before 2000 or after 2099 are refused, which catches typos such as `2062` for `2026`.
  - Dates in the past are accepted, so the family can register a trip that already happened.
- **Time zone names**:
  - Trips happen in Brazil. Accepted names are the 16 IANA zones of Brazil: `America/Noronha`, `America/Belem`, `America/Fortaleza`, `America/Recife`, `America/Araguaina`, `America/Maceio`, `America/Bahia`, `America/Sao_Paulo`, `America/Campo_Grande`, `America/Cuiaba`, `America/Santarem`, `America/Porto_Velho`, `America/Boa_Vista`, `America/Manaus`, `America/Eirunepe` and `America/Rio_Branco`.
  - Everything else is refused:
    - zones of other countries (`Europe/Lisbon`);
    - the old aliases (`Brazil/East`, `Brazil/West`, `Brazil/Acre`, `Brazil/DeNoronha`);
    - offsets (`-03:00`, `GMT-3`) and abbreviations (`BRT`);
    - misspelled names.
  - Letter case does not matter, and the trip is always saved with the name spelled as in the IANA database: `america/sao_paulo` and `AMERICA/SAO_PAULO` are saved as `America/Sao_Paulo`.
  - The zone is needed even for trips within Brazil. The country spans four offsets (UTC−2 to UTC−5), and the server does not run in Brasília time. Without the zone, an appointment at 22:00 in São Paulo would fall on the next day.
- **Empty values in an edit**: a detail sent empty, made only of whitespace or null is refused as missing, never read as "keep the saved value".
- **An edit that changes nothing** (no details, or the values already saved): the trip is returned as it is, and its "last changed" moment does not move.
- **Editing only one of the dates**: the rule "end not before start" is checked against the trip as it would be after the edit, combining the new date with the one already saved.
- **Changing the time zone or the dates of a trip**: allowed in this feature, which has no appointments yet. The calendar dates of the trip never move when its time zone changes. Once appointments exist (#4), a trip that has appointments cannot change its time zone, and its dates cannot shrink to leave an appointment out. That feature adds this rule to FR-010.
- **Trips that overlap in time, or share the same name**: allowed. The "trip in progress" that the "Today" screen (#5) shows is the one selected in the app, not one deduced from dates.
- **Ordering ties**: trips that start on the same day are ordered by end date, then by name, then by registration moment, so the order is always the same.
- **Past trips**: kept and listed like any other. Nothing expires.
- **Unknown details sent with a trip** (any field other than the five above): the request is refused, with the unknown field named in Portuguese, and nothing is saved.
- **Several problems in one request**: every problem with the details is reported in a single refusal. Checks that need the saved trip come after: "trip not found" first, then "end before start".
- **Two family members editing the same trip at the same time**: the last change saved wins. The rule "end not before start" still holds: if one edit moves the start and another moves the end so that the trip would end before it starts, the edit that would break the rule is refused with `TRIP-002`.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Only logged-in family members can register, list, open, edit or delete trips. A request without a valid session is refused with `AUTH-003` before any data is read or changed.
- **FR-002**: Every logged-in family member can see, edit and delete every trip, whoever registered it. There are no owners, roles or per-trip participants.
- **FR-003**: Registering a trip requires a name, a destination, a start date, an end date and the IANA time zone of the destination. All five are mandatory. A detail sent empty, made only of whitespace or null counts as missing.
- **FR-004**: Name and destination are one-line text of 1 to 100 characters, counted as Unicode characters (code points), after removing the whitespace around them.
- **FR-005**: Start and end dates are calendar dates (day, month, year, with no time of day), exchanged in the `YYYY-MM-DD` format, with years from 2000 to 2099. Dates in the past are accepted. Dates are kept exactly as entered: they never shift because of the server's or the phone's time zone.
- **FR-006**: The end date is never before the start date, including when two edits of the same trip arrive at the same time. A trip can start and end on the same day.
- **FR-007**: The time zone must be one of the 16 IANA zones of Brazil listed in the edge cases.
  - It is checked whenever it is set, on registration and on edit.
  - Any combination of upper and lower case is accepted, and the time zone is saved and returned spelled as in the IANA database.
  - Aliases, offsets, abbreviations and zones of other countries are refused.
- **FR-008**: The trip list contains every registered trip, in this order:
  1. by start date, from the earliest to the latest;
  2. then by end date;
  3. then by name, in Portuguese alphabetical order, ignoring case and accents;
  4. then by registration moment, from the earliest.
- **FR-009**: Opening a trip by its identifier returns its name, destination, start date, end date and time zone.
- **FR-010**: Editing a trip changes only the details sent and keeps the rest.
  - FR-003 to FR-007 apply to the trip as it would be after the edit, and a refused edit changes nothing.
  - An edit with no details, or with the values already saved, returns the trip unchanged.
  - The "last changed" moment moves only when at least one detail actually changes.
- **FR-011**: Deleting a trip removes it and everything that belongs to it, now or in later features (such as its appointments). Nothing of the trip remains and deletion cannot be undone.
- **FR-012**: Opening, editing or deleting an identifier that does not refer to an existing trip, malformed identifiers included, is refused with `TRIP-001`.
- **FR-013**: A request that carries any detail beyond those listed for trips is refused, and nothing is saved.
- **FR-014**: Every refusal comes from the error catalog, with a stable identifier and a message in Brazilian Portuguese that tells the family member what to fix (see Refusals below). They come in this order:
  1. every problem with the details sent, all in one refusal;
  2. "trip not found";
  3. "end before start".
- **FR-015**: Every answer that returns a trip includes its time zone together with its dates.
- **FR-016**: Each trip records when it was registered and when it was last changed. These are returned for display only and never restrict access.
- **FR-017**: The session refusal and the invalid-details refusal apply to the whole API, the login endpoints included. No refusal reaches the app with an unknown identifier or with text in English.

### Refusals

| Refusal                                         | Identifier | Message (pt-BR)                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No session, or an invalid or expired one        | `AUTH-003` | "Sessão inválida. Entre de novo."                                                                                                                                                                                                                                                                                                              |
| One or more details missing, invalid or unknown | `VAL-001`  | One message per problem, all listed together. For example: "Informe o nome da viagem.", "O nome pode ter até 100 caracteres.", "Data de início inválida. Use o formato AAAA-MM-DD.", "A data de fim deve estar entre 2000 e 2099.", "Fuso horário inválido. Use um fuso do Brasil, como America/Sao_Paulo.", "O campo cidade não é permitido." |
| The trip does not exist                         | `TRIP-001` | "Viagem não encontrada."                                                                                                                                                                                                                                                                                                                       |
| The end date is before the start date           | `TRIP-002` | "A data de fim não pode ser antes da data de início."                                                                                                                                                                                                                                                                                          |

`AUTH-003` already exists in the login's error catalog with this message. This feature extends it to every session failure.

### Key Entities

- **Trip**: a journey the family plans and follows. It has a name, a destination, a start date, an end date (calendar dates in the destination's time zone), the IANA time zone of the destination, and when it was registered and last changed. It is shared by the whole family. It will own the appointments of the next feature (#4), which are deleted with it.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A family member registers a complete trip in a single submission, and it appears in every family member's list right after.
- **SC-002**: 100% of attempts with an end date before the start date, an invalid time zone, a date outside 2000–2099, a missing, empty or null detail, or an unknown detail are refused. Nothing is saved, and every problem is named in Portuguese.
- **SC-003**: The trip list comes in the same order every time for the same trips, ties included.
- **SC-004**: After a trip is deleted, no family member can find it or anything that belonged to it, in the list or by its identifier.
- **SC-005**: A trip's dates read the same for every family member, whatever the time zone their phone is in or the trip's destination is in.
- **SC-006**: With up to 50 trips registered, the list appears in under 2 seconds on a typical mobile connection.
- **SC-007**: No refusal from the API carries an unknown identifier or a message in English: every one comes from the catalog above.

## Assumptions

- **Audience**: the users are the family members on the allow list, already able to log in with the existing login. No new access rules are needed.
- **Order of the list**: chronological, from the earliest start date. With a handful of trips, the list is not split into pages or filtered.
- **No authorship**: who registered or last changed a trip is not recorded. The constitution allows it for display, but nothing in this feature needs it.
- **Confirmation lives in the app**: deleting a trip is immediate and permanent. The app asks the family member to confirm before sending the request.
- **The "Today" screen picks the trip in the app**: since trips may overlap, the trip in progress is the one the family member selected, not one deduced from dates.
- **Time zone and date changes once appointments exist**: decided now so the appointments feature (#4) can plan its schema. A trip with appointments will not change its time zone or shrink its dates past an appointment.
- **Limits**: 100 characters for name and destination, and years from 2000 to 2099. Both are defaults chosen for titles on a phone screen and for catching typos.
- **Trips in Brazil only**: decided in the plan review on 2026-12-05.
  - The accepted zones are Brazil's 16 IANA zones (IANA release 2025b).
  - A trip abroad, or a change in Brazil's zones, needs this list changed in code. That is a deliberate change, with no migration.
- **App-wide refusals**: giving every session failure and every invalid-details refusal an identifier and a Portuguese message also changes those answers on the login endpoints. That is compatible now, because no APK is installed yet. After 2026-12-15 it would break the app's contract (Principle V).
- **Schema decisions are frozen with the migration**: from 2026-12-13 no migration runs against production (Principle III).
  - The trips table, and the decisions it carries, have to be final when its migration reaches production: the 100-character limit, the year window, no authorship, permanent deletion and the "end not before start" guarantee.
  - When to apply it in production is the owner's call.
- **Out of scope**: trips abroad, appointments (#4), the "Today" screen (#5), the day's PDF (#6), the AI chat, search, archiving, sharing outside the family, and recording who created a trip.
- **Dependency**: the database schema from the initial migration (#2), already merged.
