---
name: feature
description: Takes one feature from its issue, or from a description that becomes one, through spec, review, plan, tasks and analysis on its own branch, stopping for the user's ok after each stage. Leaves it ready for /next-task and writes no production code.
argument-hint: '#<issue> | <feature description>'
disable-model-invocation: true
---

Take one feature from its issue to a `tasks.md` ready for `/next-task`. Write
only the issue, its card, `.specify/feature.json` and the feature's folder in
`specs/`: no production code, no tests.

## The board

The "Family Itinerary" project of `silasoli`, number 1:

| What                  | Id                               |
| --------------------- | -------------------------------- |
| Project               | `PVT_kwHOA7qyEc4BurGC`           |
| Status field          | `PVTSSF_lAHOA7qyEc4BurGCzhsuc_I` |
| "Spec" option         | `cb2f101d`                       |
| "Em andamento" option | `3057c723`                       |

To move issue N's card, take the card's id from
`gh project item-add 1 --owner silasoli --url <issue url> --format json --jq .id`,
which adds the issue when the board lacks it and otherwise returns the card it
already has. Then run
`gh project item-edit --id <card> --project-id PVT_kwHOA7qyEc4BurGC --field-id PVTSSF_lAHOA7qyEc4BurGCzhsuc_I --single-select-option-id <option>`.

## 1. Issue and branch

1. If `git status --porcelain` lists anything, say so and stop: the branch
   must start clean, so that the spec's commit holds only its own files.
2. With no argument, ask for an issue or a description, and stop.
3. An argument that starts with `#N` names an existing issue: read it with
   `gh issue view N --json number,title,body,state,url`. If it does not exist
   or is closed, say so and stop. Its title and body, plus any text after
   `#N`, are the feature's description.
4. Any other argument is the feature's description. Create its issue in
   Brazilian Portuguese, as CLAUDE.md asks:
   - the title names the feature in a few words, like "PDF do dia" or
     "Tela Hoje";
   - the body opens with `**Entrega:**` and what the family gets, in one
     sentence, followed by the description;
   - the label is "funcionalidade";
   - create it with `gh issue create --body-file` from a UTF-8 file, so the
     accents survive.
5. Pick the feature's name: 2 to 4 English words in kebab case, like `day-pdf`
   or `today`. It names the branch, the folder in `specs/` and the commit's
   scope.
6. Run `git fetch origin`, then check that no branch carries the issue's
   number yet: `git branch -a --list "*/N-*"` must print nothing. If it prints
   a branch, name it and stop.
7. Move the card to "Spec".
8. Run `git switch --no-track -c feat/N-<name> origin/main`. It starts from
   the updated main and leaves the local `main`, which only the human changes,
   as it is.

## 2. Spec

1. The folder is `specs/NNN-<name>`, where NNN is the highest number among the
   folders of `specs/` plus one, in three digits.
2. Run `/speckit-specify` with the Skill tool. Its args are the feature's
   description, then a last line `SPECIFY_FEATURE_DIRECTORY=specs/NNN-<name>`:
   its step 3 takes a folder given in the argument as it is. The spec is in
   English, like the earlier ones, whatever the description's language.
3. Check that `.specify/feature.json` names `specs/NNN-<name>`. If it names
   another folder, say which and stop: `/speckit-plan` and the steps after it
   find the feature there.
4. Run the `spec-reviewer` subagent on `specs/NNN-<name>/spec.md`. Ask it also
   to check that the spec says how what the family sees looks (a screen, a
   PDF, an email), not only what it holds: the first spec of the day's PDF
   (#6) left its layout out, and the layout was redone after the first PDFs
   were read.
5. If its last line says `Run /speckit-clarify: yes`, run `/speckit-clarify`
   with the Skill tool, with the reviewer's points as its args. If it says
   `no`, give its reason in one line.
6. Stop.

## 3. Plan

1. Run `/speckit-plan` with the Skill tool.
2. Stop.

## 4. Tasks and analysis

1. Run `/speckit-tasks` with the Skill tool.
2. Run `/speckit-analyze` with the Skill tool. It only reads: apply none of
   the edits it offers without the user's ok.
3. If it reports a CRITICAL or HIGH finding, stop here: list those findings,
   one line each, with where they are. Leave the card in "Spec" and commit
   nothing. Once they are fixed, run `/speckit-analyze` again before going on.
4. Commit the feature's folder alone (`git add specs/NNN-<name>`) with one
   `-m "docs(<name>): add spec, plan and tasks (#N)"`, at most 72 characters,
   as the Git section of CLAUDE.md asks. Git ignores `.specify/feature.json`.
   Never push.
5. Move the card to "Em andamento".
6. Stop, and end by saying that the next step is `/next-task`.

## Stops

- Each stop is a summary of at most 5 lines: what the stage produced and
  where, what it settled and what is still open. Then one question asking for
  the ok to go on, and wait for it. The last stop asks nothing: it hands over
  to `/next-task`, which the user runs.
- The Spec Kit skills end by suggesting the next command. Ignore that: the
  stops above decide when the next stage runs.
- If a Spec Kit skill or script fails, show its error and stop.

## Left to the other steps

- The issue's checklist of tasks: `/next-task` writes it on its first run.
- The code, the tests and the PR: `/next-task`, one task at a time, then the
  `reviewer` subagent, as CLAUDE.md describes.
