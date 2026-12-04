# Seatback

Movie picks for your flight. Seatback finds your upcoming flight in Gmail or Google Calendar, confirms it with you, then recommends movies matched to the destination, the flight length, and whether you are leaving or returning. Every pick is verified, with where it streams and whether you can download it before you board.

Example: flying to Las Vegas, you get Ocean's Eleven. Flying home, you get The Hangover.

A personal project, built to be fun and to show a real method for keeping an LLM feature honest: a rubric, golden examples, a verify step, and an eval set.

## How it works

1. Finds your trip (Gmail, then Calendar)
2. Confirms the itinerary with you
3. Drafts four candidates per leg, guided by `rubric.md` and `examples/`
4. Verifies each with web search: exists, year, runtime, US availability, download support
5. Keeps the best two per leg and returns them as text plus a JSON block

## Install

Download `seatback-skill.zip` from the site (https://connerdowney.github.io/seatback/) and add it as a custom skill in Claude. You need Gmail and Google Calendar connected for automatic trip detection. Without them, Seatback asks you for the route and date.

## Privacy

Read-only. Nothing is stored. Email and calendar content stays in the session and is used only to find trip details.

## Viewer

`web/index.html` is a self-contained static page that renders the skill's JSON block as a boarding-pass style view. Paste the JSON, or load one of the three sample trips. See `web/DEPLOY.md` for GitHub Pages and Netlify instructions.

## Roadmap

- MVP part 1: text output (this repo) — done
- MVP part 2: static viewer, deployable on GitHub Pages or Netlify — done (`web/`)
- Later: TV episodes, books, hotels and other trips, a real backend for short share links, iOS app

## Repo layout

- `SKILL.md`: the skill
- `rubric.md`: how picks are chosen
- `examples/`: golden examples
- `evals/`: test destinations and checklist
- `schema/`: JSON schema for the output block
- `web/`: the static viewer and its deploy instructions
- `PLAN.md`: build brief
