const CONFIG = globalThis.IP_MATCH_CONFIG;
const CORE = globalThis.IP_MATCH_CORE;
const intervalInput = document.getElementById("interval");
intervalInput.min = String(CONFIG.INTERVAL_SECONDS.MIN);
intervalInput.max = String(CONFIG.INTERVAL_SECONDS.MAX);

async function loadSettings() {
  const settings = await browser.storage.local.get(CONFIG.DEFAULTS);
  document.getElementById("reference-ip").value = settings.referenceIp;
  intervalInput.value = settings.intervalSeconds;
  document.getElementById("check-on-startup").checked = settings.checkOnStartup === true;
  document.getElementById("invert-status-colors").checked = settings.invertStatusColors === true;
}

document.getElementById("settings-form").addEventListener("submit", async event => {
  event.preventDefault();
  const error = document.getElementById("error");
  const saved = document.getElementById("saved");
  error.textContent = "";
  saved.textContent = "";

  const rawIp = document.getElementById("reference-ip").value.trim();
  const normalizedIp = rawIp ? CORE.normalizeIp(rawIp) : "";
  const intervalValue = intervalInput.value.trim();
  const interval = Number(intervalValue);
  const checkOnStartup = document.getElementById("check-on-startup").checked;
  const invertStatusColors = document.getElementById("invert-status-colors").checked;

  if (rawIp && !normalizedIp) {
    error.textContent = i18nMessage("invalidReferenceIp");
    return;
  }
  if (
    intervalValue === "" ||
    !Number.isInteger(interval) ||
    interval < CONFIG.INTERVAL_SECONDS.MIN ||
    interval > CONFIG.INTERVAL_SECONDS.MAX
  ) {
    error.textContent = i18nMessage("invalidCheckInterval");
    return;
  }

  await browser.storage.local.set({
    referenceIp: normalizedIp,
    intervalSeconds: interval,
    checkOnStartup,
    invertStatusColors
  });
  saved.textContent = i18nMessage("settingsSaved");
});

loadSettings();
