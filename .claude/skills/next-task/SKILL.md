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
- Read what the task points to: its user story in `spec.md`, and the parts of
  `plan.md`, `data-model.md`, `contracts/` and `research.md` it cites.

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

## 4. Check, mark and commit

1. Run the checks of the Stop hook (`.claude/hooks/stop-checks.mjs`):
   `npm run typecheck`, `npm run lint:check` and `npm run test:unit`. Fix until
   all pass. Run them yourself: after the commit the tree is clean, and the
   hook skips them.
2. Mark the task `[X]` in `tasks.md`, so the mark goes into the same commit.
3. Commit only the files of this task, with one `-m` that follows the Git
   section of `CLAUDE.md`: `type(scope): message (#N)`, at most 72 characters.
   Never push.
4. In the issue's body, check the line of this task (the one with its id), with
   `gh issue edit`. If the body has no line for it, add none, and say so in the
   summary.

## 5. Report and stop

At most 5 lines: what changed and where, the commit, and anything left open.
Then stop. Never start the next task: the user runs `/next-task` again.
