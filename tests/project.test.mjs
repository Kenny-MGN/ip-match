import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = async relative => JSON.parse(await readFile(path.join(ROOT, relative), "utf8"));

test("Firefox and Chromium use the same Manifest V3 shared code", async () => {
  const firefox = await readJson("manifests/firefox.json");
  const chromium = await readJson("manifests/chromium.json");
  assert.equal(firefox.manifest_version, 3);
  assert.equal(chromium.manifest_version, 3);
  assert.deepEqual(firefox.background.scripts, ["config.js", "core.js", "background.js"]);
  assert.equal(chromium.background.service_worker, "background-worker.js");
  assert.equal(chromium.minimum_chrome_version, "148");
});

test("both browser manifests use the green primary extension icon", async () => {
  for (const target of ["firefox", "chromium"]) {
    const manifest = await readJson(`manifests/${target}.json`);
    for (const iconPath of Object.values(manifest.icons)) {
      assert.match(iconPath, /extension-ip-green-/);
      await access(path.join(ROOT, "src", iconPath));
    }
  }
});

test("every manifest asset is supplied by the shared source tree", async () => {
  for (const target of ["firefox", "chromium"]) {
    const manifest = await readJson(`manifests/${target}.json`);
    const paths = [
      manifest.action.default_popup,
      ...Object.values(manifest.action.default_icon || {}),
      ...Object.values(manifest.icons || {}),
      manifest.options_ui?.page,
      ...(manifest.background?.scripts || []),
      manifest.background?.service_worker
    ].filter(Boolean);
    for (const relative of paths) await access(path.join(ROOT, "src", relative));
  }
});

test("IPv6 failures use a compact N/A label and an explanatory tooltip", async () => {
  const messages = await readJson("src/_locales/en/messages.json");
  const popup = await readFile(path.join(ROOT, "src/popup.js"), "utf8");
  const background = await readFile(path.join(ROOT, "src/background.js"), "utf8");
  assert.equal(messages.ipv6NotAvailable?.message, "N/A");
  assert.match(messages.ipv6UnavailableTooltip?.message || "", /network may not support IPv6/i);
  assert.match(popup, /renderAddress\("ipv6"[\s\S]*?"unavailable"\)/);
  assert.match(background, /ipv6State = CORE\.getAddressState\(ipv6, lastChecked, "unavailable"\)/);
});

test("all localization keys referenced by HTML and JavaScript exist", async () => {
  const messages = await readJson("src/_locales/en/messages.json");
  const keys = new Set();
  for (const name of ["popup.html", "options.html"]) {
    const html = await readFile(path.join(ROOT, "src", name), "utf8");
    for (const match of html.matchAll(/data-i18n(?:-[a-z-]+)?="([A-Za-z0-9_]+)"/g)) keys.add(match[1]);
  }
  for (const name of ["popup.js", "options.js"]) {
    const js = await readFile(path.join(ROOT, "src", name), "utf8");
    for (const match of js.matchAll(/i18nMessage\("([A-Za-z0-9_]+)"/g)) keys.add(match[1]);
  }
  for (const key of keys) assert.ok(messages[key]?.message, `Missing localization key: ${key}`);
});


test("popup rerenders from local storage changes without making network requests", async () => {
  const popup = await readFile(path.join(ROOT, "src/popup.js"), "utf8");
  assert.match(popup, /browser\.storage\.onChanged\.addListener\(handleStorageChanged\)/);
  assert.match(popup, /browser\.storage\.onChanged\.removeListener\(handleStorageChanged\)/);
  assert.match(popup, /window\.addEventListener\("pagehide"/);
  assert.match(popup, /if \(areaName !== "local"\) return/);
  assert.match(popup, /POPUP_STATE_KEYS\.some\(key => Object\.prototype\.hasOwnProperty\.call\(changes, key\)\)/);

  const handlerStart = popup.indexOf("function handleStorageChanged");
  const handlerEnd = popup.indexOf("browser.storage.onChanged.addListener(handleStorageChanged)", handlerStart);
  assert.ok(handlerStart >= 0 && handlerEnd > handlerStart);
  const handler = popup.slice(handlerStart, handlerEnd);
  assert.match(handler, /renderStoredState\(\)\.catch/);
  assert.doesNotMatch(handler, /fetch\s*\(|sendMessage|CHECK_NOW/);
});
