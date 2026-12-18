# CLAUDE.md

The API. The root `CLAUDE.md` holds what both projects share: language,
workflow and git.

# Commands

From this folder; `docker compose` finds the `docker-compose.yml` of the root.

```bash
npm install
cp .env.example .env     # fill it in: boot fails without DATABASE_URL and JWT_SECRET
docker compose up -d     # local Postgres (docker-compose.yml): start it before start:dev
docker compose --profile tools up -d   # Postgres + pgAdmin on http://localhost:5050
npm run migration:run    # creates the tables; once per fresh database
npm run start:dev

npm run build
npm run lint:check
npm run format:check
npm run test:unit
npm run test:scripts

# one test file
npx jest --config ./jest.unit.config.js tests/unit/auth/services/otp.service.unit.spec.ts

npm run migration generate <Name>   # PascalCase; written to src/database/migrations
npm run migration create <Name>     # empty migration
npm run migration:run
```

# Pitfalls

- `test:int` needs a reachable database (`DATABASE_URL`; locally,
  `docker compose up -d`) and does not run in CI. `test:unit` needs neither a
  database nor SMTP.
- `synchronize` is off, both in the app and in the CLI. Every schema change
  needs a migration generated and committed. Deploys never run migrations, so
  run `migration:run` against production by hand when shipping one.
- The CLI DataSource (`src/database/data-source.ts`) lists entities explicitly,
  unlike the app (`autoLoadEntities`). Add a new entity there too, or
  `migration generate` won't see it.
- `scripts/migration.mjs` (`npm run migration`) has its own tests
  (`scripts/migration.test.mjs`, `npm run test:scripts`, run in CI). Update
  them along with any change to the script.
- A fresh database (local or Neon) has no tables until `npm run migration:run`:
  the app never creates them. The first migration, `InitSchema`, also creates
  the `uuid-ossp` extension that the UUID primary keys use.
- `migration generate` and `migration:run` hit the database in `DATABASE_URL`.
  The local Postgres from `docker compose up -d` has no TLS, so `.env.example`
  sets `DATABASE_SSL=false`. Neon requires TLS: leave `DATABASE_SSL` unset
  there.
- The Vercel project's Root Directory is `itinerary-api`: `vercel.json` and
  its paths are relative to this folder.
- Vercel runs `src/serverless.ts`, never `main.ts`. App-wide setup (middleware,
  pipes, filters, CORS, Swagger) goes in `configureApp()` in `src/bootstrap.ts`,
  or it silently won't apply in production.
- Email templates reach `dist` only through the `nest-cli.json` assets glob
  (`mailer/templates/**/*.ejs`). A template anywhere else won't ship.
- The PDF fonts reach `dist` the same way, through `pdf/fonts/**/*`. A font
  anywhere else won't ship.
- `pdfkit` stays on 0.20: 0.21 needs `fontkit` 3, which is ESM only, and
  Jest's CommonJS runtime can't load it. Moving up means running Jest with ESM
  first.
- The global `ValidationPipe` uses `whitelist` + `forbidNonWhitelisted`: a DTO
  property without a class-validator decorator is rejected with a 400 when a
  client sends it. Decorate every field a request may carry.
- The pipe also runs with `transform: true`, so handlers get the DTO instance
  with its `@Transform`s applied (trimming, for one), and with
  `stopAtFirstError`, so each field reports only its first failing rule.
  TypeScript applies stacked decorators bottom-up: put the presence check
  (`@IsNotEmpty`) closest to the property, or compose the rules with
  `applyDecorators`, which runs them in the order written
  (`src/common/validation/fields.ts`).
- Appointment times are a `date` plus a `time(0)` column (`startDate` and
  `startTime`, `endDate` and `endTime`), never `timestamp`: `pg` and TypeORM
  turn a `timestamp` into a `Date` in the process's zone, which moves the
  clock time. The API exchanges them as `YYYY-MM-DDTHH:MM`, and they compare
  as strings (`src/appointments/local-time.ts`).
- Trip and appointment writes (not deletes) call `lockItineraryWrites`
  (`src/common/database/itinerary-lock.ts`) first, before any row lock: the
  opposite order can deadlock. It is transaction-scoped, the only kind that
  works behind Neon's PgBouncer.
- Express 5 parses `req.query` again at each read, so `configureApp()` pins
  one copy before `hpp`, or `hpp` could not keep the last value of a repeated
  parameter.

- `new OpenAI()` throws without a key, so the client exists only when
  `OPENAI_API_KEY` is set; without one the chat answers `CHAT-001` and the rest
  of the API works.
