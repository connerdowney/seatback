# Seatback: Build Brief

Working name: **Seatback** (check seatback.ai and seatback.tv availability before committing).

A Claude skill that finds your upcoming flights in Gmail (Calendar as fallback), then recommends movies matched to the destination, the flight length, and whether you are leaving or returning. Each pick is verified, with where it streams and whether it can be downloaded.

This is a portfolio and fun project. Not a business. Scale is one user, maybe a few friends. Optimize for craft and for something that demos well.

---

## Read this first (context for Cowork)

- The skill is a **method executed on demand**, not a database. There is no pre-built destination catalog.
- Quality comes from three things: a **rubric**, **golden examples**, and a **verify step**.
- No official IMDb or Wikipedia access. Verification uses web search only (JustWatch results are a good default to search for).
- Gmail and Google Calendar access comes from the user's existing connectors, so the skill never asks for its own permissions.
- Later web and iOS apps are the future dev path. Keep the rubric and examples portable so they can become a system prompt.

---

## MVP goal

For one upcoming flight found in Gmail, the skill:
1. Extracts the itinerary and **asks the user to confirm it**
2. Returns a **leaving** pick and a **returning** pick (movies)
3. Verifies both, and reports where to watch and whether it can be downloaded

## Scope

**In:** flights, Gmail confirmations (Calendar fallback for dates), movies, leaving and returning modes, verify step on every pick, rubric, 3 golden examples, eval list.

**Out for now (all additive later):** TV episodes, books, hotels and non-flight trips, website, sample gallery, web app, iOS app.

**Later order:** TV episodes, then books (Kindle, Audible, Libby), then hotels, then website gallery, then app.

## Decisions already made

| Question | Decision |
|---|---|
| Catalog or on-demand? | On-demand method, no catalog |
| Content types | Movies first, then specific TV episodes, then books |
| Modes | Leaving and returning, both at launch |
| Confirm before picking? | **Always confirm during MVP.** Revisit after evals: move to confirm-only-when-uncertain (multiple matching emails, missing dates, odd routings) once parsing is proven on the real inbox |
| Where to find availability | Web search, US region by default, note when the trip is international |
| Name | Seatback for now |

---

## Repo layout

```
seatback/
  SKILL.md            # the skill: flow, output format, rules
  rubric.md           # how to profile a destination and choose picks
  examples/           # golden examples (3 for MVP)
  evals/              # test destinations and scoring checklist
  PLAN.md             # this file
  README.md           # install steps, privacy note, demo
```

## SKILL.md flow

1. **Find the trip.** Search Gmail for airline, hotel, and rental confirmations. Check Calendar for trip events if dates are missing. If several trips match, list them and ask which one.
2. **Extract.** Origin, destination (IATA codes), dates, flight number, and scheduled flight duration.
3. **Confirm.** Show the extracted itinerary and the detected mode. Wait for the user to confirm or correct. Never pick before this step in MVP. If extraction fails, ask the user; never guess.
4. **Set the mode.**
   - Leaving: leans on the destination itself and the anticipation.
   - Returning: leans on the afterglow or the reentry mood.
   - Home airport is the default reference for deciding which leg is which. Ask if unclear.
5. **Overgenerate.** Draft 4 candidate movies using the rubric.
6. **Verify each candidate** (see below). Drop anything that fails.
7. **Rank and keep the best 2.** Dedupe across the whole trip so no title appears twice on a multi-leg itinerary.
8. **Output** in the golden-example format.

## Rubric (rubric.md) should cover

