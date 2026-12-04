# Git

These conventions are enforced by a Claude Code `PreToolUse` hook on Bash
(`.claude/hooks/check-git-conventions.mjs`) — no husky, no commitlint. A
violation blocks the command and explains what was expected.

## Branches

- Never commit directly on `main`. Work on a branch and open a PR.
- Changes to `main` are made only by the human. While `main` is checked out,
  Claude may not run `git merge`, `git reset` or `git rebase` (nor
  `git commit`); the hook blocks them. When `main` needs one of these, Claude
  stops and asks the human to run it with `!` in the prompt, e.g.
  `! git merge --no-ff <branch>`.
- Branch names must match:
  `^(feat|fix|chore|refactor|test|docs)/[a-z0-9-]+$`
- Examples: `feat/add-itinerary`, `fix/otp-expiry`, `chore/claude-setup`.
- Create with `git switch -c <name>` / `git checkout -b <name>` /
  `git branch <name>`.

## Commits

- Use [Conventional Commits](https://www.conventionalcommits.org/), written in
  **English**, on a single line:
  `^(feat|fix|chore|refactor|test|docs|ci|build|perf)(\([a-z0-9-]+\))?: .{1,72}$`
- Allowed types: `feat`, `fix`, `chore`, `refactor`, `test`, `docs`, `ci`,
  `build`, `perf`. An optional scope is `(lowercase-with-dashes)`.
- The subject after `type: ` is 1–72 characters. Example:
  `feat(auth): add email otp login`.
- Pass the message with a single `-m "<message>"`. Other forms (`-F`/`--file`,
  `-C`/`--reuse-message`, `--amend`, multiple `-m`, combined flags like `-am`)
  are rejected — use `-m`.

## Attribution

Commit and PR attribution footers are disabled in `.claude/settings.json`
(`attribution.commit` / `attribution.pr` are empty), so commit messages are
just the Conventional Commit line with no trailer.
