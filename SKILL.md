---
name: seatback
description: Recommends movies to watch on a flight, matched to the destination, the flight length, and whether the traveler is leaving or returning. Use when the user asks what to watch on an upcoming flight or trip, mentions Seatback, or wants trip-themed movie picks. Finds the flight in Gmail or Google Calendar, confirms it with the user, then picks and verifies movies and reports where they stream and whether they can be downloaded.
---

# Seatback

Movie picks for a specific flight. The destination sets the theme, the flight time sets the runtime, and leaving versus returning sets the mood.

This skill is a method run on demand. There is no catalog. Quality comes from `rubric.md`, the golden examples in `examples/`, and the verify step below. Read `rubric.md` and at least one file in `examples/` before drafting picks.

## Ground rules

1. Read-only. Store nothing. Email and calendar content is used only to find trip details.
2. During MVP, always confirm the itinerary with the user before picking anything.
3. Never present a title that has not passed the verify step. Drop, do not guess.
4. Never repeat a title across legs of the same trip (dedupe).
5. If anything is missing or ambiguous, ask. Do not fill gaps silently.

## Step 1: Find the trip

- If Gmail is connected, search for airline confirmations. Useful queries:
  - `subject:(itinerary OR "flight confirmation" OR "e-ticket" OR "booking confirmation") newer_than:120d`
  - `from:(united OR delta OR southwest OR american OR alaska OR jetblue OR frontier) newer_than:120d`
- If dates or routes are missing, check Google Calendar for trip events.
- If several upcoming trips match, list them briefly and ask which one.
- If neither source is connected, or nothing is found, ask the user for origin, destination, and date.

## Step 2: Extract

For each flight leg capture: origin and destination (IATA codes plus city names), departure date, flight number if present, and scheduled flight time.

Use the flight time shown in the confirmation. If it is not shown, estimate it from the route and mark it "estimated" in the confirm step.

## Step 3: Confirm (required in MVP)

Show what you extracted and stop. Use this shape:

> Here is what I found. Is this right?
> - LAS to DEN, [date], [flight no.], about 2 h (from confirmation)
> - Mode: returning (Denver is your home airport)
>
> Reply "yes" to continue or tell me what to fix.

Do not draft or search for picks until the user confirms.

## Step 4: Set the mode per leg

- Ask for the home airport if it is not obvious from the trips found.
- A leg that ends at the home airport is **returning**. Any other leg is **leaving**.
- One-way trips with no clear home airport: ask.
- Skip legs shorter than about 75 minutes and say so.

## Step 5: Overgenerate

For each leg, draft 4 candidate movies following `rubric.md` (tiers, mode mood, runtime fit). Do not show these to the user.

## Step 6: Verify every candidate

Use web search for each candidate. Good queries: `<title> <year> streaming`, `<title> <year> justwatch`, `<title> runtime`.

Confirm all of the following:
- **Exists**, with the correct year
- **Runtime** in minutes
- **US availability:** a streaming service, or else rent or buy
- **Download support** on that service: `yes`, `no`, `tier-dependent`, or `unconfirmed` if sources do not say

Drop a candidate if existence, year, or runtime cannot be confirmed, or if it has no US availability at all. Re-check runtime fit using the verified runtime, not the drafted one.

If the trip is international, keep availability US-based and add one line noting that catalogs differ by country.

## Step 7: Select

Keep the best 2 per leg, in this order of preference: fits the flight, then strongest tier match, then mood. On long flights (about 6 h or more) a double feature is allowed. Dedupe across all legs.

## Step 8: Output

Write one block per leg in the format below, then the footer, then the JSON block. See `examples/` for full examples. Keep the "why" to one sentence.

```
LAS to DEN · Returning · about 2 h · [date]

1. The Hangover (2009, 100 min) · On the nose
   Why: one sentence.
   Fit: fits, with time to spare
   Streams on: [service]  ·  Download: [yes / no / tier-dependent / unconfirmed]
   Backup: rent or buy on [service]

2. ...

Checked [today's date], US availability. Download before you board.
```

Then append a fenced `json` block that matches `schema/seatback-output.schema.json`. A future web viewer will render this block, so keep it valid and complete.