- Unit tests never call OpenAI or Open-Meteo: a real `OpenAI` client runs over
  a fake `fetch` (`tests/unit/chat/helpers/openai-fake.ts`). Asking the real
  AI costs money against the US$5 cap.
- An antivirus that intercepts TLS makes Node refuse OpenAI and Open-Meteo
  ("unable to verify the first certificate"): the chat answers `CHAT-001` at
  once. Start the API with `NODE_OPTIONS=--use-system-ca`.

# Decisions

- Auth is passwordless: an emailed OTP code exchanged for a JWT. Only addresses
  listed in `ALLOWED_EMAILS` can log in, and the user row is created on the
  first successful login. An address that is not on the list gets the same
  answers as a wrong code, so the API never reveals who is on it.
- Errors: each module keeps `constants/<module>.errors.ts` exporting
  `<MODULE>_ERRORS`, prebuilt Nest exceptions with `{ id, message }` (`AUTH-001`,
  `MAIL-001`, `TRIP-001`, `APPT-001`...). Throw those
  (`throw AUTH_ERRORS.INVALID_LOGIN`), never an ad-hoc `new XxxException(...)`. A refusal whose message varies is a catalog
  function with a fixed id (`COMMON_ERRORS.INVALID_FIELDS(messages)`,
  `VAL-001`). Shared prefixes: `VAL` (field validation), `REQ` (request
  errors), `SRV` (server). `AllExceptionsFilter` gives an error that reaches
  it without an id (unknown route, malformed JSON, throttling, a crash) a
  `REQ-*` or `SRV-003` entry, so no answer leaves without one.
- Trips take only Brazil's 16 IANA time zones
  (`src/trips/constants/brazil-time-zones.ts`), in any letter case, saved as
  IANA spells them. A trip abroad means widening that list and its test.
- An appointment's start and end are the clock at the destination, read in
  the trip's current zone. Changing the zone keeps them as written, and is
  refused (`TRIP-003`) when one no longer exists there because of daylight
  saving. A trip's dates can't leave an appointment outside (`TRIP-004`).
- One trip at a time: two trips share at most the day one ends and the next
  starts, and never start on the same day (`TRIP-005`). Appointments of
  different trips never overlap in time, compared as moments in each trip's
  zone (`APPT-005`, and `TRIP-006` on a zone change).
- Today (`GET /today`) reads the clock once per request, through the `Clock`
  provider, and each trip's zone decides its date and current time. Tests
  replace `Clock` and set `process.env.TZ` far from UTC.
- The day's PDF (`GET /trips/:id/pdf?date=`) is built with pdfkit and DejaVu
  Sans inside the request, and never stored. Every text from the family goes
  through `printable` (`src/pdf/printable-text.ts`): a character outside the
  supported set, emoji included, is left out with the space it would double,
  never drawn as a "□".
- The chat (`POST /trips/:id/chat`) answers questions and writes nothing,
  through OpenAI's Responses API with `store: false`, under a US$5 monthly hard
  limit set at OpenAI. The code decides the facts (the calendar, the next
  appointment, the time to leave, the Google Maps link) and the AI only writes
  the text: rules in the prompt alone were not reliable.
- The chat's weather comes from Open-Meteo, which receives only the trip's
  destination. A forecast that fails never fails the question.
- The chat is an agent: the AI calls read-only function tools
  (`src/chat/tools.ts`) in up to 4 rounds, and a 5th call has none. Each tool
  returns facts the code worked out, as JSON. The trip data sent up front is
  only the summary and the calendar: the AI asks `dia` for a day, since
  reading a whole list it left out a check-out. One 25 s deadline covers the
  whole question (Vercel allows 30; the app waits 30).
- The web search is a separate call to the AI (`pesquisar`,
  `horarios_transporte`), which receives no trip data and no history, only the
  search, the destination and the clock there. The code refuses a search that
  holds a booking code or the name of a lodging of the trip, unless it is the
  destination's name. Never give `web_search` to the call that reads the trip.
- Asked which bus, train or transfer to take, the AI names the appointments
  around the departure and the code picks one (`src/chat/departures.ts`): the
  AI got the clock times wrong when it picked. Two times or more written in the
  question are the options, with no search. The code's pick goes to the family
  as written, with no further round: the AI changed times when it retold it.
- The chat keeps no conversation: the app keeps it on the phone and sends the
  last 10 exchanges in `history`, which the search never reads. Keeping it on
  the server is issue #42.
