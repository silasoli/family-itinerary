# Implementation Plan: AI Trip Chat (questions)

**Branch**: `feat/28-ai-appointment-chat` | **Date**: 2026-12-07, rewritten 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/005-ai-appointment-chat/spec.md` (issue #28)

## Summary

A family member asks a question about a trip in Portuguese, such as "o que temos amanhã?", and the API answers in short, plain Portuguese, from the trip's appointments. The chat only reads. Creating appointments by message, the 2026-12-07 plan, moves to after the trip.

The feature adds a `chat` module and touches a few shared files:

- **Endpoint**: `POST /trips/:id/chat`, guarded, with one field, `message`, answering `{ answer }`, with a tighter limit of 10 requests a minute (research R10).
- **AI**: OpenAI's API through the `openai` SDK and its Responses API, `gpt-4.1-mini` by default, `store: false`, a 15-second limit and no retry, under a US$5 monthly cap set on the OpenAI project (R1, R2, R7).
- **Context in code**: pure functions build the trip, a calendar of its days with weekdays and today and tomorrow marked at the destination, and every appointment, with no ids (R5). The AI picks dates from the calendar and never computes them.
- **Synchronous**: everything within the request. No queue, websocket or Redis (R3).
- **A constitution amendment**: Principles IV and VII allow one paid service, the LLM provider, under a hard monthly cap (T002).
- **Schema**: unchanged, no migration. Two optional environment variables (R9).
- **The next appointment and the way there** (added 2026-12-16, R12): the context marks the next appointment, the AI answers JSON with its text and the appointment the question wants to go to, and the code builds a Google Maps link (`src/chat/directions.ts`). No maps service is called. The app shows the link as a button.
- **The weather and the search** (added 2026-12-16, R13): the API reads the destination's forecast from Open-Meteo into the context (`src/chat/services/forecast.service.ts`). When the AI answers that the question needs the internet, a second call searches, with no trip data in it (`src/chat/search.ts`). The code adds the forecast's credit and the search's warning.

Decisions, alternatives, and what was taken from or left out of the owner's Meantime and gift-message projects are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.7 on Node.js 22.

**Primary Dependencies**:

- NestJS 11 (`@nestjs/common`, `@nestjs/core`, `@nestjs/config`, `@nestjs/passport` with `passport-jwt`, `@nestjs/swagger`, `@nestjs/throttler`, `@nestjs/typeorm`), `class-validator` 0.14, `class-transformer` 0.5;
- **new runtime dependency**: `openai` 7.72 (its CommonJS build loads under Jest, checked in T003). Justified in research R2: typed errors that reuse gift-message's mapper, and a real client over a fake `fetch` in tests;
- **new external service**: OpenAI's API, paid, capped at US$5 a month (R1), its `web_search` tool included;
- **new external service**: Open-Meteo, free, with no key (R13). No new package: Node's own `fetch`.

**Storage**: Postgres (local through `docker-compose.yml`, Neon in production), read only by this feature: the trip and its appointments. No table, column or migration. No question or answer is stored anywhere.

**Testing**:

- Jest with ts-jest, and supertest for the HTTP-level tests, all without a database or a provider (`npm run test:unit`, in CI).
- `context.ts` and `prompt.ts` are pure, checked with the spec's example trip and `process.env.TZ` far from UTC. `Clock` is replaced in tests.
- `AiClient` is tested with a real `OpenAI` client over a fake `fetch`; `ChatService` with `AiClient`, `TripsService`, `AppointmentsService` and `Clock` mocked, checking that nothing is ever written.
- **New, local only**: `npm run test:eval` (`jest.eval.config.js`, `tests/eval/`) calls the real OpenAI with the 20 questions of SC-001 and measures SC-003 and SC-006. It never runs in CI (Principle VIII).

**Target Platform**: a Vercel serverless function (`src/serverless.ts`) in production, the Nest server (`src/main.ts`) locally, both through `configureApp()`. `vercel.json` has `maxDuration: 30` for `api/index.js` (done in T001).

**Project Type**: a web service (REST API) whose only client is the family's Android app (an Expo APK). The chat screen is built in the app, outside this repository.

**Performance Goals**:

- SC-003: 9 answers in 10 under 5 seconds, none over 15 (the client's limit), measured locally by `test:eval`.
- One trip read, one appointments read, one forecast reading (two small requests, 3 seconds at most, alongside the appointments) and one call to OpenAI per request, or two when it searches. 15 seconds for the two calls together.

**Constraints**:

- cost: at most US$5 a month, a hard limit on the OpenAI project; about US$0.0015 per question (R1), US$0.014 with a search (R13);
- serverless: everything within the request, no state, no queue, no websocket, no Redis, no retry;
- the AI receives only the question, the trip, its calendar, today at the destination, its appointments and the forecast, never ids or emails (Principle IV); the call that searches receives no trip data but the destination and the clock there;
- no zone other than the trip's decides a date: not the server's, not the phone's;
- merged by 2026-12-12: from 2026-12-13 only fixes ship (Principle III).

**Scale/Scope**:

- Use: three family members, a few dozen questions a day at most.
- Code: 1 new endpoint and module, no table, about 20 source, test and config files touched.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

The check assumes the amendments of T002 (version 1.1.0) and T030 (version 1.2.0). Without it, VII and the last rule of IV fail, and the feature does not merge.

| Principle                               | Gate                                                                                                                                                                                                                                                                                                                                                             | Status                   |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| I. Family Only                          | `POST /trips/:id/chat` requires a valid session (`AuthJwtGuard`). Every family member can use it on every trip. No owner, role or participant.                                                                                                                                                                                                                   | Pass                     |
| II. Minimal, Private Data               | Nothing is stored: no question or answer, in the database, on disk or in a cache (`Cache-Control: no-store`). The LLM provider sees the trip, as the principle allows, with `store: false`. With the second amendment, Open-Meteo sees the destination, and a search carries no trip data. Logs hold tokens and times, never a question, answer, context or key. | Pass                     |
| III. Deadline-Driven Scope              | The AI chat is the stretch goal, started once every must-have is merged (#3 to #6). The scope is cut to answering questions, the smallest part of the stretch goal that works; creating appointments is post-trip. No migration. Nothing is hard-coded to the December 2026 trip.                                                                                | Pass                     |
| IV. AI With Human Confirmation          | The chat writes nothing, and has no write path, so there is nothing to confirm: its one tool searches the internet, in a call with no trip data. Only the backend calls OpenAI; the key never leaves its configuration. The provider receives no email, code, token or id. Answers are in Brazilian Portuguese. The paid provider fits the amended VII.          | Pass, with the amendment |
| V. Stable Contract for the Android App  | A new endpoint: nothing renamed or removed. Its one field is validated, and any other is refused (`VAL-001`). `CHAT-001` comes from a catalog of its own, with a Portuguese message. Swagger documents the endpoint.                                                                                                                                             | Pass                     |
| VI. Explicit Schema, Explicit Time      | No schema change. "Today" is read once from `Clock` in the trip's zone, and the calendar sent to the AI comes from it. Neither the server's nor the phone's zone decides anything.                                                                                                                                                                               | Pass                     |
| VII. Serverless-Safe, Zero-Cost Runtime | At most two calls within the request, 15 seconds together, no retry, nothing kept between requests, no worker, queue, websocket or Redis. The new variables are validated at boot: the key is optional, with a warning. One new runtime dependency, justified (R2). OpenAI is paid, allowed by the amendment under a US$5 hard cap.                              | Pass, with the amendment |
| VIII. Tested and Green Before Merge     | Unit tests from the spec before the code, with the provider and the database mocked: success, every refusal and their order, the not-understood answer, zones far from UTC, before and after the trip, and that nothing is written. The evaluation against the real provider runs locally.                                                                       | Pass                     |

Development workflow: issue #28, branch `feat/28-ai-appointment-chat`, Spec Kit flow. Before the PR, the `reviewer` subagent compares the diff with `spec.md` and CLAUDE.md.

### The amendment (T002)

- **Principle VII**: "Infrastructure costs nothing" gains one exception: the LLM provider of the AI chat may be a paid service, under a hard monthly limit set at the provider (US$5), so that going over it refuses requests instead of billing. Every other dependency stays free.
- **Principle IV**: "The provider MUST fit the zero-cost rule" becomes "The provider MUST fit Principle VII, its exception included".
- **Technology Stack**: "AI (stretch goal): OpenAI's API, called only from the backend, under the cap of Principle VII."
- Version 1.1.0 (MINOR: an exception added to a rule, no principle removed), Last Amended 2026-12-09. It ships in this feature's PR, which only the owner merges; the PR description calls it out.

### The second amendment (T030)

- **Principle II**, the third parties that see data: the LLM provider may also search the internet for the AI chat, in a call that carries no trip data but the destination, the date and the subject searched; and a free weather service may receive the trip's destination, and nothing else.
- Version 1.2.0 (MINOR: guidance expanded, no principle removed), Last Amended on the day of the commit. It ships in this feature's PR, as the first.

### The third amendment

Principle III lets only fixes reach production from 2026-12-13. On 2026-12-16 the owner allowed one exception, the chat that only answers questions (version 1.3.0): it writes nothing, needs no migration, and without it the rest of the app works as before. T021 and T022 move to after the delivery.

Notes for the PR:

- **Shared files that change**: `.specify/memory/constitution.md` (the amendment), `throttler.options.ts` (`CHAT_THROTTLE`), `env.validation.ts` (one warning), `app.module.ts` (`ChatModule`, done), `.env.example`, `vercel.json` (done), `package.json` (`openai`, `test:eval`), and their tests.
- **Removed from the branch**: `tests/unit/chat/reading.unit.spec.ts` (the 2026-12-07 reading tests, T003); the `AI_*` cases of `env.validation.unit.spec.ts` become `OPENAI_*` (T004).
- **CLAUDE.md** gains:
  - in Commands: `npm run test:eval`, local only, with a real `OPENAI_API_KEY`;
  - a pitfall: unit tests never call OpenAI; `test:eval` does, and costs money against the cap;
  - a decision: the AI chat answers questions only, through OpenAI's Responses API with `store: false`, under a US$5 monthly cap; dates come from a calendar built in code; the weather comes from Open-Meteo; a search is a second call that receives no trip data; it writes nothing.
- **README**: the `chat` module, `POST /trips/:id/chat`, and the two variables.
- **Before the merge**: the owner sets `OPENAI_API_KEY` on Vercel (Production and Preview) and the US$5 hard limit on the OpenAI project.

## Project Structure

### Documentation (this feature)

```text
specs/005-ai-appointment-chat/      # folder name kept: .specify/feature.json points to it
├── spec.md
├── plan.md                  # this file
├── research.md              # Phase 0
├── data-model.md            # Phase 1: request, context, input, answer, fixed text
├── quickstart.md            # Phase 1: local checks and the evaluation
├── contracts/
│   ├── chat-api.md          # POST /trips/{id}/chat
│   ├── errors.md            # CHAT-001, the new VAL-001 messages, the order of checks
│   └── ai-provider.md       # the call to OpenAI and its failures
├── checklists/
│   └── requirements.md
└── tasks.md                 # Phase 2
```

### Source Code (repository root)

```text
src/
├── chat/                                         # new module (empty since T001)
│   ├── chat.module.ts                            # imports TripsModule, AppointmentsModule; ChatService, AiClient, OPENAI_CLIENT, Clock
│   ├── constants/
│   │   ├── chat.errors.ts                        # CHAT_ERRORS.UNAVAILABLE (CHAT-001)
│   │   └── chat.texts.ts                         # NOT_UNDERSTOOD
│   ├── controllers/chat.controller.ts            # POST /trips/:id/chat, guarded, throttled, 200, no-store, Swagger
│   ├── dto/
│   │   ├── chat-request.dto.ts                   # message: trimmed, 1–500
│   │   └── chat-answer.dto.ts                    # answer
│   ├── services/
│   │   ├── chat.service.ts                       # trip, one Clock reading, appointments, context, AiClient
│   │   ├── ai-client.service.ts                  # responses.create, 15 s, no retry, R7's mapping, R8's log line
│   │   └── openai-client.provider.ts             # OPENAI_CLIENT: an OpenAI client, or null with no key
│   ├── context.ts                                # tripContext (pure)
│   ├── directions.ts                             # directionsUrl (pure)
│   └── prompt.ts                                 # chatInput (pure)
├── common/
│   ├── constants/throttler.options.ts            # + CHAT_THROTTLE (10 a minute)
│   └── config/env.validation.ts                  # + OPENAI_API_KEY warning
└── app.module.ts                                 # ChatModule (done)

