# Research: AI Appointment Chat

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Date**: 2026-12-07

Every decision below serves User Story 1, the delivery. The facts about Groq and Vercel were read on their official pages on 2026-12-07 (sources at the end).

## R1. Provider and model: Groq's free plan, `openai/gpt-oss-120b`

**Decision**: call Groq's free plan with the model `openai/gpt-oss-120b`, `reasoning_effort: "low"` and `include_reasoning: false`. The model is read from configuration (`AI_MODEL`, R7), so `openai/gpt-oss-20b` can replace it without a code change.

**Rationale**:

- The owner chose Groq's free plan (spec, clarifications). It meets Principle VII with no amendment: no card to get a key, and its terms forbid training on inputs and outputs (Services Agreement 4.2). Zero Data Retention is turned on for the organization (Data Controls), so nothing is logged even for troubleshooting.
- `openai/gpt-oss-120b` and `openai/gpt-oss-20b` are the only production models on Groq with strict structured outputs (R3), and neither has a deprecation notice. Llama 3.x, Llama 4, Qwen3-32B and Kimi K2 are shut down.
- 120B reads Portuguese and relative dates better than 20B, at about 500 tokens per second, well within SC-003's 5 seconds for an answer of about 150 tokens. Both have the same free limits.
- `reasoning_effort: "low"` keeps the answer fast and the tokens few. The reasoning itself is not needed in the answer, so `include_reasoning: false`.
- The free limits are shared by the whole organization: 30 requests and 8,000 tokens per minute, 1,000 requests and 200,000 tokens per day. A request is estimated at 1,500 tokens (instructions, schema, message and answer), so about 5 requests a minute and 130 a day: more than the three family members will send. Over a limit, Groq answers 429, which becomes `CHAT-001`.

**Alternatives considered**:

- **`openai/gpt-oss-20b`**: twice as fast and half the tokens of reasoning, but weaker in Portuguese. It is the fallback if SC-001 passes with it too, or if 120B misses SC-003; switching is a change of `AI_MODEL`.
- **`qwen/qwen3.8-27b`**: has strict mode, but is a preview model, which Groq says not to use in production.
- **OpenAI's paid API (`gpt-4o-mini`, as in the owner's other backend)**: the documented alternative of the spec. It needs an amendment to Principle VII first. Because the client speaks the OpenAI-compatible API (R2), switching would be a change of `AI_BASE_URL`, `AI_MODEL` and `AI_API_KEY`, with no code change.

**To confirm before the first task**: the owner creates the organization and its key on console.groq.com and confirms that no card was asked for (no Groq page says it outright: the billing FAQ asks for a payment method only to upgrade), turns Zero Data Retention on, and checks the free limits on the organization's Limits page.

## R2. Client: Node's `fetch`, no SDK

**Decision**: one class, `AiClient`, sends one `POST {AI_BASE_URL}/chat/completions` with Node 22's global `fetch`, `AbortSignal.timeout(15_000)`, and no retry. It returns the reading (R4) or `null` when the answer cannot be used, and throws `CHAT-001` for every other failure.

**Rationale**:

- One request with a JSON body needs no dependency. The constitution asks every new runtime dependency to be justified, and none is needed here.
- No retry: FR-011 says nothing is retried in the background, and a retry after a 429 would only spend more of the shared quota.
- Unit tests mock `global.fetch` (or replace `AiClient` in the service tests), so no test calls the provider (Principle VIII).
- The class is a Nest provider, so `ChatService` tests replace it with a fake.

**Alternatives considered**:

- **The `openai` SDK**, as in the owner's other backend: typed answers, but a dependency for one request, default retries to turn off, and a module format to check against Jest's CommonJS runtime (the `pdfkit` 0.21 lesson in CLAUDE.md). Rejected.
- **A queue and a websocket**, as in the owner's other backend (BullMQ, gateway): forbidden by Principle VII (no queues, no websockets, work finishes within the request). Rejected.

## R3. Structured output: strict JSON Schema

