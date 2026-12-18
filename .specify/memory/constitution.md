# Family Itinerary API Constitution

## Core Principles

### I. Family Only (NON-NEGOTIABLE)

The API serves one family and nobody else.

- Only addresses on the configured allow list can log in. There is no self sign-up, no
  invitation flow, no multi-family (multi-tenant) model and no public or shareable link to any
  data.
- Every endpoint MUST require authentication, except the health check, the login endpoints and,
  outside production only, the API docs. In production the API docs are off or behind
  authentication.
- Every logged-in family member can read and edit every trip. Features MUST NOT add roles,
  ownership checks or per-trip participants. A record MAY store who created or last changed
  it, for display only, never to restrict access.
- An address that is not on the list MUST get the same answers as a wrong code, so the API
  never reveals who is on it.

Rationale: the audience is a handful of trusted people. Access control beyond "is on the list"
costs time the deadline does not have and protects against nobody.

### II. Minimal, Private Data

The API stores only what the family needs to plan and follow a trip.

- Appointment details are text: confirmation codes, times, addresses, notes and links. The API
  MUST NOT accept file uploads or store attachments. Exported PDFs are generated on request and
  never stored.
- The API MUST NOT store identity document numbers (passport, CPF, RG) or payment card data.
- No analytics, tracking, advertising or third-party SDK may receive user data. The only third
  parties that see data are the hosting, the database, the email provider and, for the AI
  chat, the LLM provider (Principle IV) and a free weather service, which receives the trip's
  destination and nothing else.
- The LLM provider may search the internet for the AI chat, only in a call that carries no
  trip data but the destination, the date and time there and the subject searched.
- Secrets never appear in logs or responses: login codes are stored hashed, and logs MUST NOT
  contain login codes, tokens, signing secrets or provider credentials.
- Besides trips, the API stores the family's list of experiences to remember: a title and an
  optional place, link and note, and whether the family already went. It belongs to no trip,
  and it is text, like the rest.
- Trip data and the list of experiences are kept indefinitely as the family's history. Nothing
  expires or is purged automatically.

Rationale: what is never collected cannot leak, and the free database tier has little room.

### III. Deadline-Driven Scope

The delivery date is **2026-12-15**: the APK installed and tested on the family's phones. The
trip starts on **2026-12-17**. Until delivery, scope is cut to what the trip needs.

- Must ship by 2026-12-15:
  - trips with appointments organized by day, each of one type: flight or transport, lodging,
    meal or tour, free time;
  - a "Today" endpoint that returns the next appointment of the trip in progress, for the
    app's home screen;
  - a PDF export of one day's itinerary.
- Stretch goal, only once the must-haves work: an AI chat that answers questions about the
  trip and proposes new appointments (Principle IV).
- Out of scope until this constitution is amended: checklists and tasks, shared expenses, file
  attachments, offline sync, roles and permissions, multiple families, public sign-up and a
  web client.
- Before 2026-12-15, work that does not serve a must-have MUST wait, and the stretch goal MUST
  NOT delay a must-have. Each change is the smallest one that works: no speculative
  abstraction, no "for later" layers.
