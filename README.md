# DevAssist

A coding and QA assistant: chat with a model, revisit past sessions, and tune how the
assistant answers.

## Pages

| Route       | What it does                                                                 |
| ----------- | ---------------------------------------------------------------------------- |
| `/chat`     | Chat interface with streamed replies. `/chat/:id` reopens a saved session.   |
| `/history`  | List of past sessions with a preview, message count, and delete.             |
| `/settings` | Creativity (temperature), response length (max tokens), and system instructions. |

## Running

```bash
docker compose -f docker-compose.base44.yml up -d   # sandbox / dev environment
```

or directly, with Node 22:

```bash
npm install
npm run dev      # http://localhost:3000
```

A single Node process serves everything on port 3000: Express handles `/api/*` and Vite
runs in middleware mode for the frontend, so there is no separate dev proxy or CORS setup.

## Configuration

| Variable          | Purpose                                                        |
| ----------------- | -------------------------------------------------------------- |
| `OPENAI_API_KEY`  | Credential for an OpenAI-compatible chat completions API.       |
| `OPENAI_BASE_URL` | API root, defaults to `https://api.openai.com/v1`.              |
| `OPENAI_MODEL`    | Model name, defaults to `gpt-4o-mini`.                          |
| `DATABASE_PATH`   | SQLite file location, defaults to `./data/app.db`.              |

Without `OPENAI_API_KEY` the app runs in **offline demo mode**: the UI is fully usable, but
replies are a clearly labelled canned response. Adding the key switches the same interface
to real streamed answers.

## Development notes

- `tsx watch` ignores `./data/**` and `./node_modules/**`. The SQLite file lives inside the
  project directory, so watching it would restart the server on every write and kill
  in-flight chat streams.
- Sessions and settings are stored in SQLite (`data/app.db`, a Compose volume in the
  sandbox). `data/` is gitignored.
- The chat reply is a server-sent event stream: `meta`, `delta`, `done`, `error`.
