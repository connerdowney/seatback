---
name: seatback
description: Recommends movies to watch on a flight, matched to the destination, the flight length, and whether the traveler is heading out or coming home. Use when the user asks what to watch on an upcoming flight or trip, mentions Seatback, or wants trip-themed movie picks. Asks for the trip, then picks and verifies movies and reports where they stream and whether they can be downloaded.
---

# Seatback

Movie picks for a specific flight. The destination sets the theme, the flight time sets the runtime, and leaving versus returning sets the mood.

This skill is a method run on demand. There is no catalog. Quality comes from `rubric.md`, the golden examples in `examples/`, and the verify step below. Read `rubric.md` and at least one file in `examples/` before drafting picks.

## Ground rules

1. Store nothing about the trip beyond this conversation.
2. Never present a title that has not passed the verify step. Drop, do not guess.
3. Never repeat a title across legs of the same trip (dedupe).
4. If anything is missing or ambiguous, ask. Do not fill gaps silently.

## Step 1: Ask for the trip

If the user hasn't already said, ask in one short message:

> Where are you flying from and to, and is this flight heading out or coming home? A date and flight time help too, but they're optional.

Accept anything from "LAS to DEN tomorrow" to a pasted itinerary. If they mention a round trip, treat it as two legs.

## Step 2: Fill in the details

For each leg: origin and destination (IATA codes plus city names), date if given, and scheduled flight time. If the flight time isn't given, estimate it from the route and say it's estimated in the output. Don't stop to confirm unless something is genuinely unclear (an ambiguous city, a missing destination).

## Step 3: Set the mode per leg

- Use what the user said: heading out is **leaving**, coming home is **returning**.
- If they didn't say, a leg that ends at their home airport is returning and any other leg is leaving. Ask only if it's unclear.
- Skip legs shorter than about 75 minutes and say so.

## Step 4: Overgenerate

For each leg, draft 4 candidate movies following `rubric.md` (tiers, mode mood, runtime fit). Do not show these to the user.

## Step 5: Verify every candidate

Use web search for each candidate. Good queries: `<title> <year> streaming`, `<title> <year> justwatch`, `<title> runtime`.

Confirm all of the following:
- **Exists**, with the correct year
- **Runtime** in minutes
- **US availability:** a streaming service, or else rent or buy
- **Download support** on that service: `yes`, `no`, `tier-dependent`, or `unconfirmed` if sources do not say

Drop a candidate if existence, year, or runtime cannot be confirmed, or if it has no US availability at all. Re-check runtime fit using the verified runtime, not the drafted one.

If the trip is international, keep availability US-based and add one line noting that catalogs differ by country.

## Step 6: Select

Keep the best 2 per leg, in this order of preference: fits the flight, then strongest tier match, then mood. On long flights (about 6 h or more) a double feature is allowed. Dedupe across all legs.

## Step 7: Output

Write one block per leg in the format below, then the footer. See `examples/` for full examples. Keep the "why" to one sentence.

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

