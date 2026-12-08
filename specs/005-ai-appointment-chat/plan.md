# Implementation Plan: AI Appointment Chat

**Branch**: `feat/28-ai-appointment-chat` | **Date**: 2026-12-07 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/005-ai-appointment-chat/spec.md` (issue #28)

## Summary

A family member writes one appointment in Portuguese, such as "jantar amanhã às 20h no restaurante Amado", and the API answers a proposal the app shows in a card. Nothing is saved until the family taps "Salvar", which sends the proposal, as it came, to the usual request to add an appointment. Only User Story 1 is in this delivery, in production by 2026-12-12; User Stories 2 and 3 are post-trip.

The feature adds a `chat` module and touches a few shared files:

- **Endpoint**: `POST /trips/:id/chat`, guarded, with one field, `message`, and a tighter limit of 10 requests a minute (research R8).
- **AI**: Groq's free plan, model `openai/gpt-oss-120b`, through its OpenAI-compatible API with Node's `fetch`, no SDK, a strict JSON Schema, a 15-second limit and no retry (R1 to R3, R9).
- **Reading, then rules**: the AI only reports what the message says, the day as said included; pure functions turn that into dates and defaults by the spec's rules, with unit tests (R4, R5).
- **Check without saving**: the proposal goes through the same field rules, time rules and cross-trip rule as the request that will save it, read only (R6).
- **Fixed texts**: every message the family reads is one of nine fixed texts or a refusal; the AI writes none (FR-014).
- **Schema**: unchanged, no migration (R12). Three optional environment variables (R7).

Decisions and the alternatives rejected are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.7 on Node.js 22, whose global `fetch` and `AbortSignal.timeout` the client uses.

**Primary Dependencies**:

- NestJS 11 (`@nestjs/common`, `@nestjs/core`, `@nestjs/config`, `@nestjs/passport` with `passport-jwt`, `@nestjs/swagger`, `@nestjs/throttler`, `@nestjs/typeorm`);
- `class-validator` 0.14 and `class-transformer` 0.5, also to check a proposal against `CreateAppointmentDto` (R6);
- **no new runtime dependency**: the call to Groq is one `fetch` (R2);
- **new external service**: Groq's API, free plan, `openai/gpt-oss-120b` (R1).

**Storage**: Postgres (local through `docker-compose.yml`, Neon in production), read only by this feature: the trip, and the appointments of the neighboring trips for the cross-trip rule. No table, column or migration. No message, reading or proposal is stored anywhere.

**Testing**:

- Jest with ts-jest, and supertest for the HTTP-level tests, all without a database or a provider (`npm run test:unit`, in CI).
- The rules are pure functions (`proposal.ts`, `reading.ts`, `prompt.ts`), checked with the spec's example trip and `process.env.TZ` far from UTC. `Clock` is replaced in tests.
- `AiClient` is tested with `global.fetch` mocked; `ChatService` with `AiClient`, `TripsService`, `AppointmentsService` and `Clock` mocked, checking that nothing is ever written.
- **New, local only**: `npm run test:eval` (`jest.eval.config.js`, `tests/eval/`) calls the real Groq with the 20 messages of SC-001 and measures SC-003. It never runs in CI (Principle VIII).

**Target Platform**: a Vercel serverless function (`src/serverless.ts`) in production, the Nest server (`src/main.ts`) locally, both through `configureApp()`. `vercel.json` gains `maxDuration: 30` for `api/index.js` (R8).

**Project Type**: a web service (REST API) whose only client is the family's Android app (an Expo APK). The chat screen itself is built in the app, outside this repository.

**Performance Goals**:

- SC-003: 9 answers in 10 under 5 seconds, none over 15 (the client's limit), measured locally by `test:eval`.
- One trip read, one neighbors read, one call to Groq per request.

**Constraints**:

- zero cost: Groq's free plan, no card (Principle VII); free limits shared by the organization: 30 requests and 8,000 tokens a minute, 1,000 requests and 200,000 tokens a day (R1);
- serverless: everything within the request, no state, no queue, no websocket, no retry;
- the AI receives only the message, the trip's name, destination, dates and zone, and today at the destination (Principle IV);
- every message the family reads is a fixed text in Brazilian Portuguese;
- no zone other than the trip's decides a date: not the server's, not the phone's;
- in production by 2026-12-12: from 2026-12-13 only fixes ship (Principle III).

**Scale/Scope**:

- Use: three family members, a few dozen messages a day at most, within the free daily limit of 1,000 requests.
- Code: 1 new endpoint and module, no table, about 25 source, test and config files touched.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Principle                               | Gate                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Status |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| I. Family Only                          | `POST /trips/:id/chat` requires a valid session (`AuthJwtGuard`). Every family member can use it on every trip. No owner, role or participant.                                                                                                                                                                                                                                                                                                            | Pass   |
| II. Minimal, Private Data               | Nothing is stored: no message, reading or proposal, in the database, on disk or in a cache (`Cache-Control: no-store`). The only third party is the LLM provider, which the principle allows for the AI chat. Groq's terms forbid training on the data, and Zero Data Retention is on. Logs hold no message, prompt, reading or key.                                                                                                                      | Pass   |
| III. Deadline-Driven Scope              | The AI chat is the stretch goal, started once every must-have is merged (#3 to #6). The scope is cut to User Story 1, the smallest one that works; stories 2 and 3 are post-trip, with no task here. No migration, so it fits the cut-off. Nothing is hard-coded to the December 2026 trip: the rules read any trip's dates and zone.                                                                                                                     | Pass   |
| IV. AI With Human Confirmation          | The chat writes nothing. It returns a proposal; the app shows it; the save is a separate request, `POST /trips/:id/appointments`, under every rule of a manual add. Only the backend calls the provider, and its key never leaves the backend's configuration. The provider receives no email, code, token or id. Every message is in Brazilian Portuguese. Groq's free plan fits the zero-cost rule, so no amendment is needed.                          | Pass   |
| V. Stable Contract for the Android App  | A new endpoint: nothing renamed or removed. Its one field is validated, and any other is refused (`VAL-001`). The new refusal `CHAT-001` comes from a catalog of its own, with a Portuguese message. Swagger documents the endpoint. The proposal has exactly the shape of the existing request to add an appointment.                                                                                                                                    | Pass   |
| VI. Explicit Schema, Explicit Time      | No schema change. "Today" is read once from `Clock` in the trip's zone; every date of a proposal is a clock time at the destination, `YYYY-MM-DDTHH:MM`, returned with the trip's zone. Neither the server's nor the phone's zone decides anything.                                                                                                                                                                                                       | Pass   |
| VII. Serverless-Safe, Zero-Cost Runtime | One call within the request, with a 15-second limit and no retry, no worker, queue or websocket. The new environment variables are validated at boot: the key is optional, with a warning, so its absence never stops the API. No new runtime dependency. Groq's free plan asks for no card (confirmed by the owner when creating the key, R1). The security baseline stays, with a tighter limit on the chat. `ChatModule` is wired through `AppModule`. | Pass   |
| VIII. Tested and Green Before Merge     | Unit tests from the spec before the code, with the provider and the database mocked: success paths, every fixed message and refusal and their order, both sides of the trip's start, months and years, zones far from UTC, and that nothing is written without confirmation. The evaluation against the real provider runs only locally.                                                                                                                  | Pass   |

Development workflow: issue #28, branch `feat/28-ai-appointment-chat`, Spec Kit flow. Before the PR, the `reviewer` subagent compares the diff with `spec.md` and CLAUDE.md.

No deviation. Notes for the PR:

- **Shared files that change**: `throttler.options.ts` (`CHAT_THROTTLE`), `env.validation.ts` (two warnings), `app.module.ts` (`ChatModule`), `.env.example`, `vercel.json` (`maxDuration`), `package.json` (`test:eval`), and their tests.
- **CLAUDE.md** gains:
  - in Commands: `npm run test:eval`, local only, with a real `AI_API_KEY`;
  - a pitfall: unit tests never call the AI; `test:eval` does, and spends the free quota;
  - a decision: the AI chat calls Groq's free plan through its OpenAI-compatible API with `fetch`; the AI only reports a reading, and the API's pure functions decide dates, defaults and every text the family reads. A paid provider needs an amendment to Principle VII first.
- **README**: the `chat` module, `POST /trips/:id/chat`, and the three variables.
- **Before the merge**: the owner sets `AI_API_KEY` on Vercel (Production and Preview).

## Project Structure

### Documentation (this feature)

```text
specs/005-ai-appointment-chat/
├── spec.md
├── plan.md                  # this file
├── research.md              # Phase 0
├── data-model.md            # Phase 1: request, reading, rules, proposal, fixed texts
├── quickstart.md            # Phase 1: local checks and the evaluation
├── contracts/
│   ├── chat-api.md          # POST /trips/{id}/chat
│   ├── errors.md            # CHAT-001, the new VAL-001 messages, the order of checks
│   └── ai-provider.md       # the call to Groq, its schema and its failures
├── checklists/
│   └── requirements.md
└── tasks.md                 # Phase 2 (/speckit-tasks), not created here
```

### Source Code (repository root)

```text
src/
├── chat/                                         # new module
│   ├── chat.module.ts                            # imports TripsModule, AppointmentsModule; ChatService, AiClient, Clock
│   ├── constants/
│   │   ├── chat.errors.ts                        # CHAT_ERRORS.UNAVAILABLE (CHAT-001)
│   │   └── chat.texts.ts                         # the nine fixed texts (data-model)
│   ├── controllers/chat.controller.ts            # POST /trips/:id/chat, guarded, throttled, 200, no-store, Swagger
│   ├── dto/
│   │   ├── chat-request.dto.ts                   # message: trimmed, 1–500
│   │   └── chat-answer.dto.ts                    # ChatAnswerDto, ProposalDto
│   ├── services/
│   │   ├── chat.service.ts                       # trip, one Clock reading, AiClient, buildProposal, check (R6)
│   │   └── ai-client.service.ts                  # key check, fetch to {AI_BASE_URL}/chat/completions, 15 s, R9
│   ├── reading.ts                                # Reading types, READING_SCHEMA, parseReading (pure)
│   ├── proposal.ts                               # resolveDay, resolveEndDay, buildProposal (pure)
│   └── prompt.ts                                 # chatPrompt(context) (pure)
├── common/
│   ├── constants/throttler.options.ts            # + CHAT_THROTTLE (10 a minute)
│   └── config/env.validation.ts                  # + AI_API_KEY and AI_BASE_URL warnings
└── app.module.ts                                 # + ChatModule

