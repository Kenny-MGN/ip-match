import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const context = vm.createContext({ URL });
for (const file of ["src/config.js", "src/core.js"]) {
  vm.runInContext(await readFile(new URL(`../${file}`, import.meta.url), "utf8"), context, { filename: file });
}
const core = context.IP_MATCH_CORE;
const config = context.IP_MATCH_CONFIG;

test("shared defaults include the expected new preference", () => {
  assert.equal(config.DEFAULTS.intervalSeconds, 30);
  assert.equal(config.DEFAULTS.checkOnStartup, true);
  assert.equal(config.DEFAULTS.invertStatusColors, false);
  assert.equal(config.INTERVAL_SECONDS.MIN, 0);
  assert.equal(config.INTERVAL_SECONDS.MAX, 86400);
});

test("distinguishes an unavailable IPv6 address from a network error", () => {
  assert.equal(core.getAddressState("", 100), "error");
  assert.equal(core.getAddressState("", 100, "unavailable"), "unavailable");
  assert.equal(core.getAddressState("", 0, "unavailable"), "unchecked");
  assert.equal(core.getAddressState("2001:db8::1", 100, "unavailable"), "ready");
});

test("normalizes valid IPv4 and IPv6 addresses", () => {
  assert.equal(core.normalizeIp(" 192.168.001.001 "), "192.168.1.1");
  assert.equal(core.normalizeIp("2001:4860:4860::8888"), "2001:4860:4860::8888");
});

test("rejects malformed addresses", () => {
  assert.equal(core.normalizeIp("256.1.1.1"), "");
  assert.equal(core.normalizeIp("not-an-ip"), "");
  assert.equal(core.normalizeIp(""), "");
});

test("compares only the address family of the reference IP", () => {
  assert.equal(core.getReferenceStatus("203.0.113.10", "203.0.113.10", "", 100), "match");
  assert.equal(core.getReferenceStatus("203.0.113.10", "203.0.113.11", "", 100), "mismatch");
  assert.equal(core.getReferenceStatus("203.0.113.10", "", "2001:db8::1", 100), "error");
  assert.equal(core.getReferenceStatus("2001:db8::1", "203.0.113.10", "2001:db8::1", 100), "match");
});

test("default color logic is green for match and red for mismatch", () => {
  assert.equal(core.getIndicatorColor("match", false), "green");
  assert.equal(core.getIndicatorColor("mismatch", false), "red");
});

test("enabling color inversion makes mismatch green and match red", () => {
  assert.equal(core.getIndicatorColor("mismatch", true), "green");
  assert.equal(core.getIndicatorColor("match", true), "red");
});

test("unknown comparison states remain neutral", () => {
  for (const status of ["unset", "unchecked", "error", "unknown"]) {
    assert.equal(core.getIndicatorColor(status, false), "neutral");
    assert.equal(core.getIndicatorColor(status, true), "neutral");
  }
});

test("manifest color inversion default is documented by localized messages", async () => {
  const messages = JSON.parse(await readFile(new URL("../src/_locales/en/messages.json", import.meta.url), "utf8"));
  assert.ok(messages.invertStatusColorsLabel?.message);
  assert.ok(messages.invertStatusColorsHint?.message);
  assert.match(messages.invertStatusColorsHint.message, /when enabled, green means the current IP does not match your reference IP/i);
  assert.match(messages.invertStatusColorsHint.message, /different IP address than the one you specified/i);
  assert.match(messages.referenceIpHint.message, /a match is green and a mismatch is red/i);
});
