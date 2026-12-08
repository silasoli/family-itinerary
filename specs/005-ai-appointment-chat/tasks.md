---
description: 'Task list for the AI Appointment Chat feature (issue #28)'
---

# Tasks: AI Appointment Chat

**Input**: Design documents from `specs/005-ai-appointment-chat/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: required. CLAUDE.md asks for the tests to be written from the spec before the code, and Principle VIII asks for unit tests with no database and no LLM provider.

- Every test task comes before the code it covers, and its tests must fail first.
- A test that calls a function, method or DTO that does not exist yet fails at compile time. That is its first failure.
- No unit test calls Groq: `global.fetch` or `AiClient` is mocked. Only T022, the evaluation, calls the real provider, locally.

**Organization**: tasks are grouped by user story. Only User Story 1 is in this delivery, in production by 2026-12-12 (spec, clarifications). User Stories 2 and 3 are post-trip and have no task here.

**Before T020 and T022**: the owner has done the Groq setup of [contracts/ai-provider.md](./contracts/ai-provider.md), "Provider settings" (a free organization with no card, Zero Data Retention on, one key in `.env` as `AI_API_KEY`). No other task needs it.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story the task belongs to (US1)

## Path Conventions

A single NestJS project: `src/` and `tests/` at the repository root, as in [plan.md](./plan.md#project-structure).

---

## Phase 1: Setup

**Purpose**: the empty module and the function's duration, so later tasks have something to build on.

- [x] T001 Create an empty `ChatModule` in src/chat/chat.module.ts, add it to the `imports` of src/app.module.ts, and set `"maxDuration": 30` on `api/index.js` in vercel.json (research R8). `npm run build` and `npm run test:unit` stay green.

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: the configuration, the reading and its schema, the prompt, the catalog and fixed texts, the empty service, client and controller, and the test helpers.

**⚠️ CRITICAL**: no story work starts before this phase is done.

### Tests first

- [ ] T002 [P] Add tests to tests/unit/common/config/env.validation.unit.spec.ts for the variables of data-model.md "Configuration" (research R7, FR-013):
  - an empty or missing `AI_API_KEY` logs one warning and boot goes on (no error), as for `ALLOWED_EMAILS`;
  - an `AI_BASE_URL` that does not start with `https://` logs a warning; an unset one logs nothing;
  - `AI_MODEL` is not checked;
  - no warning or error message holds the key's value.
- [ ] T003 [P] Write tests in tests/unit/chat/reading.unit.spec.ts for `parseReading(content)` and `READING_SCHEMA` of src/chat/reading.ts (research R3, R4):
  - a valid reading of every shape parses: data-model.md `Reading.intent` both values, `Reading.type` every code and `null`, `Reading.title`, `Moment.time`, every `DaySaid.kind` with the values it needs (`DaySaid.date`, `DaySaid.offset`, `DaySaid.weekday`, `DaySaid.dayOfMonth`, `DaySaid.month`), and the five details (`Reading.place`, `Reading.address`, `Reading.bookingCode`, `Reading.notes`, `Reading.link`);
  - texts are trimmed, and an empty one becomes `null`;
  - `null` is returned for: content that is not JSON; a missing or extra property at any level; a value outside its list; `Moment.time` "24:00", "8:00", "20h" or "20:00:00"; a `DaySaid` missing the value its kind needs; `DaySaid.offset` 3, `DaySaid.weekday` 7, `DaySaid.dayOfMonth` 0 or 32, `DaySaid.month` 13; `DaySaid.date` "2027-02-30", "1999-12-31" or "2100-01-01"; a text that is a number;
  - `READING_SCHEMA` follows Groq's strict rules: walking it, every object has `additionalProperties: false` and lists every property in `required`, and no node uses `pattern`, `minimum`, `maximum`, `minLength` or `maxLength`.
- [ ] T004 [P] Write tests in tests/unit/chat/prompt.unit.spec.ts for `chatPrompt(context)` of src/chat/prompt.ts (research R10, spec "What the AI never receives"), with the spec's example trip and now `2026-12-19T15:00`:
  - it holds the trip's name, destination, first and last day, time zone, and today's date, weekday and time at the destination;
  - it names the four type codes, the five `DaySaid.kind` values, the weekday numbering (0 = domingo), and the 100-character title limit;
  - built from a full `Trip` row, it holds no id, `createdAt` or `updatedAt`, and no "@".