.env.example                                      # + AI_API_KEY, AI_MODEL, AI_BASE_URL
vercel.json                                       # + maxDuration: 30 on api/index.js
package.json                                      # + test:eval
jest.eval.config.js                               # new: tests/eval/**/*.eval.spec.ts

tests/
├── unit/
│   ├── chat/
│   │   ├── proposal.unit.spec.ts                 # every date rule and default, the order of what is missing
│   │   ├── reading.unit.spec.ts                  # parseReading: good and broken readings
│   │   ├── prompt.unit.spec.ts                   # what the prompt holds, and what it never holds
│   │   ├── helpers/
│   │   │   ├── chat-fixtures.ts                  # the spec's example trip, readings, neighbors
│   │   │   └── chat-test-app.ts                  # real controller, guard, strategy, pipe, throttler; mocked service
│   │   ├── services/
│   │   │   ├── chat.service.unit.spec.ts         # scenarios 1–8, 16–21 of US1; order; checks; nothing written
│   │   │   └── ai-client.service.unit.spec.ts    # the request body and headers, R9's rows, logs without secrets
│   │   └── controllers/chat.controller.unit.spec.ts  # AUTH-003, VAL-001, REQ-001, shape, Cache-Control
│   └── common/config/env.validation.unit.spec.ts # + the AI warnings
└── eval/
    ├── chat-messages.ts                          # the 20 messages of SC-001, with their expected answers
    └── chat.eval.spec.ts                         # real Groq: score and times (SC-001, SC-003); never in CI
