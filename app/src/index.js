/// <reference types="@fastly/js-compute" />
// Seatback API on Fastly Compute.
// POST /api/picks with a trip and the passcode. The service calls Claude with web search
// (via the "anthropic" backend), streams progress lines back as NDJSON, and ends with
// one {"type":"result"} or {"type":"error"} line.

import { SecretStore } from "fastly:secret-store";
import { buildPrompt, parseResult } from "../../shared/prompt.js";

const MODEL = "claude-sonnet-5-5";
const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const MAX_SEARCHES = 6;
const MAX_CONTINUATIONS = 2; // for pause_turn on long search turns
const DEADLINE_MS = 100_000; // stay under Compute's 2 minute wall-clock limit

const ALLOWED_ORIGINS = new Set([
  "https://connerdowney.github.io",
  "http://localhost:8765",
  "http://127.0.0.1:8765",
]);

addEventListener("fetch", (event) => event.respondWith(handle(event.request)));

async function handle(req) {
  const url = new URL(req.url);
  const origin = req.headers.get("origin") || "";
  const cors = corsHeaders(origin);

  if (url.pathname === "/" && req.method === "GET") {
    return new Response("Seatback API. The app lives at https://connerdowney.github.io/seatback/\n", {
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  if (url.pathname !== "/api/picks") return json({ error: "Not found" }, 404, cors);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405, cors);

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Send the trip as JSON." }, 400, cors);
  }

  const trip = {
    from: clean(body.from, 80),
    to: clean(body.to, 80),
    direction: body.direction === "returning" ? "returning" : "leaving",
    date: clean(body.date, 20),
    flightMinutes: Number.isFinite(Number(body.flightMinutes)) && Number(body.flightMinutes) > 0
      ? Math.min(Math.round(Number(body.flightMinutes)), 1200) : null,
    avoid: Array.isArray(body.avoid) ? body.avoid.slice(0, 8).map((t) => clean(t, 120)).filter(Boolean) : [],
  };
  if (!trip.from || !trip.to) return json({ error: "Add where you're flying from and to." }, 400, cors);

  let secrets;
  try {
    secrets = new SecretStore("seatback");
  } catch {
    return json({ error: "Seatback isn't configured yet." }, 500, cors);
  }
  const accessCode = await secrets.get("access_code");
  if (!accessCode || !safeEqual(clean(body.passcode, 200), accessCode.plaintext())) {
    return json({ error: "That passcode isn't right." }, 401, cors);
  }
  const apiKey = await secrets.get("anthropic_api_key");
  if (!apiKey) return json({ error: "Seatback isn't configured yet." }, 500, cors);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj) => controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      try {
        send({ type: "status", text: "Reading up on " + (trip.direction === "returning" ? trip.from : trip.to) });
        const text = await runClaude(trip, apiKey.plaintext(), send);
        const result = parseResult(text);
        result.verified_with_search = true;
        result.checked_on = new Date().toISOString().slice(0, 10);
        send({ type: "result", data: result });
      } catch (err) {
        console.log("picks failed: " + (err && err.message));
        send({ type: "error", text: friendlyError(err) });
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { ...cors, "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}

// Calls Claude with streaming on, so bytes keep flowing while it searches.
// Reports each search query as a status line. Returns the final text of the turn.
async function runClaude(trip, apiKey, send) {
  const started = Date.now();
  const messages = [{ role: "user", content: buildPrompt(trip, { webSearch: true }) }];

  for (let round = 0; round <= MAX_CONTINUATIONS; round++) {
    if (Date.now() - started > DEADLINE_MS) throw new Error("deadline");
    const resp = await fetch(ANTHROPIC_URL, {
      method: "POST",
      backend: "anthropic",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 3000,
        stream: true,
        tools: [{
          type: "web_search_20250305",
          name: "web_search",
          max_uses: MAX_SEARCHES,
          user_location: { type: "approximate", country: "US" },
        }],
        messages,
      }),
    });
    if (!resp.ok) {
      const detail = await resp.text().catch(() => "");
      throw new Error("anthropic " + resp.status + " " + detail.slice(0, 300));
    }

    const { blocks, stopReason } = await readStream(resp.body, send, started);
    if (stopReason === "pause_turn") {
      // Long search turn: hand the partial turn back so Claude can continue it.
      messages.push({ role: "assistant", content: blocks.map(toRequestBlock).filter(Boolean) });
      continue;
    }
    // The answer is the text after the last search result.
    let lastTool = -1;
    blocks.forEach((b, i) => { if (b.type === "web_search_tool_result") lastTool = i; });
    const text = blocks.slice(lastTool + 1).filter((b) => b.type === "text").map((b) => b.text).join("");
    if (!text.trim()) throw new Error("empty");
    return text;
  }
  throw new Error("too many continuations");
}

// Parses Anthropic's server-sent events into content blocks.
async function readStream(body, send, started) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const blocks = [];
  let buffer = "";
  let stopReason = null;

  const handleEvent = (data) => {
    let ev;
    try { ev = JSON.parse(data); } catch { return; }
    switch (ev.type) {
      case "content_block_start": {
        const b = { ...ev.content_block };
        if (b.type === "text") b.text = b.text || "";
        if (b.type === "server_tool_use") b._json = "";
        blocks[ev.index] = b;
        if (b.type === "web_search_tool_result") send({ type: "status", text: "Checking what turned up" });
        break;
      }
      case "content_block_delta": {
        const b = blocks[ev.index];
        if (!b) break;
        if (ev.delta.type === "text_delta") b.text += ev.delta.text;
        else if (ev.delta.type === "input_json_delta") b._json += ev.delta.partial_json;
        break;
      }
      case "content_block_stop": {
        const b = blocks[ev.index];
        if (b && b.type === "server_tool_use") {
          try { b.input = JSON.parse(b._json || "{}"); } catch { b.input = {}; }
          if (b.input && b.input.query) send({ type: "status", text: "Searching: " + String(b.input.query).slice(0, 120) });
        }
        break;
      }
      case "message_delta":
        if (ev.delta && ev.delta.stop_reason) stopReason = ev.delta.stop_reason;
        break;
      case "error":
        throw new Error("anthropic stream error " + JSON.stringify(ev.error || {}).slice(0, 200));
    }
  };

  while (true) {
    if (Date.now() - started > DEADLINE_MS) {
      reader.cancel().catch(() => {});
      throw new Error("deadline");
    }
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buffer.indexOf("\n\n")) !== -1) {
      const raw = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const data = raw.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("");
      if (data) handleEvent(data);
    }
  }
  return { blocks: blocks.filter(Boolean), stopReason };
}