**Decision**: the request asks for `response_format: { type: "json_schema", json_schema: { name: "appointment_reading", strict: true, schema } }`. The schema follows Groq's strict rules: every property listed in `required`, `additionalProperties: false` on every object, `null` through `["string", "null"]` or `anyOf`, and `enum` for closed values. No `pattern`, `minimum` or `maximum`: Groq does not say strict mode supports them, so formats and ranges are checked in code (R4).

**Rationale**:

- Strict mode "never errors or produces invalid JSON", so the answer always parses into the expected shape. A content that still does not parse, or breaks a rule checked in code, is the "unusable answer" of FR-011a.
- Structured outputs do not support streaming or tool use. The chat needs neither.
- The schema is flat (R4): no recursion, and nesting of one level only, to stay well within any limit Groq does not state.

**Alternatives considered**: JSON object mode, available on all models but "may not match your schema"; tool calling, which the owner's other backend uses, but which structured outputs exclude and which adds a second round. Both rejected.

## R4. What the AI reports: a reading, not dates

**Decision**: the AI turns the message into a **reading**: what the family said, with no date computed. The API turns the reading into a proposal with pure functions (R5). The reading's fields are in [data-model.md](./data-model.md), "Reading":

- `intent`: `new_appointment` or `other` (FR-008);
- `type` and `title`;
- for the start and the end, the day **as said** (`kind`: `date`, `relative`, `weekday`, `day_of_month` or `none`, with its values) and the time as `HH:MM` or `null`;
- the place, address, booking code, notes and link, each only when the message says it.

`parseReading` checks the JSON in code: closed values, `HH:MM` on a 24-hour clock, real dates, ranges (weekday 0–6, day 1–31, month 1–12, relative 0–2), texts as strings. Anything out of these rules makes the reading unusable (FR-011a).

**Rationale**:

- The owner decided that the rules of dates and defaults live in the code, with unit tests (spec, clarifications). If the AI computed the dates, "sábado" for a trip not started yet, or "dia 3" in a trip across two years, would be tested only by SC-001.
- The AI still does what only a language model does: tells a dinner from a flight, finds the place in the sentence, reads "20h", "8 da noite", "meio-dia" and "segunda" as values.
- An ambiguous time ("café amanhã às 8") is read by the AI as the likelier one (spec, edge cases), and the card shows it.

**Alternatives considered**: the AI returning the final `start` and `end`: simpler prompt, but the rules of the spec would depend on the model's arithmetic and could not be unit-tested. Rejected.

## R5. From reading to proposal: pure functions

**Decision**: `src/chat/proposal.ts` holds pure functions with no Nest and no I/O:

1. `resolveDay(day, context)`: a day as said becomes a date, by the rules of the spec's edge cases:
   - `relative`: today plus 0, 1 or 2 days;
   - `weekday`: the next one after today; for a trip not started yet (`today < trip.startDate`), the first one from the trip's first day, that day included;
   - `day_of_month`, with or without a month: among the trip's days with that number (and that month), the first one from the reference day on (today, or the trip's first day for a trip not started yet), or else the last one before it; none means "outside the trip";
   - `date`: as said.
