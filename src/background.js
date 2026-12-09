const CONFIG = globalThis.IP_MATCH_CONFIG;
const CORE = globalThis.IP_MATCH_CORE;
const ALARM_NAME = CONFIG.ALARM_NAME;

function normalizeIntervalSeconds(value) {
  if (value === undefined || value === null || value === "") {
    return CONFIG.DEFAULTS.intervalSeconds;
  }
  const seconds = Number(value);
  if (
    !Number.isInteger(seconds) ||
    seconds < CONFIG.INTERVAL_SECONDS.MIN ||
    seconds > CONFIG.INTERVAL_SECONDS.MAX
  ) {
    return CONFIG.DEFAULTS.intervalSeconds;
  }
  return seconds;
}

async function fetchIp(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CONFIG.NETWORK.REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { cache: "no-store", signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const ip = CORE.normalizeIp(await response.text());
    if (!ip) throw new Error("Invalid IP response");
    return ip;
  } finally {
    clearTimeout(timeout);
  }
}

async function setIndicator(status, invertStatusColors = CONFIG.DEFAULTS.invertStatusColors) {
  const color = CORE.getIndicatorColor(status, invertStatusColors);
  const path = {};
  for (const size of CONFIG.TOOLBAR_ICON_SIZES) {
    path[size] = `icons/toolbar-ip-${color}-${size}.png`;
  }
  await browser.action.setIcon({ path });
}

async function performCheck() {
  const [ipv4Result, ipv6Result] = await Promise.allSettled([
    fetchIp(CONFIG.NETWORK.IPV4_URL),
    fetchIp(CONFIG.NETWORK.IPV6_URL)
  ]);

  const ipv4 = ipv4Result.status === "fulfilled" ? ipv4Result.value : "";
  const ipv6 = ipv6Result.status === "fulfilled" ? ipv6Result.value : "";
  const lastChecked = Date.now();
  const ipv4State = CORE.getAddressState(ipv4, lastChecked);
  const ipv6State = CORE.getAddressState(ipv6, lastChecked, "unavailable");

  // Read settings after requests finish to avoid writing a stale reference result.
  const settings = await browser.storage.local.get(CONFIG.DEFAULTS);
  const status = CORE.getReferenceStatus(settings.referenceIp, ipv4, ipv6, lastChecked);
  const errors = [];
  if (ipv4State === "error") errors.push("IPv4");
  if (ipv6State === "error") errors.push("IPv6");

  await browser.storage.local.set({
    currentIpv4: ipv4,
    currentIpv6: ipv6,
    ipv4State,
    ipv6State,
    status,
    lastChecked,
    lastError: errors.join(", ")
  });
  await setIndicator(status, settings.invertStatusColors);
}

let checkInProgress = null;
function checkNow() {
  if (!checkInProgress) {
    checkInProgress = performCheck().finally(() => { checkInProgress = null; });
  }
  return checkInProgress;
}

browser.runtime.onMessage.addListener(message => {
  if (message?.type === "CHECK_NOW") return checkNow();
});

async function scheduleChecks() {
  const settings = await browser.storage.local.get(CONFIG.DEFAULTS);
  const seconds = normalizeIntervalSeconds(settings.intervalSeconds);
  await browser.alarms.clear(ALARM_NAME);

  // Zero disables periodic checks only. Startup checks are controlled separately.
  if (seconds === 0) return;

  // Browser alarms may not fire more often than every 30 seconds in packaged
  // Chromium extensions. Apply the same effective floor consistently.
  const effectiveSeconds = Math.max(seconds, CONFIG.ALARMS.MIN_PERIOD_SECONDS);
  await browser.alarms.create(ALARM_NAME, {
    periodInMinutes: effectiveSeconds / 60
  });
}

async function runStartupCheckIfEnabled(settings) {
  if (settings.checkOnStartup === true) await checkNow();
}

browser.runtime.onInstalled.addListener(async details => {
  const existing = await browser.storage.local.get(CONFIG.DEFAULTS);
  const intervalSeconds = normalizeIntervalSeconds(existing.intervalSeconds);
  const checkOnStartup = typeof existing.checkOnStartup === "boolean"
    ? existing.checkOnStartup
    : CONFIG.DEFAULTS.checkOnStartup;
  const invertStatusColors = typeof existing.invertStatusColors === "boolean"
    ? existing.invertStatusColors
    : CONFIG.DEFAULTS.invertStatusColors;
  const currentIpv4 = existing.currentIpv4 || "";
  const currentIpv6 = existing.currentIpv6 || "";
  const lastChecked = Number(existing.lastChecked) || 0;
  const status = CORE.getReferenceStatus(
    existing.referenceIp,
    currentIpv4,
    currentIpv6,
    lastChecked
  );

  // Add new preferences without overwriting existing user choices or saved IPs.
  await browser.storage.local.set({
    referenceIp: existing.referenceIp ?? CONFIG.DEFAULTS.referenceIp,
    intervalSeconds,
    checkOnStartup,
    invertStatusColors,
    ipv4State: CORE.getAddressState(currentIpv4, lastChecked),
    ipv6State: CORE.getAddressState(currentIpv6, lastChecked, "unavailable"),
    status
  });

  await setIndicator(status, invertStatusColors);
  await scheduleChecks();

  if (details?.reason === "install") {
    await runStartupCheckIfEnabled({ checkOnStartup });
  }
});

browser.runtime.onStartup.addListener(async () => {
  const settings = await browser.storage.local.get(CONFIG.DEFAULTS);
  await setIndicator(settings.status || "unchecked", settings.invertStatusColors);
  await scheduleChecks();
  await runStartupCheckIfEnabled(settings);
});

browser.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === ALARM_NAME) checkNow();
});

browser.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;

  if (changes.intervalSeconds) scheduleChecks();

  if (changes.referenceIp || changes.invertStatusColors) {
    browser.storage.local.get(CONFIG.DEFAULTS).then(async current => {
      let status = current.status;
      if (changes.referenceIp) {
        status = CORE.getReferenceStatus(
          current.referenceIp,
          current.currentIpv4,
          current.currentIpv6,
          current.lastChecked
        );
        await browser.storage.local.set({ status });
      }
      await setIndicator(status, current.invertStatusColors);
    });
  }
});