.specify/memory/constitution.md                   # the amendment (T002)
.env.example                                      # + OPENAI_API_KEY, OPENAI_MODEL
vercel.json                                       # maxDuration: 30 (done)
package.json                                      # + openai, + test:eval
jest.eval.config.js                               # new: tests/eval/**/*.eval.spec.ts

tests/
├── unit/
│   ├── chat/
│   │   ├── context.unit.spec.ts                  # calendar, marks, states, appointments, no ids, zones
│   │   ├── prompt.unit.spec.ts                   # the rules, the tags, the escaping, no ids or emails
│   │   ├── helpers/
│   │   │   ├── chat-fixtures.ts                  # the spec's example trip and appointments; created by T005, whose tests need them before T012
│   │   │   ├── openai-fake.ts                    # a real OpenAI client over a fake fetch
│   │   │   └── chat-test-app.ts                  # real controller, guard, strategy, pipe, throttler; mocked service
│   │   ├── services/
│   │   │   ├── chat.service.unit.spec.ts         # order, one clock reading, not understood, nothing written
│   │   │   └── ai-client.service.unit.spec.ts    # request, answers, R7's rows, logs without secrets
│   │   └── controllers/chat.controller.unit.spec.ts  # AUTH-003, VAL-001, REQ-001, shape, Cache-Control
│   └── common/config/env.validation.unit.spec.ts # the OPENAI_* cases
└── eval/
    ├── chat-questions.ts                         # the 20 questions of SC-001, with the facts each answer must hold
    └── chat.eval.spec.ts                         # real OpenAI: score, times, tokens, cost; never in CI
