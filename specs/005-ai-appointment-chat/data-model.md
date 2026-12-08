# Data Model: AI Appointment Chat

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Research**: [research.md](./research.md)

Nothing here is stored. There is no entity, table or migration (research R12). This file describes what a request carries, what the AI answers, how the API turns it into a proposal, and the fixed texts.

## The request

`POST /trips/:id/chat`, body `ChatRequestDto`:

| Field     | Type   | Rules                                                                                                                                                   |
| --------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `message` | string | Required. Trimmed. 1 to 500 characters (code points) after trimming. Line breaks allowed. A missing, empty, whitespace-only or longer one is `VAL-001`. |

Any other field is refused by the global pipe (`forbidNonWhitelisted`), with the usual "O campo X não é permitido." (`VAL-001`). The `:id` is the trip; a malformed or unknown one is `TRIP-001`.

`VAL-001` messages (new):

- "Escreva uma mensagem." (missing, empty, whitespace only, or not a text)
- "A mensagem pode ter até 500 caracteres."

## The context, read once per request

`ChatContext`, built by `ChatService` and passed to `chatPrompt`, `resolveDay`, `resolveEndDay` and `buildProposal`:

| Field       | From                                                       | Example (spec's example trip)                                               |
| ----------- | ---------------------------------------------------------- | --------------------------------------------------------------------------- |
| `trip`      | `TripsService.findOne(id)`: name, destination, dates, zone | "Férias de dezembro", "Salvador", 2026-12-17 to 2027-01-03, `America/Bahia` |
| `now`       | `localAt(clock.now(), trip.timeZone)`, one `Clock` call    | `2026-12-19T15:00`                                                          |
| `today`     | the date of `now`                                          | `2026-12-19`                                                                |
| `weekday`   | `today`'s weekday, 0 = domingo to 6 = sábado               | 6                                                                           |
| `started`   | `today >= trip.startDate`                                  | true                                                                        |
| `reference` | `today` when started, else `trip.startDate`                | `2026-12-19`                                                                |

## The reading: what the AI answers

One JSON object, under a strict schema (research R3). Every property is present; `null` means "the message does not say".

| Property      | Type                                                                  | Meaning                                                                     |
| ------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `intent`      | `"new_appointment"` or `"other"`                                      | `other`: anything that is not exactly one new appointment (FR-008)          |
| `type`        | `"transport"`, `"lodging"`, `"meal_or_tour"`, `"free_time"` or `null` | the appointment type codes of feature #4                                    |
| `title`       | string or `null`                                                      | in Portuguese, as the family would write it, one line, up to 100 characters |
| `start`       | `Moment`                                                              | the start, as said                                                          |
| `end`         | `Moment`                                                              | the end, as said                                                            |
| `place`       | string or `null`                                                      | only when the message says it                                               |
| `address`     | string or `null`                                                      | idem                                                                        |
| `bookingCode` | string or `null`                                                      | idem                                                                        |
| `notes`       | string or `null`                                                      | idem                                                                        |
| `link`        | string or `null`                                                      | idem                                                                        |

`Moment`:

| Property | Type             | Meaning                                                      |
| -------- | ---------------- | ------------------------------------------------------------ |
| `day`    | `DaySaid`        | the day, as said                                             |
| `time`   | string or `null` | `HH:MM`, 24-hour clock: "20h" is `20:00`, "meio-dia" `12:00` |

`DaySaid`:

| Property     | Type                                                              | Used when `kind` is                              |
| ------------ | ----------------------------------------------------------------- | ------------------------------------------------ |
| `kind`       | `"date"`, `"relative"`, `"weekday"`, `"day_of_month"` or `"none"` | always                                           |
| `date`       | string or `null`, `YYYY-MM-DD`                                    | `date`: a full date with its year                |
| `offset`     | integer or `null`, 0 to 2                                         | `relative`: hoje 0, amanhã 1, depois de amanhã 2 |
| `weekday`    | integer or `null`, 0 (domingo) to 6 (sábado)                      | `weekday`                                        |
| `dayOfMonth` | integer or `null`, 1 to 31                                        | `day_of_month`                                   |
| `month`      | integer or `null`, 1 to 12                                        | `day_of_month`, when said ("10 de janeiro")      |

`parseReading(content)` (pure) returns the reading or `null` when it is unusable (FR-011a):

- the content is not JSON, or an object misses a property or has another;
- a closed value is outside its list;
- `time` is not `HH:MM` between `00:00` and `23:59`;
- a `DaySaid` lacks the values its `kind` needs, or has a value out of range, or `date` is not a real calendar date from 2000 to 2099;
- a text is not a string. Texts are trimmed; an empty one counts as `null`.

## From the reading to an outcome

`buildProposal(reading, context)` (pure) returns one of:

- `{ kind: "message", text }`: one of the fixed texts below, with no proposal;
- `{ kind: "draft", draft }`: a draft proposal, with the fields of the request to add an appointment, still to be checked (R6).

Steps, in this order:

1. `intent` is `other` → `TEXTS.ONE_NEW_ONLY` (FR-008).
2. `type` or `title` is `null` → `TEXTS.MISSING_WHAT`.
3. `start.day.kind` is `none` → `TEXTS.MISSING_DAY`.
4. Not a lodging, and `start.time` is `null` → `TEXTS.MISSING_TIME`.
5. A lodging, and `end.day.kind` is `none` → `TEXTS.MISSING_LAST_DAY`.
6. Resolve the start day (`resolveDay`). It is `null` only for a `day_of_month` that no day of the trip matches → `TEXTS.outsideTrip(trip)`.
7. Times:
   - **lodging**: start at `start.time ?? "14:00"` on the start day; end at `end.time ?? "12:00"` on the end day (`resolveEndDay`; no matching trip day → `TEXTS.outsideTrip(trip)`);
   - **not a lodging, with an end time**: the end is on the end day when said (`resolveEndDay`; no matching trip day → `TEXTS.outsideTrip(trip)`), else on the start day, or on the next day when it is not after the start;
   - **not a lodging, no end time**: one hour after the start, capped at `nextDay(trip.endDate)T00:00`; an end day said alone is ignored.
8. The draft: `type`, `title`, `start`, `end` as `YYYY-MM-DDTHH:MM`, and the five details, `null` ones left out.

`resolveDay(day, context)` (pure):

| `kind`         | Result                                                                                                                                 | Example, today 2026-12-19 (started)           | Example, today 2026-12-07 (not started) |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | --------------------------------------- |
| `relative`     | `today + offset`                                                                                                                       | "amanhã" → 2026-12-20                         | "amanhã" → 2026-12-08 (outside)         |
| `weekday`      | started: the first such weekday after `today`; not started: the first from `trip.startDate`, that day included                         | "sábado" → 2026-12-26; "segunda" → 2026-12-21 | "sábado" → 2026-12-19                   |
| `day_of_month` | among the trip's days with that day (and month, when said): the first on or after `reference`, else the last before it; none → outside | "dia 3" → 2027-01-03; "dia 18" → 2026-12-18   | "dia 20" → 2026-12-20                   |
| `date`         | as said                                                                                                                                | "20/12/2026" → 2026-12-20                     | idem                                    |

`resolveEndDay(day, startDay, lodging, context)` (pure) resolves a day said for the end from the start's day, not from today:

| `kind`         | Result                                                                                                       | Example, start 2026-12-26 (a Saturday)                        |
| -------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| `relative`     | as `resolveDay`                                                                                              | "amanhã" → `today + 1`                                        |
| `weekday`      | the first such weekday from `startDay` on, that day included; for a lodging, the first one after `startDay`  | "segunda" → 2026-12-28; lodging "sábado" → 2027-01-02         |
| `day_of_month` | among the trip's days with that day (and month, when said): the first on or after `startDay`; none → outside | "dia 2" → 2027-01-02; "dia 20" → outside (none from 12-26 on) |
| `date`         | as said                                                                                                      | idem                                                          |

A resolved date outside the trip is not refused here: the times check (R6) gives the "outside the trip" text with the trip's dates, as for any other proposal.

## Checking the draft (R6)

`ChatService.check(draft, trip)` (reads only):

1. A `link` that starts with `www.` becomes `https://` + link.
2. `validate(plainToInstance(CreateAppointmentDto, draft))`:
   - an error on `place`, `address`, `bookingCode`, `notes` or `link`: that detail is dropped;
   - an error on `type`, `title`, `start` or `end`: `TEXTS.NOT_UNDERSTOOD`.
3. `appointmentTimesRefusal(trip, start, end)`: `APPT-003` → `TEXTS.outsideTrip(trip)`; `APPT-002` or `APPT-004` → `TEXTS.NOT_UNDERSTOOD`.
4. `crossingRefusal([{ start, end }], trip.timeZone, neighbors, …)`: a crossing → `TEXTS.OTHER_TRIP`.
5. Otherwise, the proposal.

## The answer

`ChatAnswerDto`, HTTP 200:

| Field      | Type                    | Rules                                                                                       |
| ---------- | ----------------------- | ------------------------------------------------------------------------------------------- |
| `message`  | string                  | one of the fixed texts below                                                                |
| `proposal` | `ProposalDto` or `null` | present only with `TEXTS.PROPOSAL_READY`                                                    |
| `timeZone` | string                  | the trip's IANA zone, as saved, as every answer with appointment times (feature #4, FR-014) |

`ProposalDto`: exactly the body of `POST /trips/:tripId/appointments` (feature #4), so the app can send it as is:

| Field         | Type   | Present                                                  |
| ------------- | ------ | -------------------------------------------------------- |
| `type`        | string | always                                                   |
| `title`       | string | always                                                   |
| `start`       | string | always, `YYYY-MM-DDTHH:MM`, the clock at the destination |
| `end`         | string | always, idem                                             |
| `place`       | string | only when it has one                                     |
| `address`     | string | idem                                                     |
| `bookingCode` | string | idem                                                     |
| `notes`       | string | idem                                                     |
| `link`        | string | idem                                                     |

## Fixed texts

`src/chat/constants/chat.texts.ts`. End-user texts, so in Brazilian Portuguese (CLAUDE.md).

| Name                | Text                                                                                                                     | Spec            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------- |
| `PROPOSAL_READY`    | "Confira o compromisso e toque em Salvar."                                                                               | FR-004          |
| `ONE_NEW_ONLY`      | "Eu só crio um compromisso novo de cada vez. Para ver, mudar ou apagar compromissos, use a tela da viagem."              | FR-008          |
| `MISSING_WHAT`      | "Faltou dizer o que é o compromisso. Escreva de novo, por exemplo: jantar amanhã às 20h no restaurante Amado."           | FR-010          |
| `MISSING_DAY`       | "Faltou o dia. Escreva o compromisso de novo, com o dia."                                                                | FR-010          |
| `MISSING_TIME`      | "Faltou a hora. Escreva o compromisso de novo, com a hora."                                                              | FR-010          |
| `MISSING_LAST_DAY`  | "Faltou o último dia da hospedagem. Escreva de novo, com o primeiro e o último dia."                                     | FR-010          |
| `outsideTrip(trip)` | "Esse dia fica fora da viagem, que vai de DD/MM/AAAA a DD/MM/AAAA. Escreva o compromisso de novo, com um dia da viagem." | FR-009          |
| `OTHER_TRIP`        | "Nesse horário já tem um compromisso de outra viagem. Escreva o compromisso de novo, com outro horário."                 | FR-009          |
| `NOT_UNDERSTOOD`    | "Não entendi direito. Escreva o compromisso de outro jeito, por exemplo: jantar amanhã às 20h no restaurante Amado."     | FR-009, FR-011a |

The app's own texts ("Pronto! O compromisso foi salvo.", "Sem internet agora…", the card's labels) live in the app (spec, FR-016 to FR-023).

## Errors

`src/chat/constants/chat.errors.ts`, `CHAT_ERRORS`:

| Key           | Exception                           | Id         | Message                                                                                            |
| ------------- | ----------------------------------- | ---------- | -------------------------------------------------------------------------------------------------- |
| `UNAVAILABLE` | `ServiceUnavailableException` (503) | `CHAT-001` | "Não consegui responder agora. Tente de novo daqui a pouco ou crie o compromisso pelo formulário." |

Reused as they are: `AUTH-003`, `REQ-001`, `VAL-001` (`COMMON_ERRORS.INVALID_FIELDS`), `TRIP-001`.

## Configuration

| Variable      | Default                          | Read by    | Boot check                        |
| ------------- | -------------------------------- | ---------- | --------------------------------- |
| `AI_API_KEY`  | none                             | `AiClient` | warning when empty                |
| `AI_MODEL`    | `openai/gpt-oss-120b`            | `AiClient` | none                              |
| `AI_BASE_URL` | `https://api.groq.com/openai/v1` | `AiClient` | warning when it is not `https://` |
