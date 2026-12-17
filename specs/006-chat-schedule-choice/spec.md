# Feature Specification: The chat picks the best departure

**Feature Branch**: `feat/37-chat-schedule-choice`

**Issue**: #37 (Chat escolhe o melhor horário de transporte)

**Created**: 2026-12-17

**Status**: Approved by the owner on 2026-12-17 ("implemente!")

**Input**: On the trip, the owner asked the chat which bus to take from Porto Alegre to Gramado. It searched the web and answered with timetables, but could not say which one fits the trip: the search never sees the trip, on purpose. The owner wants the chat to pick the best time from the appointments, such as the check-out of one hotel and the check-in of the next.

## Clarifications

### Session 2026-12-17

- Q: Why can't the search see the trip? → A: It must not. A search carries its text to the search provider and to the pages, and a page may hold instructions written for the AI. The call that reads the trip never reaches the internet, and the call that reaches it never reads the trip (constitution, Principle II).
- Q: How is the choice made, then? → A: In a third call. The search lists the departures it found, with no trip data. A call with no tools then reads the trip and that list and picks one. Pages can only reach the trip call as text, and that call has no way out but the answer the family reads.
- Q: Who checks the choice? → A: The code. The time picked must be one of the times the search found; if it is not, the family gets the list found instead, never an invented departure.
- Q: What if the family already has the times? → A: They write them in the question ("tenho ônibus às 9h, 11h e 13h, qual pego?"). The chat picks among them with no search.
- Q: Which kinds of transport? → A: Anything with departure times: bus, train, ferry, transfer, a tour that leaves at set times.

## User Scenarios & Testing

### User Story 1 - Ask which departure to take (Priority: P1)

A family member asks which bus to take between two places of the trip. The chat finds the departures and answers with the one that fits the appointments, and why.

**Independent Test**: with a trip that has a check-out at 12:00 and a check-in at 14:00 in another city, ask "qual ônibus pego para Gramado no dia 18?" and get one departure after the check-out, with the reason.

**Acceptance Scenarios**:

1. **Given** a check-out on 18/12 at 12:00 and a check-in at 14:00 in Gramado, **When** they ask "qual o melhor horário de ônibus de Porto Alegre para Gramado no dia 18?", **Then** the API searches for the departures with no trip data, a call with no tools picks one of them from the appointments, and the answer names it, says why, and ends with "Encontrei na internet. Confira antes de ir.".
2. **Given** the AI picks a time that the search did not find, **When** the answer is built, **Then** the family gets what the search found, with the same warning, and no departure the search did not list.
3. **Given** no departure fits, **When** the chat answers, **Then** it says so and still ends with the warning.
4. **Given** the question lists the times ("tenho ônibus às 9h, 11h e 13h, qual pego para Gramado?"), **When** the chat answers, **Then** it picks among them from the appointments and searches nothing.
5. **Given** the search would hold a booking code, **When** the chat answers, **Then** nothing is searched and the family gets the fixed text, as today.
6. **Given** a question that is not about choosing a departure ("onde jantar?", "o que temos amanhã?"), **When** the chat answers, **Then** it answers as before this feature.

### Edge Cases

- The search finds nothing usable: the fixed text "Não consegui entender a pergunta…", as today.
- The picking call fails or answers nothing usable: the family gets what the search found, with the warning.
- The 15-second limit runs out in any call: `CHAT-001`, as today.

## Requirements

### Functional Requirements

- **FR-001**: The first call says, besides what it says today, whether the question asks which of several departures to take (`choosesTime`).
- **FR-002**: When it does and asks for a search, the search call lists the departures of the day asked, one per line, with the time it leaves, the time it arrives or how long it takes, who runs it and where it leaves from. It carries no trip data but the destination, the date and time there and the search, as today.
- **FR-003**: A third call, with no tools, reads the trip's context, the question and the list found, and returns the answer and the time it picked (`HH:MM`), or none.
- **FR-004**: The code accepts the answer only when the time picked is among the times written in the list found, or when none was picked. Otherwise, or when the third call gives nothing usable, the answer is the list found, cleaned and cut as a search answer is.
- **FR-005**: An answer built from a search ends with `SEARCH_WARNING`, and is cleaned of links and marks and cut at 400 characters, as today.
- **FR-006**: When the question lists the departures, the first call picks among them from the appointments and asks for no search.
- **FR-007**: The three calls share the question's one 15-second signal, with no retry, and log as the two do today, with no question, answer, search or destination.
- **FR-008**: Nothing changes in the HTTP contract or the app.

### Key Entities

- **Departure list**: plain text from the search call, one departure per line. Never stored.

## Success Criteria

- **SC-001**: Asked about the bus of 18/12 on the owner's trip, the real AI picks a departure after the 12:00 check-out that the search found, in at least 4 of 5 tries, within 15 seconds.
- **SC-002**: With the times in the question, it picks one of them in at least 4 of 5 tries, with no search.
- **SC-003**: No unit test reaches OpenAI, and every test of the chat passes.

## Assumptions

- Shipping: Principle III lets only fixes reach production during the trip. On 2026-12-17 the owner allowed this feature as an exception (constitution 1.4.0). It changes only the API: Vercel deploys it at the merge, and the installed app needs no update.
- The length of the trip between two cities comes from the search, or from the question. The chat may say that it is an estimate.
