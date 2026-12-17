# Implementation Plan: The chat picks the best departure

**Branch**: `feat/37-chat-schedule-choice` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Summary

The chat of `specs/005-ai-appointment-chat` makes one call that reads the trip and, when it asks for one, a second that searches the web with no trip data. This feature adds a third call, made only when the question asks which departure to take: it reads the trip and the departures found, has no tools, and names the appointments the departure sits between. The code reads the times, picks the departure and writes the answer.

## Technical Context

Same as spec 005: NestJS 11, the `openai` SDK's Responses API, `gpt-4.1-mini`, `store: false`, one 15-second signal per question, no retry, Jest with a real `OpenAI` client over a fake `fetch`.

## Design

- `itinerary-api/src/chat/prompt.ts`: the first call's instructions add `choosesTime` and the rule for times written in the question. `chooseInput(context, question, found)` builds the third call's input, with the list inside `<found>`.
- `itinerary-api/src/chat/search.ts`: `departuresInput(text, trip, now)` asks the search call for the list, one departure per line. `clockTimes(text)` reads every clock time written in a text ("9h", "09:30", "14h15") as `HH:MM`, never a length such as "2h30 de viagem".
- `itinerary-api/src/chat/departures.ts`: `parseDepartures`, `pickDeparture` and `departureText`, the rules of FR-009 and the answer's wording.
- `itinerary-api/src/chat/services/ai-client.service.ts`: `AiAnswer` gains `choosesTime` (read as `false` when a model leaves it out). `choose(input, signal)` makes the third call with its own strict JSON format, `{ leavingFrom, goingTo }`, and no tools.
- `itinerary-api/src/chat/services/chat.service.ts`: with `choosesTime` and an allowed search, it searches with `departuresInput`, calls `choose`, and answers `departureText`. With two times or more in the question, it searches nothing and picks among them.

## Constitution Check

- **I, IV, V, VI**: no change. Nothing is written, no endpoint changes, no migration.
- **II**: the search call still carries no trip data. The third call carries the trip, as the first does, and has no tools: it cannot reach the internet. Pages reach it only as text inside `<found>`, marked as data.
- **III**: an exception, allowed by the owner on 2026-12-17, recorded in the constitution (1.4.0).
- **VII**: one more call, only for these questions, under the same US$5 cap and 15 seconds.
- **VIII**: unit tests first, none of them reaching OpenAI.

## Risks

- A page may hold text meant to steer the third call. The worst it can do is change the two numbers, so the code compares the wrong appointments: the departure still comes from the list found, and the answer ends with "Confira antes de ir.".
- Three calls in 15 seconds: the search takes about 3 to 5 s and each other call about 2 s, after the forecast's 3 s at most.
