# CLAUDE.md

The family's itinerary: the API (`itinerary-api`, NestJS on Vercel) and the
Android app (`itinerary-app`, Expo). Each has its own `CLAUDE.md` with its
commands, pitfalls and decisions: read it before working there.

# Commands

Every npm command runs inside a project; the root has no `package.json`.

```bash
docker compose up -d                     # local Postgres, from any folder here
node --test ".claude/hooks/*.test.mjs"   # hook tests, from the root (Node 22+)
```

# Pitfalls

- The Stop hook treats every top-level folder with a `package.json` as a
  project, and runs its type check, linter and unit tests from inside it.
- The format hook uses the Prettier of the edited file's project. Files outside
  a project (`specs/`, root docs, `.claude/`) are not formatted.
- `docker-compose.yml` pins `name: itinerary-api`: the database's volume
  carries that name, so changing it starts an empty database.
- `specs/` is at the root. Specs 001 to 005 were written when the API was the
  whole repository: their code paths (`src/`, `tests/`) are relative to
  `itinerary-api/`. New specs write paths from the root.
- The app's first commits end with `(#1)`, the number of its issue in the old
  `itinerary-app` repository, not of #1 here.

# Decisions

- The API and the app are independent npm projects: no workspaces, no shared
  package, no root `package.json`. Each keeps its own Prettier config and
  `.gitignore`.
- The HTTP contract lives in `specs/*/contracts/`. A change to it changes the
  spec, the API and the app together.
- Code, comments, logs and commits are in English. Text the end user sees is
  in Brazilian Portuguese: API error messages, DTO validation messages, emails.
- Comments explain why, never what: only for non-obvious decisions, invariants
  and workarounds. No comments that restate the code, and no JSDoc on
  self-explanatory methods.
- GitHub issues, sub-issues and the project board are written in Brazilian
  Portuguese. Code, commits, PRs and docs stay in English.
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

These conventions are enforced by a Claude Code `PreToolUse` hook on Bash and
PowerShell (`.claude/hooks/check-git-conventions.mjs`) — no husky, no
commitlint. A violation blocks the command and explains what was expected, and
so does a failure of the hook itself. The hook has its own tests
(`.claude/hooks/check-git-conventions.test.mjs`, `node --test ".claude/hooks/*.test.mjs"`).
Update them along with any change to the hook.

## Branches

- Never commit directly on `main`. Work on a branch and open a PR.
- Changes to `main` are made only by the human. While `main` is checked out,
  Claude may not run `git merge`, `reset`, `rebase`, `pull`, `cherry-pick`,
  `revert` or `am` (nor `git commit`); the hook blocks them. When `main` needs
  one of these, Claude stops and asks the human to run it with `!` in the
  prompt, e.g. `! git merge --no-ff <branch>`. The exception is
  `git pull --ff-only`, with no other argument.
- To switch branches and commit in one call, join the commands with `&&`:
  after `;` or a line break, the hook assumes the switch may have failed.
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