### Implementation

- [ ] T005 [P] Implement the warnings of T002 in src/common/config/env.validation.ts, so that T002 passes, for data-model.md `Configuration.AI_API_KEY` (a warning when empty) and `Configuration.AI_BASE_URL` (a warning when not `https://`). Document both, and data-model.md `Configuration.AI_MODEL`, with their defaults, in a new "AI" section of .env.example.
- [ ] T006 [P] Implement src/chat/reading.ts so that T003 passes: the types, `READING_SCHEMA` and `parseReading` for data-model.md `Reading.intent`, `Reading.type`, `Reading.title`, `Reading.start`, `Reading.end`, `Reading.place`, `Reading.address`, `Reading.bookingCode`, `Reading.notes`, `Reading.link`, `Moment.day`, `Moment.time`, `DaySaid.kind`, `DaySaid.date`, `DaySaid.offset`, `DaySaid.weekday`, `DaySaid.dayOfMonth` and `DaySaid.month`. A comment says why formats and ranges are checked in code and not in the schema (research R3).
- [ ] T007 [P] Implement `chatPrompt(context)` in src/chat/prompt.ts so that T004 passes, with the content of research R10, in English. It reads data-model.md `ChatContext.trip` (only the fields it needs, a `Pick` of `Trip`, so no id can reach it), `ChatContext.now`, `ChatContext.today` and `ChatContext.weekday`.
- [ ] T008 [P] Create src/chat/constants/chat.errors.ts with `CHAT_ERRORS.UNAVAILABLE` (`CHAT-001`, `ServiceUnavailableException`, the message of contracts/errors.md), and src/chat/constants/chat.texts.ts with the nine fixed texts of data-model.md "Fixed texts", `outsideTrip(trip)` writing the trip's dates as DD/MM/AAAA. Add `CHAT_THROTTLE = { default: { ttl: 60_000, limit: 10 } }` to src/common/constants/throttler.options.ts.
- [ ] T009 Create the empty `AiClient` in src/chat/services/ai-client.service.ts (injects `ConfigService`), `ChatService` in src/chat/services/chat.service.ts (injects `TripsService`, `AppointmentsService`, `AiClient` and `Clock`), and `ChatController` in src/chat/controllers/chat.controller.ts with no route yet (`@Controller('trips')`, `@UseGuards(AuthJwtGuard)`, `@ApiTags('Trips')`, `@ApiBearerAuth()`, `@ApiUnauthorizedResponse`). Wire them in src/chat/chat.module.ts, with `TripsModule` and `AppointmentsModule` in `imports` and `ChatService`, `AiClient` and `Clock` as providers (depends on T001).
- [ ] T010 Create the test helpers in tests/unit/chat/helpers/ (depends on T006 and T009). They are not test files: jest only runs `*.unit.spec.ts`.
  - **chat-fixtures.ts**: `exampleTrip()` (the spec's trip, built with the existing `aTrip`), `aReading(overrides)` and `aDay(kind, values)` builders for valid readings, and `neighborAppointment(...)` for the cross-trip rule.
  - **chat-test-app.ts**: a Nest app with `configureApp()`, the real `ChatController`, `AuthJwtGuard`, `AuthJwtStrategy` with the test `JWT_SECRET`, `ThrottlerModule.forRoot(THROTTLER_OPTIONS)` with `ThrottlerGuard` as `APP_GUARD` (as src/app.module.ts), and a mocked `ChatService`. It reuses `tokens` from tests/unit/trips/helpers/trips-test-app.ts.

**Checkpoint**: T002 to T004 pass, and `npm run test:unit` is green.

---

## Phase 3: User Story 1 - Create an appointment by message, with confirmation (Priority: P1) 🎯 MVP

**Goal**: `POST /trips/:id/chat` answers, for one message, a proposal with exactly the body of the request to add an appointment, or one fixed message, and never writes anything.

**Independent Test**: with the example trip, `POST /trips/{id}/chat` with "jantar dia 20 às 20h no restaurante Amado" answers `200` with the dinner's proposal from `2026-12-20T20:00` to `2026-12-20T21:00`; nothing is saved until that proposal is sent to `POST /trips/{id}/appointments` (quickstart.md, step 2).

The app's side of the story (the card, "Salvar", "Mudar algo", "Cancelar", "Tentar de novo", "Abrir formulário", the sizes: FR-016 to FR-023) is built in the Expo app, outside this repository.

### Tests for User Story 1 (write first, see them fail)

- [ ] T011 [P] [US1] Write tests in tests/unit/chat/proposal.unit.spec.ts for `resolveDay(day, context)`, `resolveEndDay(day, startDay, lodging, context)` and `buildProposal(reading, context)` of src/chat/proposal.ts (research R5, data-model.md "From the reading to an outcome"), with the spec's example trip, now `2026-12-19T15:00` unless said, and `process.env.TZ` set to `Pacific/Kiritimati` for the suite and restored afterwards:
  - **resolveDay**, every row of the data-model table: "amanhã" → 2026-12-20; "sábado" → 2026-12-26 (today excluded) and "segunda" → 2026-12-21; on 2026-12-07, "sábado" → 2026-12-19, and on 2026-12-17, a Thursday, "quinta" → 2026-12-24 (the trip has started, today excluded); "dia 3" → 2027-01-03, "dia 18" → 2026-12-18 (the last before), "dia 20" with month 12 → 2026-12-20; "dia 10" with month 1 → `null`; a `date` as said.
  - **resolveEndDay**, every row of its data-model table, with the start on 2026-12-26, a Saturday: "segunda" → 2026-12-28; "sábado" → 2026-12-26, or 2027-01-02 for a lodging; "dia 2" → 2027-01-02; "dia 20" → `null` (no trip day with that number from the start on); "amanhã" and a `date` as `resolveDay`. Through `buildProposal`: "pousada de sábado a segunda" on 2026-12-19 → lodging `2026-12-26T14:00` to `2026-12-28T12:00`.
  - **Order of what is missing** (FR-008, FR-010): `Reading.intent` `other` → `ONE_NEW_ONLY` even with every field filled; no `Reading.type` or no `Reading.title` → `MISSING_WHAT`; no start day → `MISSING_DAY`; no start time, not a lodging → `MISSING_TIME` (scenario 16); a lodging with no end day → `MISSING_LAST_DAY` (scenario 17); each one only when the ones before it are present.
  - **Drafts**: scenario 1 → `meal_or_tour`, "Jantar no Restaurante Amado", `2026-12-20T20:00` to `2026-12-20T21:00`, place, no other detail; scenario 4 → `2026-12-21T09:00` to `2026-12-21T13:00` with the booking code; scenario 5 → lodging `2026-12-28T14:00` to `2026-12-30T12:00`; "check-in dia 28 às 15h, saída dia 30" → `2026-12-28T15:00` to `2026-12-30T12:00`; scenario 6 → `2027-01-03T15:00` to `2027-01-03T16:00`; scenario 7 (now 2026-12-07) → `2026-12-19T20:00`.
  - **End rules** (spec, "Reading dates and times"): "das 22h à 1h" → the end on the next day at 01:00; an end time equal to the start → the next day; no end time at `2027-01-03T23:30` → capped at `2027-01-04T00:00`; an end day with no end time, not a lodging → one hour after the start.
  - **Outside**: a start `day_of_month` no trip day matches → `outsideTrip(trip)` with "17/12/2026 a 03/01/2027" (scenario 18); the same for an end day no trip day matches, both for a lodging ("pousada do dia 28 ao dia 10") and for an appointment that is not one, with an end time ("passeio dia 28 às 9h até dia 10 às 13h"); "amanhã" on 2026-12-07 → a draft on 2026-12-08, left to the times check.
- [ ] T012 [P] [US1] Write tests in tests/unit/chat/services/ai-client.service.unit.spec.ts for `AiClient.read(message, context)` (contracts/ai-provider.md, research R2, R9), with `global.fetch` mocked and `ConfigService` stubbed:
  - **Request**: one `POST` to `https://api.groq.com/openai/v1/chat/completions` by default, or to `AI_BASE_URL` + `/chat/completions`; `Authorization: Bearer <key>`; the body of the contract: `model` (`openai/gpt-oss-120b` by default, `AI_MODEL` when set), the system message equal to `chatPrompt(context)`, the user message equal to the family's text, `response_format` with `READING_SCHEMA` and `strict: true`, `reasoning_effort: "low"`, `include_reasoning: false`, `max_completion_tokens: 1024`; a `signal` is passed.
  - **Answers**: a valid content → the parsed reading; no `choices`, empty content, non-JSON content or an invalid reading → `null`.
  - **Failures**, every row of research R9: an empty key → `CHAT-001` and `fetch` not called; 429 (with `retry-after`), 498, 401, 403, 400, 500 and 503 → `CHAT-001`; a rejected `fetch` (network) and an `AbortSignal` timeout (`TimeoutError`) → `CHAT-001`; `fetch` is called once in every case (no retry).
  - **Logs** (FR-013): with `Logger.prototype.warn` spied, each failure logs one line, and no logged line holds the key, the message, the prompt or the answer's content.
- [ ] T013 [P] [US1] Write tests in tests/unit/chat/services/chat.service.unit.spec.ts for `ChatService.answer(tripId, message)` (research R6, R8, data-model.md "Checking the draft"), with `TripsService.findOne`, `AppointmentsService.findNeighborAppointments`, `AiClient.read` and `Clock` mocked, the example trip, and `process.env.TZ` set to `Pacific/Kiritimati`:
  - **Answers**: scenario 1 → data-model.md `ChatAnswerDto.message` `PROPOSAL_READY`, `ChatAnswerDto.proposal` with exactly the `ProposalDto` fields of the draft (absent details left out), `ChatAnswerDto.timeZone` `America/Bahia`; scenarios 16, 17, 19 → their fixed text and `proposal: null`; a `null` reading (scenario 20) → `NOT_UNDERSTOOD`.
  - **Checks**: a `ProposalDto.place` of 151 characters is dropped and the proposal shown; a `ProposalDto.link` "www.barco.com.br" becomes "https://www.barco.com.br"; a link "barco" is dropped; a `ProposalDto.title` of 101 characters → `NOT_UNDERSTOOD`; "amanhã" on 2026-12-07 → `outsideTrip(trip)` (APPT-003, scenario 18); a neighbor appointment that crosses → `OTHER_TRIP`, one that ends at the start → the proposal.
  - **Order** (FR-015): `TRIP-001` from `findOne` comes out as is, and neither the key check nor `AiClient.read` runs; `CHAT-001` from `AiClient.read` comes out as is (scenario 21).
  - **Clock** (FR-007): `Clock.now` is called once per answer; `2026-12-19T18:00:00Z` gives today `2026-12-19` and now `15:00` in the context passed to `AiClient.read`; the same answer with `process.env.TZ` at `Pacific/Pago_Pago` (scenario 8).
  - **Nothing written** (FR-006, SC-002): `AppointmentsService.create` and `update` are never called, and `ChatService` has no `DataSource` or repository among its dependencies.
- [ ] T014 [P] [US1] Write `POST /trips/:id/chat` tests in tests/unit/chat/controllers/chat.controller.unit.spec.ts with the T010 app (contracts/chat-api.md, contracts/errors.md):
  - **Success**: `200` (not `201`), `Cache-Control: no-store`, and the service's answer as the body; the service gets the trip id and the trimmed message. A malformed trip id, such as `abc`, reaches the service as is, with no `400`: `TripsService.findOne` turns it into `TRIP-001` (spec, "Which trip").
  - **Session**: no token, or an expired or wrongly signed one → `401 AUTH-003`, and the service is not called.
  - **Validation**, data-model.md `ChatRequestDto.message`: missing, `null`, `""`, `"   "` or a number → `400 VAL-001` "Escreva uma mensagem."; 501 characters → "A mensagem pode ter até 500 caracteres."; exactly 500 characters with accents and emoji (counted as code points) → `200`; a body with `historico` → "O campo historico não é permitido."; the service is not called on any of them.
  - **Limit** (FR-012, scenario 23): the 11th request within a minute gets `429 REQ-001` and the service is not called; the 11th without a token also gets `429` (the throttler runs first, FR-015).
  - **Pass-through**: `TRIP-001` and `CHAT-001` thrown by the service come out with their status, id and message.

### Implementation for User Story 1

- [ ] T015 [US1] Implement `resolveDay`, `resolveEndDay` and `buildProposal` in src/chat/proposal.ts, pure, with no Nest or I/O, so that T011 passes. They read data-model.md `ChatContext.trip`, `ChatContext.today`, `ChatContext.started` and `ChatContext.reference`, and the reading fields that T006 types. Reuse `nextDay` from src/appointments/local-time.ts. A comment says why the AI reports the day as said and the code resolves it (research R4).
- [ ] T016 [US1] Implement `AiClient.read` in src/chat/services/ai-client.service.ts so that T012 passes: one `fetch` with `AbortSignal.timeout(15_000)`, the body of contracts/ai-provider.md, `parseReading` on the content, and research R9's mapping to `CHAT_ERRORS.UNAVAILABLE` with its log lines. A comment says why there is no retry (FR-011, the shared quota).
- [ ] T017 [P] [US1] Create the DTOs:
  - src/chat/dto/chat-request.dto.ts: data-model.md `ChatRequestDto.message`, trimmed, with the two `VAL-001` messages of contracts/errors.md; the rules composed with `applyDecorators` in the order written (CLAUDE.md, the presence check first).
  - src/chat/dto/chat-answer.dto.ts: data-model.md `ChatAnswerDto.message`, `ChatAnswerDto.proposal`, `ChatAnswerDto.timeZone`, and `ProposalDto.type`, `ProposalDto.title`, `ProposalDto.start`, `ProposalDto.end`, `ProposalDto.place`, `ProposalDto.address`, `ProposalDto.bookingCode`, `ProposalDto.notes` and `ProposalDto.link`, with Swagger examples from contracts/chat-api.md.
- [ ] T018 [US1] Implement `ChatService.answer(tripId, message)` in src/chat/services/chat.service.ts so that T013 passes: `TripsService.findOne`; one `Clock` reading with `localAt`, from which it builds data-model.md `ChatContext.trip`, `ChatContext.now`, `ChatContext.today`, `ChatContext.weekday`, `ChatContext.started` and `ChatContext.reference`; `AiClient.read`; `buildProposal`; then the checks of data-model.md "Checking the draft", with `CreateAppointmentDto`, `appointmentTimesRefusal` and `crossingRefusal` reused as they are, read only, with no transaction or lock (research R6).
- [ ] T019 [US1] Add the route `POST /trips/:id/chat` to src/chat/controllers/chat.controller.ts so that T014 passes: `@HttpCode(200)`, `@Throttle(CHAT_THROTTLE)`, `@Header('Cache-Control', 'no-store')` with a comment on the booking codes, the `:id` as a plain string with no `ParseUUIDPipe` (as src/trips/controllers/trips.controller.ts, so a malformed id gives `TRIP-001`), and the Swagger operation, body, answer and one response per refusal of contracts/chat-api.md.
- [ ] T020 [US1] Check the story end to end: `npm run test:unit`, `npm run lint:check`, `npm run format:check` and `npm run build` are green; with the local API and a real key, quickstart.md steps 2 and 4 give the expected answers. Fix what they show.

### Evaluation of User Story 1 (local, never in CI)

- [ ] T021 [US1] Write the 20 messages of SC-001 in tests/eval/chat-messages.ts, each with the trip, the moment and the expected outcome (a draft's type, start and end, or a fixed text). They cover User Story 1's scenarios 1, 4 to 7, 16, 17 and 19, plus everyday phrasing: "20h", "8 da noite", "meio-dia", "depois de amanhã", "sexta", "de sábado a segunda", a booking code, an address, a link, a dictated sentence with no punctuation. Show the list to the owner, who may replace sentences with ones the parents would write.
- [ ] T022 [US1] Create jest.eval.config.js (`tests/eval/**/*.eval.spec.ts`, never matched by the unit config), the `test:eval` script in package.json, and tests/eval/chat.eval.spec.ts, which skips with a message when `AI_API_KEY` is empty, sends each message through the real `AiClient` and `buildProposal`, and prints each result, its time and the answer's token `usage`. Run it locally (needs the owner's Groq setup): at least 18 of 20 right (SC-001), 9 in 10 under 5 seconds (SC-003). If it misses, try `openai/gpt-oss-20b` or adjust the prompt, rerun, and record the model, score, times and tokens per request in research.md R1.

**Checkpoint**: User Story 1 works on its own: the endpoint answers proposals and fixed messages, writes nothing, and the evaluation passes.

---

## User Stories 2 and 3 (post-trip)

No task. They wait for the amendment of Principle III that sets the scope after the trip (spec, plan Open Items).

---

## Phase 4: Polish & Cross-Cutting Concerns

- [ ] T023 [P] Update CLAUDE.md and README.md (plan, "Notes for the PR"):
  - CLAUDE.md Commands: `npm run test:eval`, local only, with a real `AI_API_KEY`;
  - CLAUDE.md Pitfalls: unit tests never call the AI; `test:eval` does and spends the shared free quota;
  - CLAUDE.md Decisions: the AI chat calls Groq's free plan through its OpenAI-compatible API with `fetch`; the AI only reports a reading, and the API's pure functions decide dates, defaults and every text the family reads; a paid provider needs an amendment to Principle VII first;
  - README: the `chat` module, `POST /trips/:id/chat`, and the three variables.
- [ ] T024 Run the whole of quickstart.md locally (steps 1 to 6), including the log check of step 6, and fix what it shows. Remind the owner to set `AI_API_KEY` on Vercel (Production and Preview) before the merge.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none.
- **Foundational (Phase 2)**: after T001. T002 to T004 first; T005 to T008 each after its test; T009 after T001; T010 after T006 and T009.
- **User Story 1 (Phase 3)**: after Phase 2. Tests T011 to T014 first, then T015 (T011), T016 (T012), T017, T018 (T013, after T015 to T017), T019 (T014, after T017 and T018), T020. T021 can be written any time in the phase; T022 after T015, T016 and the owner's Groq setup.
- **Polish (Phase 4)**: after T022.

### Within User Story 1

- Tests before code, and failing first.
- Pure functions (T015) and the client (T016) before the service (T018), the service before the route (T019).
- One task, one commit (CLAUDE.md, `/next-task`).

### Parallel Opportunities

- T002, T003 and T004; then T005 to T008.
- T011 to T014 (four different test files).
- T017 alongside T015 and T016.
- T021 alongside the implementation tasks.

---

## Parallel Example: User Story 1

```text
# The four test files, together:
Task: "proposal.unit.spec.ts: resolveDay, resolveEndDay and buildProposal (T011)"
Task: "ai-client.service.unit.spec.ts: request, answers, failures, logs (T012)"
Task: "chat.service.unit.spec.ts: answers, checks, order, clock, nothing written (T013)"
Task: "chat.controller.unit.spec.ts: success, session, validation, limit (T014)"
```

---

## Implementation Strategy

### MVP: User Story 1, the whole delivery

1. Phase 1 and Phase 2: the module, the configuration, the reading, the prompt, the texts, the helpers.
2. Phase 3: the rules, the client, the service, the route; then the evaluation against the real Groq.
3. **Stop and validate**: quickstart.md, locally. The endpoint reaches production by 2026-12-12; the app's chat screen ships in the APK of 2026-12-15.

### After the trip

User Stories 2 and 3, once Principle III is amended: an optional `history` field for the conversation (User Story 2) and tailored replies (User Story 3), both additive to this contract.

---

## Notes

- [P] tasks touch different files and depend on no unfinished task.
- Each task ends with `npm run test:unit` green and one commit.
- Comments only for why, never what (CLAUDE.md).
- Text the family reads stays in Brazilian Portuguese; code, comments, logs and the prompt in English.