// Turns a streamed block back into the shape the Messages API accepts on a follow-up request.
function toRequestBlock(b) {
  if (b.type === "text") return { type: "text", text: b.text };
  if (b.type === "server_tool_use") return { type: "server_tool_use", id: b.id, name: b.name, input: b.input || {} };
  if (b.type === "web_search_tool_result") return { type: "web_search_tool_result", tool_use_id: b.tool_use_id, content: b.content };
  return null;
}

function friendlyError(err) {
  const msg = (err && err.message) || "";
  if (msg === "deadline") return "Picking took too long. Try again.";
  if (msg.startsWith("anthropic 429") || msg.startsWith("anthropic 529")) return "Claude is busy right now. Try again in a minute.";
  if (msg.startsWith("anthropic 4")) return "The Claude API turned the request down. Check the API key and that web search is enabled for it.";
  if (msg.startsWith("anthropic")) return "The Claude API had a problem. Try again.";
  return "Seatback couldn't finish the picks. Try again.";
}

function corsHeaders(origin) {
  const h = { "vary": "origin" };
  if (ALLOWED_ORIGINS.has(origin)) {
    h["access-control-allow-origin"] = origin;
    h["access-control-allow-methods"] = "POST, OPTIONS";
    h["access-control-allow-headers"] = "content-type";
    h["access-control-max-age"] = "600";
  }
  return h;
}

function json(obj, status, headers) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...headers, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function clean(v, max) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

// Compares without bailing out at the first differing character.
function safeEqual(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}
