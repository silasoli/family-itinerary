# CLAUDE.md

# Commands

```bash
npm install
cp .env.example .env     # fill it in: boot fails without DATABASE_URL and JWT_SECRET

npm run build
npm run lint:check
npm run format:check
npm run test:unit
npm run test:hooks

# one test file
npx jest --config ./jest.unit.config.js tests/unit/auth/services/otp.service.unit.spec.ts

npm run migration:generate -- src/database/migrations/<Name>
npm run migration:run
```

# Pitfalls

- `test:int` needs a reachable database (`DATABASE_URL`) and does not run in
  CI. `test:unit` needs neither a database nor SMTP.
- `synchronize` is off, both in the app and in the CLI. Every schema change
  needs a migration generated and committed. Deploys never run migrations, so
  run `migration:run` against production by hand when shipping one.
- The CLI DataSource (`src/database/data-source.ts`) lists entities explicitly,
  unlike the app (`autoLoadEntities`). Add a new entity there too, or
  `migration:generate` won't see it.
- No migration exists yet: a fresh database has no tables until the first one
  is generated and run.
- `migration:generate` and `migration:run` hit the database in `DATABASE_URL`.
  Neon requires TLS; set `DATABASE_SSL=false` only for a local plain Postgres.
- Vercel runs `src/serverless.ts`, never `main.ts`. App-wide setup (middleware,
  pipes, filters, CORS, Swagger) goes in `configureApp()` in `src/bootstrap.ts`,
  or it silently won't apply in production.
- Email templates reach `dist` only through the `nest-cli.json` assets glob
  (`mailer/templates/**/*.ejs`). A template anywhere else won't ship.
- The global `ValidationPipe` uses `whitelist` + `forbidNonWhitelisted`: a DTO
  property without a class-validator decorator is rejected with a 400 when a
  client sends it. Decorate every field a request may carry.

# Decisions

- Code, comments, logs and commits are in English. Text the end user sees is
  in Brazilian Portuguese: API error messages, DTO validation messages, emails.
- GitHub issues, sub-issues and the project board are written in Brazilian
  Portuguese. Code, commits, PRs and docs stay in English.
- Auth is passwordless: an emailed OTP code exchanged for a JWT. Only addresses
  listed in `ALLOWED_EMAILS` can log in, and the user row is created on the
  first successful login. An address that is not on the list gets the same
  answers as a wrong code, so the API never reveals who is on it.
- Errors: each module keeps `constants/<module>.errors.ts` exporting
  `<MODULE>_ERRORS`, prebuilt Nest exceptions with `{ id, message }` (`AUTH-001`,
  `MAIL-001`...). Throw those (`throw AUTH_ERRORS.INVALID_LOGIN`), never an
  ad-hoc `new XxxException(...)`.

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
- Branch names must match:
  `^(feat|fix|chore|refactor|test|docs)/(\d+-)?[a-z0-9-]+$`
- A branch made for a GitHub issue carries its number right after the type:
  `feat/3-trips` for issue #3.
- Examples: `feat/3-trips`, `fix/otp-expiry`, `chore/claude-setup`.
- Create with `git switch -c <name>` / `git checkout -b <name>` /
  `git branch <name> [<start-point>]`.

## Commits

- The message must match
  `^(feat|fix|chore|refactor|test|docs|ci|build|perf)(\([a-z0-9-]+\))?: .{1,72}$`
- Example: `feat(auth): add email otp login`
- On a branch with an issue number, the message must end with `(#N)`, the
  branch's number: `feat(trips): add trip crud (#3)`. The 72-character limit
  covers the whole summary, `(#N)` included. On a branch without a number,
  nothing changes.
- Pass it with a single `-m "<message>"`.

## Issues and the project board

- When work on an issue starts, move its card on the "Family Itinerary"
  project to "Em andamento".
- When its PR opens (in English, with `Closes #N` in the description), move
  the card to "Em revisão".
