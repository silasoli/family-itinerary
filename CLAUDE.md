# CLAUDE.md

# Commands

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
npm run test:hooks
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

# Decisions

- Code, comments, logs and commits are in English. Text the end user sees is
  in Brazilian Portuguese: API error messages, DTO validation messages, emails.
- Comments explain why, never what: only for non-obvious decisions, invariants
  and workarounds. No comments that restate the code, and no JSDoc on
  self-explanatory methods.
- GitHub issues, sub-issues and the project board are written in Brazilian
  Portuguese. Code, commits, PRs and docs stay in English.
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
- Starting a feature: after a `/clear`, `/feature` takes an issue (`#N`), or
  a description it turns into one, from `/speckit-specify` to
  `/speckit-analyze` on a `feat/N-<name>` branch, with the `spec-reviewer` and,
  when it asks, `/speckit-clarify`. It stops for an ok after the spec, the
  plan and the tasks, commits the spec's folder, and moves the card from
  "Spec" to "Em andamento", ready for `/next-task`.
- Implementing a feature: `/next-task` replaces Spec Kit's
  `/speckit-implement`. Each run does one task of `tasks.md`: tests from the
  spec before the code, implementation until they pass, and one commit. Once
  every task is done, have the `reviewer` subagent compare the diff with the
  feature's `spec.md` and CLAUDE.md, fix what it reports and show its report.

# Working style

- Every step ends with a summary of at most 10 lines and one question.
  Details live in the files (spec, plan, tasks), not in the chat.
- Decisions are asked one at a time with AskUserQuestion, each with a
  recommended option and a one-line reason. Never ask what you can find in
  the code.
- Never run more than one task or one phase without the user's ok.

# Git

These conventions are enforced by a Claude Code `PreToolUse` hook on Bash
(`.claude/hooks/check-git-conventions.mjs`) — no husky, no commitlint. A
violation blocks the command and explains what was expected. The hook has its
own tests (`.claude/hooks/check-git-conventions.test.mjs`, `npm run test:hooks`).
Update them along with any change to the hook.

## Branches

- Never commit directly on `main`. Work on a branch and open a PR.
- Changes to `main` are made only by the human. While `main` is checked out,
  Claude may not run `git merge`, `git reset` or `git rebase` (nor
  `git commit`); the hook blocks them. When `main` needs one of these, Claude
  stops and asks the human to run it with `!` in the prompt, e.g.
  `! git merge --no-ff <branch>`.
- Every branch starts from a GitHub issue (see below) and carries its number
  right after the type. Branch names must match:
  `^(feat|fix|chore|refactor|test|docs)/\d+-[a-z0-9-]+$`
- Examples: `feat/3-trips` (issue #3), `chore/7-local-postgres` (issue #7).
- Create with `git switch -c <name>` / `git checkout -b <name>` /
  `git branch <name> [<start-point>]`.

## Commits

- The message must match
  `^(feat|fix|chore|refactor|test|docs|ci|build|perf)(\([a-z0-9-]+\))?: .+$`
  and end with `(#N)`, the issue number of the branch.
- The whole message, `(#N)` included, is at most 72 characters.
- Example: `feat(trips): add trip crud (#3)`
- Branches created before issue numbers became mandatory carry none, and their
  commits need no `(#N)`.
- Pass it with a single `-m "<message>"`.

## Issues and the project board

- All work starts from an issue. When a request is not an existing issue,
  first create one in Brazilian Portuguese with the "tarefa técnica" label,
  add it to the "Family Itinerary" project as "Em andamento", and use its
  number in the branch name.
- When work on an existing issue starts, move its card to "Em andamento".
- When the PR opens (in English, with `Closes #N` in the description), move
  the card to "Em revisão".
- Labels: "funcionalidade" for what the family uses in the app, and
  "tarefa técnica" for technical work.
