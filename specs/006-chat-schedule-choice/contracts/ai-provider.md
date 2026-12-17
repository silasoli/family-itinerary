# Contract: the third call (picking a departure)

Adds to [`specs/005-ai-appointment-chat/contracts/ai-provider.md`](../../005-ai-appointment-chat/contracts/ai-provider.md).

## First call

The strict JSON format gains `choosesTime: boolean`, required: true when the question asks which of several departures (bus, train, ferry, transfer, tour) to take. A reply without it is read as `false`, so that another `OPENAI_MODEL` keeps answering.

## Search call, for departures

Same request as the search of spec 005 (`web_search`, `tool_choice: "required"`, the trip's zone), with other instructions: list the departures of the day asked, one per line, `HH:MM` it leaves, `HH:MM` it arrives or how long it takes, who runs it, where it leaves from. At most 12 lines. Nothing about the trip but the destination, the date and time there and the search.

## Third call

- No `tools`. `store: false`, the question's signal, `maxRetries: 0`, `max_output_tokens` 400.
- Input: instructions, then `<trip_data>` (the context of the first call), `<question>` and `<found>`, each escaped as in spec 005.
- Strict JSON format `chosen_departure`: `{ "leavingFrom": integer | null, "goingTo": integer | null }`, numbers of appointments in the context.
- A reply that is not this shape is nothing usable (`null`). A number that is not in the context counts as null. Failures map to `CHAT-001` as the other calls do. The log line has `call: "choose"`.
