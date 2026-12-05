// Local stand-in for api.anthropic.com/v1/messages (streaming only), for testing the Compute app.
import http from "node:http";

const result = {
  route: { from: "Las Vegas", from_code: "LAS", to: "Denver", to_code: "DEN", flight_minutes: 120, flight_minutes_estimated: true },
  mode: "returning",
  picks: [
    { title: "The Hangover", year: 2009, runtime_minutes: 100, tier: "on-the-nose", why: "The morning after, played for laughs. You are the case study.", fit: "fits", streams_on: ["Mock Streamer"], download: "yes", rent_or_buy_on: ["Mock Store"], verified: true },
    { title: "Fear and Loathing in Las Vegas", year: 1998, runtime_minutes: 118, tier: "vibe", why: "The Vegas comedown as a fever dream.", fit: "tight", streams_on: [], download: "unconfirmed", rent_or_buy_on: ["Mock Store"], verified: true },
  ],
  note: "",
};

let calls = 0;
http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", async () => {
    calls++;
    const parsed = JSON.parse(body || "{}");
    console.log(`call ${calls}: key=${req.headers["x-api-key"]} model=${parsed.model} stream=${parsed.stream} tools=${parsed.tools?.[0]?.type} messages=${parsed.messages?.length}`);
    if (req.headers["x-api-key"] !== "local-test-key") {
      res.writeHead(401, { "content-type": "application/json" });
      return res.end(JSON.stringify({ type: "error", error: { type: "authentication_error" } }));
    }
    res.writeHead(200, { "content-type": "text/event-stream" });
    const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const pauseFirst = process.env.MOCK_PAUSE === "1" && parsed.messages.length === 1;

    ev("message_start", { message: { id: "msg_mock", content: [] } });
    ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
    ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: "Let me check." } });
    ev("content_block_stop", { index: 0 });
    ev("content_block_start", { index: 1, content_block: { type: "server_tool_use", id: "srvtoolu_1", name: "web_search", input: {} } });
    ev("content_block_delta", { index: 1, delta: { type: "input_json_delta", partial_json: '{"query":"The Hangover 2009 ' } });
    ev("content_block_delta", { index: 1, delta: { type: "input_json_delta", partial_json: 'streaming justwatch"}' } });
    ev("content_block_stop", { index: 1 });
    await wait(300);
    ev("ping", {});
    ev("content_block_start", { index: 2, content_block: { type: "web_search_tool_result", tool_use_id: "srvtoolu_1", content: [{ type: "web_search_result", url: "https://example.com", title: "x", encrypted_content: "abc" }] } });
    ev("content_block_stop", { index: 2 });
    if (pauseFirst) {
      ev("message_delta", { delta: { stop_reason: "pause_turn" } });
      ev("message_stop", {});
      return res.end();
    }
    ev("content_block_start", { index: 3, content_block: { type: "text", text: "" } });
    const text = JSON.stringify(result);
    for (let i = 0; i < text.length; i += 40) ev("content_block_delta", { index: 3, delta: { type: "text_delta", text: text.slice(i, i + 40) } });
    ev("content_block_stop", { index: 3 });
    ev("message_delta", { delta: { stop_reason: "end_turn" } });
    ev("message_stop", {});
    res.end();
  });
}).listen(8787, () => console.log("mock anthropic on 8787"));