```

**Structure Decision**:

- **The chat keeps its own module**, following `pdf/` and `today/`. It reads trips and appointments and is read by none: `chat` imports `trips` and `appointments`.
- **The logic lives in pure files**: `context.ts` and `prompt.ts` know nothing of Nest, HTTP, OpenAI or the database.
- **One class knows the provider**: `AiClient`, with the client injected through `OPENAI_CLIENT`. Changing the model is configuration; changing the provider touches these two files.
- **Reused as they are**: `localAt` and `nextDay` (`src/appointments/local-time.ts`), `tripState` (`src/today/today.ts`), `TYPE_LABELS` and `WEEKDAYS` (`src/pdf/constants/labels.ts`), `AppointmentsService.findByTrip`.
- **A catalog of its own**, `CHAT_ERRORS`, for `CHAT-001`, as CLAUDE.md asks of each module.

## Phase 0: Research

Done in [research.md](./research.md). No `NEEDS CLARIFICATION` left. Main decisions:

- **R1. OpenAI, `gpt-4.1-mini`**, the model gift-message measured; no `temperature`, so the model is configuration.
- **R2. The `openai` SDK, Responses API**, `store: false`, `maxRetries: 0`, a client only when the key is set.
- **R3. Synchronous**: no queue, websocket or Redis (Meantime's Bull and socket.io rejected).
- **R4. Read only, no tools**: one round with the whole trip, instead of Meantime's tool loop. R13 adds a second call that searches, with no trip data.
- **R13. The weather and the search**: Open-Meteo for the forecast; the internet only through that second call.
- **R5. Context in code**: the calendar decides the dates; the data goes in tags, escaped (gift-message's `buildInput`).
- **R6. The answer**: the AI's text, or the fixed text when empty or cut.
- **R7. Failures**: all `CHAT-001`, classified with gift-message's mapper for the log; `insufficient_quota` is the cap.
- **R8. Logs**: tokens, time and outcome, never text (gift-message's `logOutcome`).
- **R9. Configuration**: `OPENAI_API_KEY` (optional, warning), `OPENAI_MODEL`.
- **R10. Endpoint**: `POST /trips/:id/chat`, 200, no-store, `CHAT_THROTTLE`.
- **R12. The next appointment and the way there**: marked in code, a JSON answer, a link built in code.
- **R11. Tests**: unit tests in CI with everything mocked; `test:eval` locally, after gift-message's eval runner.

## Phase 1: Design

- [data-model.md](./data-model.md): the request, the trip context and its calendar, the input to the AI, the answer, the fixed text, `CHAT-001` and the configuration.
- [contracts/chat-api.md](./contracts/chat-api.md): `POST /trips/{id}/chat`, its answers and refusals.
- [contracts/errors.md](./contracts/errors.md): `CHAT-001`, the new `VAL-001` messages and the order of checks.
- [contracts/ai-provider.md](./contracts/ai-provider.md): the call to OpenAI, its answer, its failures and the provider's settings.
- [quickstart.md](./quickstart.md): how to check the feature locally, from an answer to the refusals and the evaluation.

### Constitution Check, after design

The same gates pass, with the amendment. The design adds one module, one runtime dependency, no table, no stored data and two optional variables.

Two points are worth the owner's eye:

- **A paid external service** (Principles II and VII): OpenAI receives each question with the whole trip, booking codes included. Its API does not train on that data by default, `store: false` keeps no response, and the US$5 hard limit turns any excess into `CHAT-001`.
- **The model can be wrong**: it may misread a question or skip an appointment. The calendar removes date arithmetic, and the prompt forbids inventing, but only `test:eval` (SC-001) measures the answers, locally, before the delivery. The chat never writes, so a wrong answer costs a look at the trip screen.

## Open Items

- **The owner's OpenAI setup, before T016**: a project with a US$5 hard monthly limit, one key, the data-usage page re-read (contracts/ai-provider.md). Set `OPENAI_API_KEY` locally, and on Vercel before the merge.
- **Shipping** (2026-12-16): the deadline below was missed. Principle III lets only fixes reach production from 2026-12-13, so the merge waits for the owner to amend it.
- **The deadline** (missed): the API's part must merge by 2026-12-12, so 23 tasks in three days; the app's chat screen (FR-014 to FR-019), outside this repository, must ship in the APK of 2026-12-15 and is the larger risk.
- **The 20 questions of SC-001**: T021 drafts them from the spec; the owner reviews them, ideally with questions the parents would really ask.
- **Issue #28**: its title and text still describe creating appointments with Groq; the owner updates it (in Portuguese) or asks for it.
- **Validate on Vercel**: checked locally only, with no production check before the MVP is ready. The first production deploy is the first call to OpenAI from the serverless runtime.
- **Post-trip**: creating appointments by message (commit `ec60b15`) and a conversation, once Principle III is amended to set the scope after the trip (by 2026-12-31).

## Complexity Tracking

| Violation                                  | Why needed                                | Simpler alternative rejected because                                         |
| ------------------------------------------ | ----------------------------------------- | ---------------------------------------------------------------------------- |
| A paid service (VII), until T002 is merged | The owner chose OpenAI's API for the chat | Groq's free plan, the 2026-12-07 choice: replaced by the owner on 2026-12-09 |
