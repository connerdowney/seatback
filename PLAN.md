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

## Update: how the skill delivers output

A skill cannot render a UI by itself, so delivery is two stages.

**MVP part 1 (this build): text.** The skill returns readable text per leg, plus a fenced JSON block that follows `schema/seatback-output.schema.json`. Text is what gets evaluated.

**MVP part 2: static viewer.** A single static page (plain HTML, CSS, and JavaScript, no backend) that takes the JSON block and renders the boarding-pass UI from the mockup. Two ways to load data:
1. Paste the JSON into a text box
2. Open a link with the JSON encoded in the URL hash, so results can be shared

Why this shape:
- Deploys to GitHub Pages or Netlify by dropping the folder in, with no build step
- Gmail and Calendar access stays inside Claude. The website never touches email, which keeps the privacy story simple
- The same JSON later feeds the web app and the iOS app

The site can also include a sample gallery (viewer loading saved example JSON) as the public demo for people who do not use Claude.

**Decision to revisit:** an Artifact-based viewer inside Claude is possible, but it does not help the public demo, so the static viewer is the target.

## Small changes from the original plan

- Download status now has a fourth value, `unconfirmed`, for when sources do not say. Better than guessing yes or no.
- Golden examples carry placeholder availability fields on purpose. Cowork should fill them by running the verify step once.

## Update: MVP part 2 is built (`web/index.html`)

One self-contained static page, no build step, no backend:
- Paste-JSON box, parses and validates against the shape of `schema/seatback-output.schema.json`
- Three sample buttons load the golden examples as clearly-labeled demo data (`"demo": true` in the JSON, with streaming fields marked as illustrative, since real catalogs weren't verified for the samples)
- "Copy shareable link" base64-encodes the result JSON into the URL hash (`#data=...`) so a result can be shared with no server at all
- Visual language carries over from the mockup canvas: navy and amber, Space Mono for route codes and headline (an airport-departure-board reference, grounded in the subject rather than a generic choice), DM Sans for body
- Deploys to GitHub Pages or Netlify by dropping `web/` in; see `web/DEPLOY.md`

**Known limitation:** long multi-leg trips produce long share links, since the whole JSON lives in the URL. Fine for personal use. If that becomes annoying, the fix is a small backend that stores JSON and returns a short id — which is really the start of MVP part 3, the real web app.

**Not yet done:**
- Haven't run the skill against a real inbox, so the schema hasn't been tested against real output yet, only hand-written samples
- No visual QA pass (hasn't been opened in a browser)
- GitHub repo doesn't exist yet, so the footer's GitHub link and `DEPLOY.md`'s GitHub Pages steps are unverified against a real repo
