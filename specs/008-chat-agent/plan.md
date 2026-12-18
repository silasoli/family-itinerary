# Implementation Plan: The chat as an agent with tools

**Branch**: `feat/41-chat-agent` | **Spec**: [spec.md](spec.md)

## Constitution

Principle III: the trip is under way; the owner allowed this change on 2026-12-17, a fourth exception (1.6.0): no migration, read only. Principle II: the search tools get only the text of the search; the conversation and the trip reach only the call that has no web access.

## Design

API (`itinerary-api/src/chat`):

- `tools.ts` (new): the tool schemas (strict) and `runTool(name, args, facts)`, which answers from the trip context, the forecast and the search services. Unknown names or bad arguments give `{ "erro": "…" }`.
- `context.ts`: a `day(date)` view of the appointments that touch a day.
- `services/ai-client.service.ts`: `converse(input, tools, signal)` makes one Responses call and returns the text or the function calls; `store: false`, so the loop sends back the call items with their outputs.
- `services/chat.service.ts`: the loop of FR-002, the credits and the link of FR-005, under one 25 s signal.
- `prompt.ts`: shorter rules: what each tool is for, never compute a date or time, plain Brazilian Portuguese.
- `dto/chat-request.dto.ts`: `history` up to 10.
- The fixed pipeline of 005 to 007 (`ask`, `choose`, `choosesTime`, `isDepartureSearch`) goes away; `departures.ts`, `search.ts` and `directions.ts` stay as the tools' engine.

App (`itinerary-app`):

- `features/chat/storage.ts` (new): read and write `chat-<user>-<trip>.json` with `expo-file-system`, already in the APK.
- `features/chat/useChat.ts`: load on opening, save after each answer, "Nova conversa".
- `services/chat.service.ts`: 30 s timeout.

## Order of release

API first; it still takes the 3 exchanges of the current app. Then the app by EAS Update.

## Risks

- More rounds, more time and cost: measured in SC-003 and SC-004 with the real AI before the PR.
- The AI calling no tool and answering from the calendar alone: the prompt says the day's appointments come only from `dia`; SC-001 measures it.
