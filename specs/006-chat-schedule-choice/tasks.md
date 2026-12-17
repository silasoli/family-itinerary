# Tasks: The chat picks the best departure

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [contracts/ai-provider.md](./contracts/ai-provider.md)

**Tests**: written before the code, failing first. None reaches OpenAI.

- [x] T001 Constitution 1.4.0: the owner's exception to Principle III for #37 (`.specify/memory/constitution.md`)
- [x] T002 Tests and code of the instructions, `chooseInput`, `departuresInput` and `timesIn` (`itinerary-api/src/chat/prompt.ts`, `itinerary-api/src/chat/search.ts`, their tests in `itinerary-api/tests/unit/chat/`)
- [x] T003 Tests and code of `choosesTime` and `AiClient.choose` (`itinerary-api/src/chat/services/ai-client.service.ts` and its test)
- [x] T004 Tests and code of the flow in `ChatService.answer` and of `itinerary-api/src/chat/departures.ts`: search, choice, the code's pick, fallbacks (`itinerary-api/src/chat/services/chat.service.ts` and its test)
- [x] T005 Real AI, locally: SC-001 and SC-002, and the questions of spec 005 that must not change
- [ ] T006 `itinerary-api/CLAUDE.md` and `itinerary-api/README.md`: the third call
