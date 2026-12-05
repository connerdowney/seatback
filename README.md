# Seatback

Movie picks for your flight. Tell Seatback where you're flying, and it picks two movies that fit the destination, the time in the air, and whether you're heading out or coming home. Flying to Las Vegas gets you Ocean's Eleven. Flying home gets you The Hangover.

A personal project, built to be fun and to show a real method for keeping an LLM feature honest: a rubric, golden examples, a verify step, and an eval set.

## Three ways to use it

| | Where | Costs | Checks where movies stream? |
|---|---|---|---|
| **Website** | [connerdowney.github.io/seatback](https://connerdowney.github.io/seatback/) | Passcode only (uses my Claude API key) | Yes, live web search |
| **In Claude** | A Claude artifact | Free, runs on your own Claude plan | Best guess, not a live check |
| **Claude skill** | Download from the site, add as a custom skill | Your Claude plan | Yes, when web search is on |

## How it works

1. You give the trip: from, to, heading out or coming home, optional date.
2. Claude profiles the destination and drafts candidates in three tiers: on the nose, vibe, and made there.
3. It picks for the mood (anticipation on the way out, afterglow on the way home) and for runtime fit against the flight time.
4. On the website, Claude verifies each pick with web search: that it exists, its runtime, which US service streams it, and whether you can download it before you board.

## Architecture

- `web/index.html`: the page. On GitHub Pages it calls the Fastly API. Published as a Claude artifact, the same file detects that it's inside Claude and asks Claude directly instead.
- `shared/prompt.js`: the rubric, tone examples and output rules, shared by both.
- `app/`: the API on Fastly Compute (JavaScript). It checks the passcode, calls the Claude API with web search, and streams progress lines back as Claude searches. The API key and passcode live in a Fastly secret store.
- `app/scripts/deploy.sh`: idempotent setup and deploy. Creates the service, backend, domain and secret store on the first run, then clones, uploads and activates on every run.
- `SKILL.md`, `rubric.md`, `examples/`: the Claude skill. `evals/`: test destinations and the pass checklist.

Decisions worth noting:
- **JavaScript on Compute, not Python.** The Python SDK doesn't document Secret Store access yet, and that's where the API key lives.
- **Streaming end to end.** Claude's streaming API keeps bytes flowing while it searches, the backend allows 60 seconds between bytes, and the app stops itself at 100 seconds, under Compute's 2 minute limit.
- **Passcode plus spend cap.** The website spends real API credits, so it's gated, and the API key has a monthly limit in the Claude Console.

## Run the API locally

```sh
cd app
npm install
npm run build
node test/mock-anthropic.mjs &           # stand-in for the Claude API
fastly compute serve --skip-build        # passcode is "letmein" locally
```

## Deploy the API

See [app/DEPLOY.md](app/DEPLOY.md).

## Privacy

Nothing is stored. The trip you type is sent to Claude to make the picks and isn't kept.