```

**Structure Decision**:

- **The chat gets its own module**, following `pdf/` and `today/`. It reads trips and appointments and is read by none, so dependencies stay one way: `chat` imports `trips` and `appointments`.
- **The logic lives in pure files**: `reading.ts`, `proposal.ts` and `prompt.ts` know nothing of Nest, HTTP or the database, and carry every rule of the spec's edge cases.
- **One class knows the provider**: `AiClient`. Changing provider or model is configuration; changing the transport touches this file only.
- **The proposal's checks reuse feature #4's code**: `CreateAppointmentDto`, `appointmentTimesRefusal`, `crossingRefusal` and `AppointmentsService.findNeighborAppointments`, unchanged, so the chat and the save never disagree on a rule.
- **A catalog of its own**, `CHAT_ERRORS`, for `CHAT-001`, as CLAUDE.md asks of each module.

## Phase 0: Research

Done in [research.md](./research.md). No `NEEDS CLARIFICATION` was left. Main decisions:

- **R1. Groq's free plan, `openai/gpt-oss-120b`**, `reasoning_effort: "low"`; 20B as the fallback, OpenAI only after an amendment.
- **R2. `fetch`, no SDK**, 15-second limit, no retry; the owner's other backend's queue and websocket rejected by Principle VII.
- **R3. Strict JSON Schema**, written to Groq's rules; formats and ranges checked in code.
- **R4. A reading, not dates**: the AI reports the day as said; `parseReading` checks it.
- **R5. Pure rules**: `resolveDay`, `resolveEndDay` and `buildProposal`, with every rule of the spec's edge cases.
- **R6. Check without saving**: `CreateAppointmentDto`, `appointmentTimesRefusal`, `crossingRefusal`, read only.
- **R7. Configuration**: `AI_API_KEY` (optional, warning), `AI_MODEL`, `AI_BASE_URL`.
- **R8. Endpoint**: `POST /trips/:id/chat`, 200, no-store, `CHAT_THROTTLE`, `maxDuration: 30`.
- **R9. Failures**: every provider failure is `CHAT-001`; an unusable 200 is "Não entendi direito…".
- **R10. Prompt**: in English, with only the trip's dates and zone and today at the destination.
- **R11. Tests**: unit tests in CI with everything mocked; `test:eval` locally for SC-001 and SC-003.
- **R12. No migration**, nothing stored.

## Phase 1: Design

- [data-model.md](./data-model.md): the request, the context read once, the reading and its checks, the rules from reading to proposal, the answer, the fixed texts, `CHAT-001` and the configuration.
- [contracts/chat-api.md](./contracts/chat-api.md): `POST /trips/{id}/chat`, its answers and refusals.
- [contracts/errors.md](./contracts/errors.md): `CHAT-001`, the new `VAL-001` messages and the order of checks.
- [contracts/ai-provider.md](./contracts/ai-provider.md): the request to Groq, the answer, the failures and the provider's settings.
- [quickstart.md](./quickstart.md): how to check the feature locally, from a proposal and its save to the refusals and the evaluation.

### Constitution Check, after design

The same gates still pass. The design adds nothing beyond User Story 1: one module, no runtime dependency, no table, no stored data, three optional variables.

Two points are worth the owner's eye:

- **A new external service** (Principles II and VII): Groq receives each message with the trip's name, destination, dates and zone. Its terms forbid training on it, and Zero Data Retention keeps nothing; the free plan's limits are shared by the family and checked once on the console.
- **The model can misread a message**: the rules around it are unit-tested, but the reading itself is measured only by `test:eval` (SC-001), locally, before the delivery. The card and "Mudar algo" are the safety net (Principle IV).

## Open Items

- **The owner's Groq setup, before the first task**: create the organization and key, confirm that no card is asked for, turn Zero Data Retention on, and check the free limits (contracts/ai-provider.md). Set `AI_API_KEY` locally, and on Vercel before the merge.
- **The app's chat screen**: FR-016 to FR-023 are built in the Expo app, outside this repository, and must ship in the APK installed by 2026-12-15. The API's part is ready for it once the endpoint is merged; the app's work is the larger risk for the date.
- **The 20 messages of SC-001**: the task that writes `tests/eval/chat-messages.ts` drafts them from the spec; the owner reviews them, ideally with sentences the parents would really write.
- **Reasoning tokens and the per-minute limit**: Groq does not say whether they count. The estimate of 1,500 tokens a request assumes they do; `test:eval` shows the real usage in the answer's `usage`.
- **Validate on Vercel**: checked locally only, with no production check before the MVP is ready. The first production deploy, before 2026-12-13, is the first run against Groq from the serverless runtime.
- **Post-trip**: User Stories 2 and 3 wait for the amendment of Principle III that sets the scope after the trip (by 2026-12-31). The contract leaves room for them (an optional field).

## Complexity Tracking

No violation of the constitution to justify.
