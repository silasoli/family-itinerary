# Data Model: AI Trip Chat (questions)

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Research**: [research.md](./research.md)

Nothing here is stored. There is no entity, table or migration. This file describes what a request carries, what the API sends to the AI, what it answers, the fixed text, the error and the configuration.

## The request

`POST /trips/:id/chat`, body `ChatRequestDto`:

| Field     | Type   | Rules                                                                                                                                                   |
| --------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `message` | string | Required. Trimmed. 1 to 500 characters (code points) after trimming. Line breaks allowed. A missing, empty, whitespace-only or longer one is `VAL-001`. |

Any other field is refused by the global pipe (`forbidNonWhitelisted`), with the usual "O campo X não é permitido." (`VAL-001`). The `:id` is the trip; a malformed or unknown one is `TRIP-001`.

`VAL-001` messages (new):

- "Escreva uma mensagem." (missing, empty, whitespace only, or not a text)
- "A mensagem pode ter até 500 caracteres."

## The trip context, built once per request

`tripContext(trip, appointments, now)` (pure, `src/chat/context.ts`), with `now = localAt(clock.now(), trip.timeZone)` from one `Clock` call. `TripContext`:

| Field             | Content                                                                              | Example (spec's example trip, now 2026-12-19T15:00)                       |
| ----------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `trip`            | `name`, `destination`, `startDate`, `endDate`, `timeZone`                            | "Férias de dezembro", "Salvador", 2026-12-17, 2027-01-03, `America/Bahia` |
| `state`           | `tripState(trip, today)`: `upcoming`, `in_progress` or `ended`                       | `in_progress`                                                             |
| `today`           | `date`, `weekday` (pt-BR, `WEEKDAYS`), `time`                                        | `2026-12-19`, "sábado", `15:00`                                           |
| `calendar`        | every trip day, in order: `date`, `weekday`, and `mark` (`hoje`, `amanhã` or absent) | `{ date: "2026-12-19", weekday: "sábado", mark: "hoje" }`, … (18 days)    |
| `appointments`    | `ContextAppointment[]`, sorted by start, then end, then title                        | 5 items                                                                   |
| `nextAppointment` | the `number` of the first appointment whose start is at or after now, or `null`      | `3` (the dinner)                                                          |

`TripContext` also holds `timeToLeave`: the start of the next appointment (`{ date, weekday, time }`) when its title begins with "Sair" or "Saída", in any case, "nenhum outro compromisso" when there is no next appointment, and "não registrada" in every other case, so the AI never takes the start of a flight for the time to leave.

`ContextAppointment`:

| Field         | Content                                                                                     | Example                                |
| ------------- | ------------------------------------------------------------------------------------------- | -------------------------------------- |
| `number`      | its position in the list, from 1: how the AI names an appointment, since ids never reach it | `3`                                    |
| `type`        | `TYPE_LABELS[type]`                                                                         | "Refeição ou passeio"                  |
| `title`       | as saved                                                                                    | "Jantar no Restaurante Amado"          |
| `start`       | `{ date, weekday, time }`                                                                   | `{ "2026-12-20", "domingo", "20:00" }` |
| `end`         | idem                                                                                        | `{ "2026-12-20", "domingo", "21:00" }` |
| `place`       | only when it has one                                                                        | "Restaurante Amado"                    |
| `address`     | idem                                                                                        |                                        |
| `bookingCode` | idem                                                                                        |                                        |
| `notes`       | idem                                                                                        |                                        |
| `link`        | idem                                                                                        |                                        |

Never in the context: `id`, `tripId`, `createdAt`, `updatedAt`, any email, other trips (spec, "What the AI receives"). The functions take `Pick`s of `Trip` and `Appointment` without those fields, so the compiler keeps them out.

`tomorrow` is `nextDay(today.date)`; a mark is set only on a calendar day, so before or after the trip no day is marked.

`forecast` (added 2026-12-16, R13): the days `ForecastService.read` gives, or "indisponível" when it gives `null`.

## The forecast, read once per request

`ForecastService.read(trip, today)` (`src/chat/services/forecast.service.ts`, contracts/forecast.md) returns `ForecastDay[]` or `null`, and never throws:

| Field               | Content                                        | Example      |
| ------------------- | ---------------------------------------------- | ------------ |
| `date`              | a day of the trip, from today to 15 days ahead | `2026-12-20` |
| `minCelsius`        | the day's lowest temperature, rounded          | `25`         |
| `maxCelsius`        | the day's highest temperature, rounded         | `31`         |
| `rainChancePercent` | the day's highest chance of rain               | `35`         |

`null` when no day of the trip is within reach, the destination is not found, or the service fails.

## The input sent to the AI

`chatInput(context, question)` (pure, `src/chat/prompt.ts`) returns two messages for the Responses API `input`:

| Role     | Content                                                                                                                                                   |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `system` | the instructions of research R5, in English                                                                                                               |
| `user`   | `<trip_data>\n{JSON of the context}\n</trip_data>\n<question>\n{JSON string of the question}\n</question>`, every `<` inside the JSON written as `\u003c` |

## The call

`AiClient.ask(input)` (contracts/ai-provider.md): one `responses.create`, then:

| Provider result                                                                              | `ask` returns                                                         |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `status: "completed"`, JSON with a non-blank `answer`                                        | `{ answer, directionsTo, usesForecast, searchFor }`, `answer` trimmed |
| `status: "incomplete"`, blank `output_text`, a blank `answer`, or text that is not that JSON | `null`                                                                |
| any failure of research R7                                                                   | throws `CHAT_ERRORS.UNAVAILABLE`                                      |

It also reports, for the log line, the model, the tokens and the outcome (research R8).

## The search

Pure functions of `src/chat/search.ts`, used only when `searchFor` is not `null`:

| Function                            | Rule                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `allowedSearch(text, appointments)` | `false` when the text is blank, or holds the `bookingCode` of an appointment, both compared without case, accents, spaces or punctuation; `true` otherwise. A field may hold several ("ABC123 / DEF456"): each piece with a digit, or of six capital letters, is looked for too. A code under 4 characters is not: "12" would match any date |
| `searchInput(text, trip, now)`      | two messages: the search's instructions, and the destination, the date, weekday and time there and the text inside `<search>`, escaped as in `chatInput`. Nothing else of the trip                                                                                                                                                           |
| `plainAnswer(text)`                 | removes each source link, named after its site, and its brackets; turns a link named after a place into its name; removes bare addresses, the marks of bold, italics, headings and lists, and doubled spaces; then keeps at most 400 characters, up to the end of a sentence                                                                 |

`AiClient.search(input)` makes the second call (contracts/ai-provider.md, "The search") and returns the text, or `null` when the answer is blank or was cut.

## The answer

`ChatAnswerDto`, HTTP 200, `Cache-Control: no-store`:

| Field           | Type             | Rules                                                                                                                                                                                                                                                                                             |
| --------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `answer`        | string           | the first call's text, then a space and `FORECAST_CREDIT` when `usesForecast` is true, there is a forecast and the text holds a percentage or a temperature; or the searched text, then a space and `SEARCH_WARNING`; or `TEXTS.NOT_UNDERSTOOD` when a call gives `null` or the search is refused |
| `directionsUrl` | string or `null` | `directionsUrl(trip, appointment)` of the appointment that `directionsTo` names; `null` when it names none, a number not in the list, when `ask` gives `null`, or when it searched                                                                                                                |

## The directions link

`directionsUrl(trip, appointment)` (pure, `src/chat/directions.ts`):

| Step  | Rule                                                                                                                                                                          |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| where | `address`, or else `place`; with neither, `null`                                                                                                                              |
| city  | `, {trip.destination}` at the end, unless the type is `transport` or the text already holds the destination (compared without case or accents)                                |
| link  | `https://www.google.com/maps/dir/?api=1&destination={where}&travelmode=driving`, encoded with `URLSearchParams`; no `origin`, so Google Maps starts from the phone's location |

Example: `https://www.google.com/maps/dir/?api=1&destination=Terminal+N%C3%A1utico%2C+Salvador&travelmode=driving`.

## Fixed text

`src/chat/constants/chat.texts.ts`. End-user text, in Brazilian Portuguese (CLAUDE.md).

| Name              | Text                                                                                                 | Spec   |
| ----------------- | ---------------------------------------------------------------------------------------------------- | ------ |
| `NOT_UNDERSTOOD`  | "Não consegui entender a pergunta. Tente perguntar de outro jeito, por exemplo: o que temos amanhã?" | FR-008 |
| `FORECAST_CREDIT` | "Previsão: Open-Meteo."                                                                              | FR-023 |
| `SEARCH_WARNING`  | "Encontrei na internet. Confira antes de ir."                                                        | FR-024 |

The app's own texts (the opening message, "Pensando…", "Sem internet agora…", "Tentar de novo") live in the app (spec, FR-014 to FR-019).

## Errors

`src/chat/constants/chat.errors.ts`, `CHAT_ERRORS`:

| Key           | Exception                           | Id         | Message                                                      |
| ------------- | ----------------------------------- | ---------- | ------------------------------------------------------------ |
| `UNAVAILABLE` | `ServiceUnavailableException` (503) | `CHAT-001` | "Não consegui responder agora. Tente de novo daqui a pouco." |

Reused as they are: `AUTH-003`, `REQ-001`, `VAL-001` (`COMMON_ERRORS.INVALID_FIELDS`), `TRIP-001`.

## Configuration

| Variable         | Default        | Read by                     | Boot check         |
| ---------------- | -------------- | --------------------------- | ------------------ |
| `OPENAI_API_KEY` | none           | the `OPENAI_CLIENT` factory | warning when empty |
| `OPENAI_MODEL`   | `gpt-4.1-mini` | `AiClient`                  | none               |
