# Contract: the call to OpenAI

**Feature**: [spec.md](../spec.md) | **Research**: [research.md](../research.md) R1, R2, R5 to R8

The only outgoing call of the feature, made by `AiClient` from the backend, through the `openai` SDK and its Responses API.

## Request

```ts
client.responses.create(
  {
    model: OPENAI_MODEL, // gpt-4.1-mini by default
    input: [
      { role: 'system', content: '<instructions of research R5>' },
      {
        role: 'user',
        content:
          '<trip_data>\n{…context…}\n</trip_data>\n<question>\n"o que temos amanhã?"\n</question>',
      },
    ],
    max_output_tokens: 400,
    store: false,
    text: {
      format: {
        type: 'json_schema',
        name: 'chat_answer',
        strict: true,
        schema: {
          type: 'object',
          properties: {
            answer: { type: 'string' },
            directionsTo: { type: ['integer', 'null'] },
          },
          required: ['answer', 'directionsTo'],
          additionalProperties: false,
        },
      },
    },
  },
  { signal: AbortSignal.timeout(15_000), maxRetries: 0 },
);
```

Which goes out as:

```http
POST https://api.openai.com/v1/responses
Authorization: Bearer {OPENAI_API_KEY}
Content-Type: application/json
```

- No `temperature` and no `tools`: one round (research R1, R4).
- `text.format` makes the model answer JSON with the text and the number of the appointment the family wants to go to, or `null` (research R12).
- `store: false`: OpenAI keeps no response for later retrieval.
- The client is built once, with `{ apiKey: OPENAI_API_KEY, maxRetries: 0 }`, only when the key is set (research R2).

## Answer

```json
{
  "id": "resp_…",
  "object": "response",
  "status": "completed",
  "model": "gpt-4.1-mini-2025-04-14",
  "output": [
    {
      "type": "message",
      "role": "assistant",
      "content": [
        {
          "type": "output_text",
          "text": "{\"answer\":\"Amanhã, domingo (20/12), tem o Jantar no Restaurante Amado, das 20:00 às 21:00.\",\"directionsTo\":null}"
        }
      ]
    }
  ],
  "usage": { "input_tokens": 2950, "output_tokens": 38, "total_tokens": 2988 }
}
```

`AiClient` reads `status`, the SDK's `output_text`, `model` and `usage`. Anything else is ignored.

## Failures

| Provider result                                              | `AiClient`                                           | Log   |
| ------------------------------------------------------------ | ---------------------------------------------------- | ----- |
| `completed`, JSON with a non-blank `answer`                  | returns `{ answer, directionsTo }`                   | log   |
| `incomplete`, blank text, a blank `answer`, or not that JSON | returns `null` (the chat's "Não consegui entender…") | log   |
| no client (`OPENAI_API_KEY` empty)                           | throws `CHAT-001`, no request                        | error |
| the signal aborted (15 s)                                    | throws `CHAT-001`                                    | warn  |
| 429 `insufficient_quota` (the US$5 cap)                      | throws `CHAT-001`                                    | error |
| 429 otherwise                                                | throws `CHAT-001`                                    | warn  |
| 5xx, connection error, 408, 409                              | throws `CHAT-001`                                    | warn  |
| any other status (401, 403, 400, 404…)                       | throws `CHAT-001`                                    | error |

One request per question: no retry. No log holds the key, the instructions, the context, the question or the answer (FR-012).

## Provider settings, outside the code

Done once by the owner on platform.openai.com, before T016:

- a project for the family, with a monthly budget of US$5 set as a hard limit;
- one API key of that project, set as `OPENAI_API_KEY` locally and on Vercel (Production and Preview);
- OpenAI's data-usage page re-read (no training on API data by default; retention for abuse monitoring).