- From 2026-12-13, only fixes ship to production, and no migration runs against it. One
  exception, allowed by the owner on 2026-12-16: the AI chat that only answers questions
  (issue #28), which writes nothing and needs no migration. A second, allowed on 2026-12-17: the chat picking
  the best departure for the trip (issue #37), which also writes nothing and needs no migration. A third, allowed on 2026-12-17: the chat
  reading follow-up questions and listing every departure (issue #39), which writes nothing and needs no migration. A fourth, allowed on 2026-12-17: the
  chat as an agent with read-only tools and its conversation kept on the phone (issue #41), which writes nothing and needs no migration. A fifth, allowed on
  2026-12-17: the family's list of experiences (issue #44), with one additive migration that
  creates its table, run by hand against production before the deploy that uses it. That list
  is not the "checklists and tasks" left out of scope: it holds places to visit, not tasks of a
  trip.
- The project continues after the trip: the data model MUST support many trips, and nothing
  may be hard-coded to the December 2026 trip.

Rationale: a usable itinerary on the day of departure beats a complete product the week after.

### IV. AI With Human Confirmation

The AI chat is an assistant. It never changes the family's data on its own.

- The AI MUST NOT create, change or delete data without the user's explicit confirmation. It
  returns a proposed change, the app shows it, and the change is applied only by a separate
  request the user makes to confirm it, under the same validation and rules as a manual edit.
- Every LLM call is made by the backend. The provider's API key lives only in the backend's
  configuration: it MUST NOT ship in the app, nor appear in any response or log.
- The provider receives only the trip data the question needs, never email addresses, login
  codes or tokens.
- AI answers are in Brazilian Portuguese, like every text the user sees.
- The provider MUST fit Principle VII, its exception included.

Rationale: a model can misread a question, and a wrong appointment found at the airport costs
more than one extra tap.

### V. Stable Contract for the Android App

The only client is the family's Android app (an Expo APK), used online.

- The API MUST NOT implement offline sync or conflict resolution. Concurrent edits resolve as
  last write wins.
- A change to an endpoint the installed APK uses MUST stay backward compatible (add fields or
  endpoints, never rename or remove them), unless it ships together with a new APK build
  installed on the family's phones.
- Every field a request may carry is validated, and a request with an unknown field is
  rejected. Every endpoint and its payloads are documented in the API docs.
- Errors come only from each module's catalog of prebuilt errors, each with a stable id and a
  message (see CLAUDE.md). Never an ad-hoc exception.
- Text the user sees (error and validation messages, emails, PDF exports, AI answers) is in
  Brazilian Portuguese. Code, comments, logs and commits are in English.

Rationale: an APK on a phone cannot be redeployed with the API, so the contract has to hold.

### VI. Explicit Schema, Explicit Time

- Schema changes happen only through migrations: automatic schema sync stays off, and every
  entity change ships with a generated migration, reviewed and committed in the same pull
  request.
- Deploys never run migrations. Migrations run by hand against production when a change ships.
- Migrations MUST be additive (compatible with the code already deployed), so they can run
  before the merge that deploys the code using them. Removing or renaming a column takes two
  releases.
- Primary keys are UUIDs, and emails are stored lowercased.
- Instants are stored as `timestamptz`. Every trip has the IANA time zone of its destination
  (for example `America/Sao_Paulo`), validated when it is set, and times are shown in that
  zone. The API returns the trip's zone with its times, and day boundaries (which day an
  appointment belongs to, what "today" is), the "Today" endpoint and the PDF export use the
  trip's zone, never the server's or the phone's.

Rationale: a deploy cannot fix the production schema, and a server in UTC or a phone that
changed zones would put appointments on the wrong day.

### VII. Serverless-Safe, Zero-Cost Runtime

- Production runs as a Vercel serverless function, not the local server. App-wide setup
  (middleware, pipes, filters, CORS, API docs) lives in the setup both entry points share, or
  it does not apply in production.
- The API MUST NOT depend on state that survives between requests in memory or on the local
  disk, nor on background workers, cron jobs, queues or websockets. Work, including PDF
  generation and LLM calls, finishes within the request.
- Every environment variable is validated at boot (boot fails when a required one is missing)
  and documented in the example environment file.
- Files that must ship with the build, such as email templates, are declared as build assets.
- Infrastructure costs nothing: the free plans of Vercel, Neon and an SMTP provider. A
  dependency on a paid service, or on one that asks for a card, MUST NOT be added, with one
  exception: the LLM provider of the AI chat may be a paid service, under a hard monthly limit
  of US$5 set at the provider, so that going over it refuses requests instead of billing. Every
  other dependency stays free.
- The security baseline stays on: secure HTTP headers, protection against HTTP parameter
  pollution, the CORS allow list, global rate limiting and tighter limits on the login
  endpoints.

Rationale: on a serverless free tier, anything that needs a long-lived process or money fails
silently in production.

### VIII. Tested and Green Before Merge

- Every change in behavior ships with unit tests that cover the success path, the failure
  paths and the boundaries: invalid input, limits, the allow-list branch, day boundaries across
  time zones and, for the AI, that nothing is written without confirmation.
- Unit tests MUST NOT need a database, an email provider or an LLM provider: those are mocked.
  Integration tests are optional, need a database and do not run in CI.
- A pull request merges only with CI green: lint, format, unit tests and build.
- The project's own tooling follows the same rule: a change to a Claude Code hook ships with
  its tests updated.

Rationale: with a single developer and no QA, the test suite is what catches a regression
before the family does.

## Technology Stack and Constraints

- Runtime: Node.js 22+, TypeScript, NestJS 11.
- Data: Postgres on Neon (pooled connection, TLS), TypeORM.
- Auth: passwordless. A 6-digit code sent by email is exchanged for a JWT, and the user row is
  created on the first successful login.
- Email: SMTP with server-rendered templates.
- Hosting: a Vercel serverless function, deployed by Vercel's Git integration on every push to
  `main`.
- Client: the family's Android app, built with Expo and installed as an APK.
- AI (stretch goal): OpenAI's API, called only from the backend, under the cap of Principle VII.

A new runtime dependency is justified in the plan of the feature that needs it.

## Development Workflow

- Every change happens on a branch and reaches `main` through a pull request. Nothing is
  committed directly on `main`.
- Commits follow Conventional Commits. Branch names follow the `type/name` pattern defined in
  CLAUDE.md. A git hook enforces both.
- Only the human changes `main` (merge, reset, rebase).
- A pull request merges only with CI green (Principle VIII).
- Features follow the Spec Kit flow: specify, clarify when needed, plan, tasks, implement.
  Before the pull request, the reviewer agent checks the change against its spec and
  CLAUDE.md.

## Governance

- This constitution overrides every other practice in the repository. CLAUDE.md is the runtime
  guidance for agents and holds the operational detail (commands, file names, naming
  patterns). It MUST NOT contradict this constitution. When they disagree, the same pull
  request fixes one of them.
- Amendments are pull requests that change this file, bump the version and are merged by the
  human owner. The Sync Impact Report is removed before the commit.
- Versioning follows semver. MAJOR is for removing or redefining a principle, MINOR for a new
  principle or section or materially expanded guidance, PATCH for clarifications and wording.
- Compliance: the plan's Constitution Check MUST pass. A violation is justified in the plan's
  Complexity Tracking table, or the plan changes. Reviews check the principles above.
- Principle III MUST be amended by 2026-12-31 to set the scope horizon after the trip.

**Version**: 1.7.0 | **Ratified**: 2026-12-04 | **Last Amended**: 2026-12-17