2. `resolveEndDay(day, startDay, lodging, context)`: a day said for the end counts from the start's day, not from today, so "pousada de sábado a segunda" ends two days after it starts. A weekday is the first one from the start's day on, or after it for a lodging; a day of the month is the first trip day with that number from the start's day on, and none means "outside the trip".
3. `buildProposal(reading, context)`: the order of FR-010 for what is missing (what, the day, the start time except for a lodging, a lodging's last day), then the defaults:
   - a lodging checks in at 14:00 and out at 12:00 when a time is missing;
   - an end time with no end day is on the start's day, or the next day when it is not after the start;
   - no end time, not a lodging: 1 hour after the start, capped at 00:00 after the trip's last day.

   It returns either a draft proposal or the fixed message to answer (FR-008 to FR-010).

**Rationale**: the rules are exercised directly, with the spec's example trip, every edge case and `process.env.TZ` far from UTC. `context` carries today's date and weekday at the destination, read once from `Clock` (FR-007), and the trip's dates, so nothing in these functions reads a clock or a zone.

## R6. Checking a proposal without saving it

**Decision**: `ChatService` checks the draft, read only, in the order of feature #4:

1. **Fields**: `plainToInstance(CreateAppointmentDto, draft)` and `validate` with the global pipe's options (`whitelist`, `forbidNonWhitelisted`, `stopAtFirstError`). A bare link that starts with `www.` gets `https://` first. An error on an optional detail drops that detail; an error on the type, title, start or end gives the generic message (FR-009).
2. **Times**: `appointmentTimesRefusal(trip, start, end)` (`src/appointments/itinerary.ts`). `APPT-003` gives the "outside the trip" message; `APPT-002` and `APPT-004` give the generic one.
3. **Other trips**: `crossingRefusal` with `AppointmentsService.findNeighborAppointments(trip)` (`src/appointments/crossing.ts`). A crossing gives the "another trip" message.

No transaction and no lock: nothing is written, and the save of "Salvar" goes through `AppointmentsService.create`, which checks again under its locks (spec, "The proposal is not a reservation"). `lockItineraryWrites` is for writes only (CLAUDE.md).

**Rationale**: the same rules, from the same code, as the request that will save it, so a proposal shown is a proposal that would be saved, unless the data changes in between. The class-validator rules of `CreateAppointmentDto` are reused as they are, messages included, though only the field names are needed.

## R7. Configuration

**Decision**: three new environment variables, read through `ConfigService`, documented in `.env.example`, and checked in `validateEnv`:

| Variable      | Required    | Default                          | At boot                       |
| ------------- | ----------- | -------------------------------- | ----------------------------- |
| `AI_API_KEY`  | no (FR-013) | none                             | a warning when it is empty    |
| `AI_MODEL`    | no          | `openai/gpt-oss-120b`            | nothing                       |
| `AI_BASE_URL` | no          | `https://api.groq.com/openai/v1` | a warning when not `https://` |

**Rationale**:

- The key is optional so that a missing variable on Vercel never stops Today and the PDF; the chat then answers `CHAT-001` (spec, settled points).
- `AI_MODEL` lets the owner replace a model Groq deprecates, or move to 20B, with a change of configuration and a redeploy, but no code change. That counts during the cut-off from 2026-12-13, when only fixes ship.
- `AI_BASE_URL` keeps the documented alternative (OpenAI, after an amendment) a change of configuration.

The owner sets `AI_API_KEY` in Vercel (Production and Preview) before the merge that ships the chat.

## R8. Endpoint, limits and duration

**Decision**:

- `POST /trips/:id/chat` in a new `ChatController`, guarded by `AuthJwtGuard`, `@HttpCode(200)` (nothing is created), `Cache-Control: no-store` (a proposal may carry a booking code, as the PDF does), documented in Swagger.
- `@Throttle(CHAT_THROTTLE)`, with `CHAT_THROTTLE = { default: { ttl: 60_000, limit: 10 } }` next to the login limits in `throttler.options.ts`. The global `ThrottlerGuard` counts per IP address and per instance and runs before `AuthJwtGuard`, so `REQ-001` comes before `AUTH-003` (FR-012, FR-015).
- `vercel.json` sets `"maxDuration": 30` on `api/index.js`. With Fluid compute, Vercel's default on the Hobby plan is already 300 seconds; the explicit value keeps the 15-second wait for the AI safe whatever the project's setting, and is within every plan's maximum. Past it, Vercel answers 504, which the app reads as "no answer" (FR-019).

**Order of checks** (FR-015): `REQ-001` (throttler), `AUTH-003` (guard), `VAL-001` (pipe), `TRIP-001` (`TripsService.findOne`, before any call to the AI, so a wrong id spends no quota), then `CHAT-001` (missing key, or the provider's failure).

## R9. Failures of the provider

**Decision**: `AiClient` maps every failure to `CHAT-001` (`ServiceUnavailableException`, 503), and logs one line with no body:

| What happens                                                             | Answer                                     | Log (warn)                              |
| ------------------------------------------------------------------------ | ------------------------------------------ | --------------------------------------- |
| `AI_API_KEY` empty                                                       | `CHAT-001`, no request sent                | "AI_API_KEY is not set"                 |
| Network error, or no answer in 15 s                                      | `CHAT-001`                                 | the error's name                        |
| HTTP 429 or 498 (quota, capacity)                                        | `CHAT-001`                                 | the status and `retry-after`            |
| HTTP 401 or 403 (key refused)                                            | `CHAT-001`                                 | the status, so the owner checks the key |
| Any other status but 200                                                 | `CHAT-001`                                 | the status                              |
| 200, but no content, content that does not parse, or a reading out of R4 | `null`: the generic message (FR-011a), 200 | "unusable AI answer"                    |

Groq does not charge for server errors. No log line ever holds the message, the reading, the prompt or the key (FR-013, Principle II).

## R10. Prompt and what the AI receives

**Decision**: one system message in English (it is not user-facing: CLAUDE.md keeps code and logs in English), built by a pure `chatPrompt(context)` in `src/chat/prompt.ts`, and one user message, the family's text. The system message holds:

- the task: read one Brazilian Portuguese message about one new appointment, and report the reading, never computing dates;
- the trip's name, destination, first and last day, time zone, and today's date, weekday and time at the destination;
- the rules: the four types and what each covers, titles in Portuguese as the family would write them (at most 100 characters, one line), details only when said, `intent: "other"` for anything that is not one new appointment, the likelier reading of an ambiguous hour.

Nothing else: no identifiers, no email, no other trip, no appointment of the trip (spec, edge cases). `temperature` is left at Groq's default. A unit test checks the request body for the trip's data and for the absence of ids and emails.

## R11. Tests

**Decision**:

- **Unit, in CI, no provider and no database** (Principle VIII):
  - `proposal.unit.spec.ts`: every rule of R5 with the spec's example trip, both sides of the trip's start, months and years, the cap, lodgings, the order of what is missing;
  - `reading.unit.spec.ts`: `parseReading` against good and broken JSON;
  - `ai-client.service.unit.spec.ts`: `fetch` mocked: the request body (model, schema, strict, `reasoning_effort`, `include_reasoning`, no ids), the headers, the timeout, every row of R9, and the logs without the key or the text;
  - `chat.service.unit.spec.ts`: `TripsService`, `AppointmentsService`, `AiClient` and `Clock` mocked: User Story 1's scenarios 1 to 8 and 16 to 21 as answers, the order `TRIP-001` then `CHAT-001`, one clock reading, R6's checks, and that nothing is ever written (no `create`, no `save`, no transaction);
  - `chat.controller.unit.spec.ts`: a test app with the real controller, guard, strategy, pipe and throttler: `AUTH-003`, every `VAL-001`, `REQ-001` on the 11th request, the answer's shape, `Cache-Control`;
  - `env.validation` and `.env.example`: the new warnings.
- **Evaluation, local only, never in CI**: `tests/eval/chat.eval.spec.ts`, run with `npm run test:eval` and a real `AI_API_KEY`. It sends the 20 messages of SC-001 (kept in `tests/eval/chat-messages.ts`, with the expected answer of each) through the real `AiClient` and the pure functions, and reports the score (at least 18) and the times (SC-003). It is how the model and the prompt are chosen and checked before the delivery.

**Rationale**: the code paths are all unit-tested; only the model's reading needs the real provider, and SC-001 is the measure of it.

## R12. No migration, no stored data

Nothing is stored: no table, column or index, so no migration, which fits the cut-off of 2026-12-13 (Principle III). The chat reads trips and appointments, and writes nothing (FR-006).

## Sources

Read on 2026-12-07:

- Groq: console.groq.com/docs/rate-limits, /docs/your-data, /docs/openai, /docs/structured-outputs, /docs/reasoning, /docs/models, /docs/model/openai/gpt-oss-120b, /docs/model/openai/gpt-oss-20b, /docs/deprecations, /docs/errors, /docs/billing-faqs, /docs/legal/services-agreement (last modified 2026-06-22), /docs/legal/customer-data-processing-addendum (effective 2025-10-15).
- Vercel: vercel.com/docs/functions/configuring-functions/duration and /docs/functions/limitations (both updated 2026-08-24).

Not confirmed by any page, and handled in the design: whether a free key needs a card (the owner confirms it, R1); whether reasoning tokens count toward the per-minute limit (the estimate of R1 includes them); whether strict mode supports `pattern`, `minimum` and `maximum` (not used, R3).
