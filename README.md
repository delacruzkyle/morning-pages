# Morning Pages

A self-hosted, single-user web app for daily Morning Pages. Every entry is one
observation of a slow-moving system — the writer. The writing flow is AI-free;
analysis happens silently in the background and lives on a separate Patterns
page you visit deliberately. See the original spec for the full product
principles.

## Requirements

- Node.js 22.5+ (uses the built-in `node:sqlite` module — see "Why node:sqlite" below)
- An Anthropic API key (for extraction and synthesis)

## Setup

```bash
npm install
cp .env.example .env.local   # then fill in the values below
npm run dev
```

Edit `.env.local`:

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Required for extraction (Tier 1) and synthesis (Tier 2). Writing, browsing, and export all work without it. |
| `APP_PASSCODE` | The single shared passcode used to log in. Choose something private. |
| `EXTRACTION_MODEL` | Defaults to a Haiku-class model — fast/cheap, runs on every finalized entry. |
| `SYNTHESIS_MODEL` | Defaults to a Sonnet-class model — stronger, runs only when you click "Generate synthesis". |
| `DATABASE_PATH` | Path to the SQLite file. Defaults to `./data/morning-pages.db`. |

Then open `http://localhost:3000` and enter the passcode.

## Try it with seed data

Real synthesis quality is hard to judge from a handful of entries. Seed ~30
dated, finalized entries with three deliberately planted patterns (a stable
theme, a fading concern, an emerging interest):

```bash
npm run seed
```

Then visit `/patterns` and click "Generate synthesis" (requires a real
`ANTHROPIC_API_KEY` — this step makes a live model call).

## Deployment

```bash
npm run build
npm start
```

Or with Docker:

```bash
docker build -t morning-pages .
docker run -p 3000:3000 -v $(pwd)/data:/app/data --env-file .env.local morning-pages
```

## Backup

All data lives in one SQLite file (`DATABASE_PATH`). Backing up is copying
that file. You can also export everything (entries, extractions, syntheses,
themes) as a single JSON file from the Settings page or `GET /api/export`.

## Privacy

All data is stored locally in that one SQLite file. The only thing that ever
leaves this machine is: (1) an entry's text, sent to the Anthropic API when
you finalize it, for extraction, and (2) accumulated extractions, sent to the
Anthropic API when you click "Generate synthesis". This is also stated in the
Settings page in the app.

## Maintenance scripts

- `npm run seed` — populate ~30 entries with planted patterns for testing synthesis.
- `npm run reextract` — re-run Tier 1 extraction on every finalized entry (e.g. after a prompt change). Idempotent, makes live API calls.
- `npm run rebuild-themes` — recompute the denormalized `themes` table from stored extractions.

## Architecture notes

- **Two-tier analysis**: Tier 1 (extraction) runs per-entry on finalize, using
  a cheap model and Anthropic tool-use for structured output, validated with
  Zod (`lib/analysis/`). Tier 2 (synthesis) is a manually-triggered, stronger
  read of all extractions plus the previous synthesis (no scheduler in v1).
- **Why `node:sqlite` instead of `better-sqlite3`**: this environment has no
  working Python/MSVC toolchain, which `better-sqlite3`'s native build step
  needs. Node 22+ ships a built-in SQLite module, so the app uses that via
  Drizzle's `sqlite-proxy` driver instead — same schema, same query API, no
  native compilation required. It logs an "experimental" warning on startup;
  that's expected. Schema is applied with plain `CREATE TABLE IF NOT EXISTS`
  DDL on first connection (`lib/db/ensure-schema.ts`) rather than
  `drizzle-kit` migrations, since there's no separate migration step for a
  single-file, single-user app.
- **No queues, no cron**: extraction is fire-and-forget with one retry;
  synthesis is a manual button gated on ≥7 new finalized entries.
