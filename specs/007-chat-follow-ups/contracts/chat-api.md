# Contract change: `POST /trips/{id}/chat`

Changes [005's contract](../../005-ai-appointment-chat/contracts/chat-api.md). The answers do not change.

## Request

```json
{
  "message": "Tem opções após horário de check-out do hotel ritter?",
  "history": [
    {
      "question": "Preciso comprar a passagem pra amanhã ir p gramado de ônibus",
      "answer": "O melhor horário é o das 11:00, que chega às 13:30 (Citral). …"
    }
  ]
}
```

| Part                 | Rules                                                               |
| -------------------- | ------------------------------------------------------------------- |
| `history`            | optional; an array of at most 3 exchanges, oldest first (`VAL-001`) |
| `history[].question` | required, trimmed, 1 to 500 characters                              |
| `history[].answer`   | required, trimmed, 1 to 2,000 characters                            |

Nothing else in an exchange (`VAL-001`). A request with no `history` answers as before.
