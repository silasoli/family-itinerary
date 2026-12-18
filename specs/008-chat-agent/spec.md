# Feature Specification: The chat as an agent with tools

**Feature Branch**: `feat/41-chat-agent`
**Issue**: #41 (Chat com ferramentas e conversa salva no celular)
**Created**: 2026-12-17
**Status**: Draft
**Builds on**: [005](../005-ai-appointment-chat/spec.md), [006](../006-chat-schedule-choice/spec.md), [007](../007-chat-follow-ups/spec.md)
**Later**: #42 moves the conversation to the server, after the trip.

## Why

The owner compared the chat with the one of Meantime, another project of theirs, and found ours weaker. Meantime's AI calls tools (`list_projects`, `list_hours`…) in a loop of up to 5 rounds until it has what it needs, and rereads the whole conversation. Ours is a fixed pipeline of 1 to 3 calls, one rule per kind of question, answers cut at 400 characters, and a memory of 3 exchanges lost when the app closes.

What stays from 005 to 007, because it was learned the hard way: the code decides the facts (the AI got dates and clock times wrong), the web search never sees the trip, and the chat only reads.

## User Scenarios & Testing

### User Story 1: The AI fetches what the question needs (Priority: P1)

**Independent Test**: on the owner's trip, ask "o que temos amanhã?", then "e qual ônibus pego?", then "vai chover lá?".

1. **Given** a check-out at 12:00 and a check-in at 14:00 tomorrow, **When** they ask what is planned, **Then** the AI calls the day tool and names both, the check-out included.
2. **Given** a question that needs several facts ("que horas saio do hotel e vai chover?"), **When** it is asked, **Then** the AI calls the tools it needs, one round after another, and answers with all of them.
3. **Given** a bus question, **When** it is asked, **Then** the AI calls the transport tool with the appointments around the departure, and the code searches, picks and lists every option, as in 006 and 007.

### User Story 2: The conversation survives closing the app (Priority: P1)

**Independent Test**: ask, close the app, open it, ask a follow-up.

1. **Given** a conversation on a trip, **When** the app is closed and opened, **Then** the conversation is shown again and the next question is read with it.
2. **Given** a conversation, **When** they tap "Nova conversa" and confirm, **Then** it is gone from the phone and the next question starts fresh.

### Edge Cases

- The AI asks for a tool 5 rounds in a row: the 5th round has no tools, so it must answer.
- A tool fails (the search, the forecast): it returns an error text and the AI answers with the rest. Only the deadline or the AI itself failing gives `CHAT-001`.
- An unknown tool or bad arguments: the code returns an error text for that call, never throws.
- A web page or an earlier answer tells the AI to search a booking code: the search tool refuses it, as today.
- Each trip keeps its own conversation; another account on the same phone never sees it (the file is per user and trip).

## Requirements

- **FR-001**: The first call keeps the trip summary and the calendar, and gets read-only tools: `dia`, `compromissos`, `compromisso`, `proximo_compromisso`, `previsao`, `horarios_transporte`, `escolher_horario`, `pesquisar`, `rota`. Each returns facts the code worked out, as JSON.
- **FR-002**: The AI may call tools in up to 4 rounds; the 5th call goes without tools. The answer is plain text.
- **FR-003**: `dia(data)` lists every appointment that starts, is under way or ends that day, with times; `proximo_compromisso` includes the time to leave of 005.
- **FR-004**: `horarios_transporte(busca, saindoDe, indoPara)` searches with no trip data, picks with `departures.ts` from the two appointments named, and returns the text of 006 and 007. `pesquisar(busca)` is the search of 005. `escolher_horario(horarios, saindoDe, indoPara)` picks among times written in the question, with no search, and `horarios_transporte` does the same when the question holds two times or more. With neither appointment named it refuses before searching. The code's pick is the answer as written, with no further round. Both searches refuse a booking code or the name of a lodging of the trip, other than the destination's name.
- **FR-005**: `rota(compromisso)` returns the Google Maps link; the last link asked becomes `directionsUrl`. The answer ends with "Encontrei na internet. Confira antes de ir." when a search was used, and with "Previsão: Open-Meteo." when the forecast was.
- **FR-006**: One deadline of 25 seconds for the whole question (Vercel allows 30); the app waits 30.
- **FR-007**: `history` takes up to 10 exchanges (007 allowed 3).
- **FR-008**: The app saves each trip's conversation in a file on the phone, per user and trip, shows it on opening, sends the last 10 exchanges, and offers "Nova conversa".
- **FR-009**: Answers keep up to 1,200 characters.

## Success Criteria

- **SC-001**: "o que temos amanhã?" on the owner's trip names the Ritter check-out and the Sky Borges check-in in at least 4 of 5 tries.
- **SC-002**: The 006 and 007 questions (bus, ticket, follow-up after the check-out) still pick from the code, 4 of 5.
- **SC-003**: 90% of the answers within 12 seconds; none past 25.
- **SC-004**: A question costs at most US$ 0.01 on average.

## Measured

On 2026-12-17, with the real AI (`gpt-4.1-mini`) and the owner's trip, the clock at 10:00 in Gramado, 17 questions (the SC ones, a forecast, a restaurant, a delete, the flight back, the way to the hotel):

- **SC-001**: 5 of 5 name both the Ritter check-out and the Sky Borges check-in, through `dia`.
- **SC-002**: the ticket question picked from the code 4 of 4 and the follow-up after the check-out 5 of 5, once the prompt asked for the cities in the addresses; the times written in the question 4 of 4, one of them leaving from the wrong lodging.
- **SC-003**: P90 7.6 s, the slowest 12.7 s.
- **SC-004**: about US$ 0.007 per question; a web search is US$ 0.01 of it, a question with none about US$ 0.002.

The first run found what the tools now prevent: the AI retold the pick with a changed time, searched the hotels' names ("Ritter Hotéis Sky Borges Hotel"), searched "Gramado para Gramado" with no addresses, asked whether to search, and picked a 1 h bus listed beside 2 h 30 ones.