- **Destination profile:** what it is famous for, who lives or visits there, notable stories set or made there.
- **Three tiers:**
  - On the nose (Vegas: Ocean's Eleven)
  - Vibe (a film that feels like the place)
  - Made-there or about-there (shot on location, or by a local filmmaker)
- **Mode mood rules:** leaving versus returning, with a sentence on each.
- **Runtime fit** (tune after testing):
  - Fits: runtime at most flight time minus 20 min
  - Tight: within 20 min of flight time, flag it
  - Long flights (about 6 h or more): double feature allowed
- **Tone:** one-line "why" per pick, playful but never cutesy, no spoilers.
- **Avoid:** heavy or upsetting films with plane-crash or hijacking plots, titles the user has already been shown this trip.

## Verify step (non-negotiable)

For every candidate, use web search to confirm:
- The title exists, with correct year
- Runtime
- US streaming service (or rent and buy fallback)
- Download support: **yes / no / tier-dependent** (ad-supported tiers often block downloads)

Anything the skill cannot confirm gets dropped, not guessed. Label output "checked [date], US availability."

## Output format (per trip leg)

- Route, date, mode, flight time
- Two picks, each with: title, year, runtime, tier label, one-line why, fit note (fits or tight), streams-on, download status
- Footer: availability date and region, plus "download before you board"

See the mockup canvas for the visual target.

## Golden examples (3)

1. **Las Vegas** (on-the-nose destination, easy mode contrast)
2. **Tokyo** (long flight, double feature, international availability note)
3. **Minneapolis** (tricky: no obvious on-the-nose picks, tests the vibe and made-there tiers)

These do most of the quality work. Hand-review each one.

## Evals

**First real test:** Las Vegas to Denver (returning mode, flight time about 2 h).

**Eval destinations (10):** Las Vegas, Denver, Tokyo, London, New York, Minneapolis, Frankfurt, Orlando, Honolulu, New Orleans. Run each in both modes where it makes sense.

**Scoring checklist per output:**
- Every title is real (zero invented titles)
- Runtime fits the flight, or is flagged as tight
- Availability and download info is correct on spot check
- Leaving and returning picks feel meaningfully different
- No duplicate titles across a multi-leg trip

## Done when

- The skill runs end to end on the real Las Vegas to Denver trip
- At least 8 of 10 eval destinations pass every checklist item, with no invented titles
- README explains install and privacy in under a minute of reading

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Stale availability in search snippets | Label output with date and region; recommend checking before travel |
| Airlines format emails differently | Test on own inbox first; on failure, ask the user |
| Model misremembers titles | Verify step, overgenerate then filter |
| Download rules vary by tier | Report tier-dependent honestly instead of a yes or no |

## Privacy (put in README)

Read-only. Nothing is stored. Email content stays in the session and is used only to find trip details.

## Weekend 1 task list for Cowork

1. Create the repo skeleton and README stub
2. Write rubric.md
3. Write the 3 golden examples (draft, then review with Conner)
4. Write SKILL.md with the flow above
5. Build the eval list and checklist
6. Run against the real Las Vegas to Denver trip, fix parsing and verify issues
7. Run the 10-destination eval, record results in evals/

## Open items

- Domain check: seatback.ai, seatback.tv
- Decide whether to add a public "suggest a destination" flow later
- After MVP: switch confirm step to confirm-only-when-uncertain

---

## Current shape (December 2026)

Seatback now comes in three forms. None of them reads Gmail; each one asks for the next trip.

1. **Claude skill** (`SKILL.md`, `rubric.md`, `examples/`): text output inside Claude. Downloadable from the site.
2. **Claude artifact** (`web/index.html` published as an artifact): the same page, running inside Claude on each viewer's own Claude plan, so it costs Conner nothing. It cannot search the web, so where-to-watch is labeled as Claude's best guess.
3. **Web app** (`web/` on GitHub Pages plus `app/` on Fastly Compute): passcode-protected. The page sends the trip to the Fastly API, which calls Claude with web search, verifies the picks and streams progress back. Uses Conner's Claude API key, so the passcode and a spend cap in the Claude Console keep costs bounded.

The prompt for 2 and 3 lives in one place, `shared/prompt.js`.

Decisions:
- JavaScript on Compute, not Python: the Python SDK does not yet document Secret Store access, which is where the API key lives.
- Claude's streaming API, so bytes keep flowing during searches, plus 60 second backend timeouts and a 100 second app deadline under Compute's 2 minute wall-clock limit.
- Dropped: the JSON output block, the paste-JSON viewer, share links and the schema.

Not yet done:
- First real run against the live Claude API (tested so far against a local mock of the API in Viceroy)
- Running the skill on a real trip
