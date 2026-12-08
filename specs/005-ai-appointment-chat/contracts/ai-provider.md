# Contract: the call to the AI provider

**Feature**: [spec.md](../spec.md) | **Research**: [research.md](../research.md) R1 to R3, R9, R10

The only outgoing call of the feature, made by `AiClient` from the backend. Groq's OpenAI-compatible chat completions endpoint (research R2).

## Request

```http
POST {AI_BASE_URL}/chat/completions
Authorization: Bearer {AI_API_KEY}
Content-Type: application/json
```

```json
{
  "model": "{AI_MODEL}",
  "messages": [
    { "role": "system", "content": "<chatPrompt(context)>" },
    { "role": "user", "content": "jantar amanhã às 20h no restaurante Amado" }
  ],
  "response_format": {
    "type": "json_schema",
    "json_schema": {
      "name": "appointment_reading",
      "strict": true,
      "schema": "<READING_SCHEMA>"
    }
  },
  "reasoning_effort": "low",
  "include_reasoning": false,
  "max_completion_tokens": 1024
}
```

- Defaults: `AI_BASE_URL` = `https://api.groq.com/openai/v1`, `AI_MODEL` = `openai/gpt-oss-120b`.
- `AbortSignal.timeout(15_000)`. No retry.
- `READING_SCHEMA`: the reading of [data-model.md](../data-model.md), written to Groq's strict rules: every property in `required`, `additionalProperties: false` on every object, nullable values as `["string", "null"]` (or `["integer", "null"]`), closed values as `enum`, no `pattern`, `minimum` or `maximum`.
- `chatPrompt(context)` holds only: the task and its rules, the trip's name, destination, first and last day and time zone, and today's date, weekday and time at the destination (research R10). No identifier, email, other trip or appointment.

## Answer

```json
{
  "choices": [
    {
      "message": {
        "role": "assistant",
        "content": "{\"intent\":\"new_appointment\",\"type\":\"meal_or_tour\",\"title\":\"Jantar no Restaurante Amado\",\"start\":{\"day\":{\"kind\":\"relative\",\"date\":null,\"offset\":1,\"weekday\":null,\"dayOfMonth\":null,\"month\":null},\"time\":\"20:00\"},\"end\":{\"day\":{\"kind\":\"none\",\"date\":null,\"offset\":null,\"weekday\":null,\"dayOfMonth\":null,\"month\":null},\"time\":null},\"place\":\"Restaurante Amado\",\"address\":null,\"bookingCode\":null,\"notes\":null,\"link\":null}"
      }
    }
  ]
}
```

`choices[0].message.content` goes through `parseReading` (data-model, "The reading"). Anything else in the answer is ignored.

## Failures

| Provider answer                                  | `AiClient`                                           |
| ------------------------------------------------ | ---------------------------------------------------- |
| 200, content parses into a valid reading         | returns the reading                                  |
| 200, no content, not JSON, or an invalid reading | returns `null` (the chat's "Não entendi direito…")   |
| 429, 498                                         | throws `CHAT-001`; logs the status and `retry-after` |
| 401, 403                                         | throws `CHAT-001`; logs the status                   |
| any other status                                 | throws `CHAT-001`; logs the status                   |
| network error, or 15 s without an answer         | throws `CHAT-001`; logs the error's name             |
| `AI_API_KEY` empty                               | throws `CHAT-001` without a request                  |

No log holds the key, the prompt, the message or the answer's content (FR-013).

## Provider settings, outside the code

Done once by the owner on console.groq.com, before the first task (research R1):

- an organization on the free plan, with no card;
- Zero Data Retention turned on in Data Controls;
- one API key, set as `AI_API_KEY` locally and on Vercel (Production and Preview);
- the free limits checked on the organization's Limits page.
