# Contract change: `POST /trips/{id}/chat`

Changes [007's contract](../../007-chat-follow-ups/contracts/chat-api.md). The answers keep their shape.

| Part      | Rules                                                           |
| --------- | --------------------------------------------------------------- |
| `history` | optional; at most 10 exchanges, oldest first (`VAL-001`); was 3 |
| `answer`  | up to 1,200 characters; was 400, or 800 for a departure         |

The answer may now take up to 25 seconds; `CHAT-001` past that, as before at 15.
