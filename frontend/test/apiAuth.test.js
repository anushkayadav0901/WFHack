import test from "node:test";
import assert from "node:assert/strict";
import { api } from "../src/services/api.js";

const storage = () => {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key)
  };
};

test("an expired demo JWT is refreshed once and the business request is retried", async () => {
  const previous = { fetch: globalThis.fetch, localStorage: globalThis.localStorage, window: globalThis.window, CustomEvent: globalThis.CustomEvent };
  globalThis.localStorage = storage();
  globalThis.localStorage.setItem("kabadi_auth_token", "expired-token");
  globalThis.localStorage.setItem("kabadi_collector_session", JSON.stringify({ name: "Demo Collector", phone: "9999888877", role: "collector", isLoggedIn: true }));
  const events = [];
  globalThis.window = { dispatchEvent: (event) => events.push(event.type) };
  globalThis.CustomEvent = class { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } };
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, authorization: options.headers?.Authorization });
    if (url.endsWith("/demo/login")) return new Response(JSON.stringify({ token: "fresh-token", demo: true, user: { id: "collector-1", name: "Demo Collector", phone: "9999888877", role: "collector" } }), { status: 200, headers: { "Content-Type": "application/json" } });
    if (calls.filter((call) => call.url.endsWith("/assistant/turn")).length === 1) return new Response(JSON.stringify({ message: "Your session has expired. Please log in again." }), { status: 401, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify({ intent: "CHECK_PRICE", status: "answered" }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const result = await api("/assistant/turn", { method: "POST", auth: true, body: { text: "copper price" } });
    assert.equal(result.intent, "CHECK_PRICE");
    assert.equal(calls.length, 3);
    assert.equal(calls[0].authorization, "Bearer expired-token");
    assert.equal(calls[2].authorization, "Bearer fresh-token");
    assert.equal(globalThis.localStorage.getItem("kabadi_auth_token"), "fresh-token");
    assert.deepEqual(events, ["kabadi:auth-refreshed"]);
  } finally {
    Object.assign(globalThis, previous);
  }
});
