# Implementation Plan: Chat follow-ups and every departure

**Branch**: `feat/39-chat-follow-ups` | **Spec**: [spec.md](spec.md)

## Constitution

Principle III: the trip is under way. The owner allowed this change on 2026-12-17, recorded as a third exception (1.5.0). Principle II: the search still gets only `searchFor`; `history` reaches only the two calls with no tools.

## Design

API (`itinerary-api`):

- `src/chat/dto/chat-request.dto.ts`: `history?: ChatExchangeDto[]`, `@ArrayMaxSize(3)`, nested validation, messages in pt-BR.
- `src/chat/prompt.ts`: `chatInput(context, message, history)` adds `<earlier_messages>` before `<question>`; a rule says what they are for. `chooseInput` gets them too. The `choosesTime` rule gains "preciso comprar a passagem de ônibus", "tem ônibus depois do check-out?".
- `src/chat/search.ts`: `isDepartureSearch(searchFor)`.
- `src/chat/departures.ts`: `departureText` adds the other departures, in time order.
- `src/chat/services/chat.service.ts`: passes `history` on, and takes the departure path on `choosesTime || isDepartureSearch(searchFor)`.

App (`itinerary-app`):

- `features/chat/useChat.ts`: builds `history` from the messages shown.
- `services/chat.service.ts`: `apiAskChat(tripId, message, history)`.

## Order of release

The API refuses fields it does not know (`forbidNonWhitelisted`), so the API ships first; the app follows by EAS Update once production answers with `history`.

## Risks

- A web answer in `history` steering the first call: it has no tools, and its `searchFor` is still checked for booking codes.
- Longer input to the first call: at most about 6,500 more characters, well inside the 15 s.
