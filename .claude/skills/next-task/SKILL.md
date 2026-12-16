---
name: next-task
description: Implements the next unchecked task of the current feature's tasks.md, tests first, in one commit, then stops. Replaces /speckit-implement.
disable-model-invocation: true
---

Implement exactly one task of the current feature, then stop.

## 1. Find the task

- The feature is the `feature_directory` in `.specify/feature.json`. Read its
  `tasks.md`, and take the first line that starts with `- [ ] T`.
- If every task is checked, say so, remind the user of the review step in
  `CLAUDE.md` (the `reviewer` subagent), and stop.
- The issue is the number in the branch name (`feat/5-today` is #5). If the
  branch has no number, say so and stop.
- Read the issue's body (`gh issue view N --json body`). If it has no
  checklist of the tasks, write one before going on, so step 4 has a line to
  check:
  - under a `**Tarefas**` line that names the `tasks.md` path, one line per
    task, in its order, grouped by phase;
  - each line is `- [ ] T001` and what the task does in a few words of
    Brazilian Portuguese, as CLAUDE.md asks of issues;
  - a task already checked in `tasks.md` is checked there too;
  - keep the rest of the body as it is, and write it with
    `gh issue edit N --body-file` from a UTF-8 file, so the accents survive.
  - If the checklist exists but misses a task of `tasks.md`, add that line in
    its place.
  - Say so in the summary of step 2.
- Read what the task points to: its user story in `spec.md`, and the parts of
  `plan.md`, `data-model.md`, `contracts/` and `research.md` it cites. Specs
  001 to 005 name code paths (`src/`, `tests/`) relative to `itinerary-api/`.

## 2. Ask for the go-ahead

Say in at most 3 lines what you will do: the task id, the files, and the tests.
Then ask for the ok, and wait. Touch no file before the user agrees.

## 3. Tests first, then the code

- A task that writes tests: write them from the spec, run them, and check that
  they fail for the reason the task expects.
- A task that changes code: first write or extend the tests that cover it,
  from the spec, unless an earlier task already wrote them. Then implement
  until they pass.
- Docs or configuration only: no tests.
- Do only this task. If it needs something another task owns, stop and say so.
- If the task cannot be done as the plan says (another version, another
  approach, another file), stop before going that way. Explain the deviation
  in at most 2 lines and ask for the ok with AskUserQuestion. If the user
  agrees, record the reason in `plan.md`, next to what it changes, with the
  task id, and commit it with the task. If not, stop.

## 4. Check, mark and commit

1. Run the checks of the Stop hook (`.claude/hooks/stop-checks.mjs`) from the
   folder of each project the task changed. In `itinerary-api`:
   `npm run typecheck`, `npm run lint:check` and `npm run test:unit`. In
   `itinerary-app`: `npm run typecheck`, `npm run lint` and `npm test`. Fix
   until all pass. Run them yourself: after the commit the tree is clean, and the
   hook skips them.
2. Mark the task `[X]` in `tasks.md`, so the mark goes into the same commit.
3. Commit only the files of this task, with one `-m` that follows the Git
   section of `CLAUDE.md`: `type(scope): message (#N)`, at most 72 characters.
   Never push.
4. In the issue's body, check the line of this task (the one with its id), with
   `gh issue edit`.

## 5. Report and stop

At most 5 lines: what changed and where, the commit, and anything left open.
Then stop. Never start the next task: the user runs `/next-task` again.
