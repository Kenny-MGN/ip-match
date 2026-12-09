const $ = id => document.getElementById(id);
let messageTimeout;

function showMessage(messageKey, anchor, isError = false) {
  const message = $("message");
  const panel = document.querySelector(".panel");

  window.clearTimeout(messageTimeout);
  message.textContent = i18nMessage(messageKey);
  message.classList.toggle("is-error", isError);
  message.classList.add("is-visible");

  // Position the feedback over the popup without affecting its dimensions.
  const maxLeft = Math.max(0, panel.clientWidth - message.offsetWidth);
  const center = anchor.offsetLeft + anchor.offsetWidth / 2;
  const left = Math.max(0, Math.min(center - message.offsetWidth / 2, maxLeft));
  const top = Math.max(0, anchor.offsetTop - message.offsetHeight - 6);
  message.style.left = `${left}px`;
  message.style.top = `${top}px`;

  messageTimeout = window.setTimeout(() => {
    message.classList.remove("is-visible", "is-error");
    message.textContent = "";
  }, 1800);
}

function getDateLocale() {
  try {
    return (globalThis.browser?.i18n ?? globalThis.chrome?.i18n)?.getUILanguage?.() || "en-GB";
  } catch (_) {
    return "en-GB";
  }
}

function formatCheckedTime(timestamp) {
  if (!timestamp) return i18nMessage("notCheckedYet");

  const checkedAt = new Date(timestamp);
  if (Number.isNaN(checkedAt.getTime())) return i18nMessage("notCheckedYet");

  const locale = getDateLocale();
  const time = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }).format(checkedAt);

  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  const sameDate = (first, second) =>
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate();

  if (sameDate(checkedAt, today)) {
    return i18nMessage("checkedToday", [i18nMessage("today"), time]);
  }
  if (sameDate(checkedAt, yesterday)) {
    return i18nMessage("checkedYesterday", [i18nMessage("yesterday"), time]);
  }

  const date = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: checkedAt.getFullYear() === today.getFullYear() ? undefined : "numeric"
  }).format(checkedAt);
  return i18nMessage("checkedOnDate", [date, time]);
}

function resolveAddressState(value, savedState, lastChecked, failedState) {
  if (value) return "ready";
  if (savedState === "unchecked") return "unchecked";
  if (savedState === "unavailable") return "unavailable";
  if (savedState === "error") return failedState;
  // Compatibility with results saved by versions before per-address states.
  return lastChecked ? failedState : "unchecked";
}

function renderAddress(id, value, savedState, lastChecked, failedState = "error") {
  const element = $(id);
  const copyButton = document.querySelector(`[data-copy="${id}"]`);
  const ip = value || "";
  const state = resolveAddressState(ip, savedState, lastChecked, failedState);
  const stateMessages = {
    error: ["networkError", "networkErrorTooltip"],
    unchecked: ["notCheckedYet", "notCheckedTooltip"],
    unavailable: ["ipv6NotAvailable", "ipv6UnavailableTooltip"]
  };
  const [messageKey, tooltipKey] = stateMessages[state] || stateMessages.unchecked;

  element.textContent = ip || i18nMessage(messageKey);
  element.dataset.ip = ip;
  element.classList.toggle("address-state-error", state === "error");
  element.classList.toggle("address-state-unchecked", state === "unchecked");
  element.classList.toggle("address-state-unavailable", state === "unavailable");
  element.title = ip || i18nMessage(tooltipKey);
  copyButton.disabled = !ip;
}

function renderReferenceStatus(status, invertStatusColors) {
  const dot = $("status-dot");
  const statusText = $("status-text");
  const indicatorColor = IP_MATCH_CORE.getIndicatorColor(status, invertStatusColors);
  const labels = {
    match: "referenceIpMatched",
    mismatch: "referenceIpDoesntMatch",
    unset: "noReferenceIpConfigured",
    unchecked: "notCheckedYet",
    error: "networkError"
  };

  dot.className = `dot ${indicatorColor}`;
  statusText.textContent = i18nMessage(labels[status] || "noReferenceIpConfigured");
}

const POPUP_STATE_KEYS = [
  "currentIpv4",
  "currentIpv6",
  "ipv4State",
  "ipv6State",
  "status",
  "lastChecked",
  "invertStatusColors"
];
let renderRequestId = 0;

async function renderStoredState() {
  const requestId = ++renderRequestId;
  const data = await browser.storage.local.get(POPUP_STATE_KEYS);
  if (requestId !== renderRequestId) return;

  renderAddress("ipv4", data.currentIpv4, data.ipv4State, data.lastChecked);
  renderAddress("ipv6", data.currentIpv6, data.ipv6State, data.lastChecked, "unavailable");
  renderReferenceStatus(data.status || "unchecked", data.invertStatusColors === true);
  $("checked").textContent = formatCheckedTime(data.lastChecked);
}

function handleStorageChanged(changes, areaName) {
  if (areaName !== "local") return;
  if (!POPUP_STATE_KEYS.some(key => Object.prototype.hasOwnProperty.call(changes, key))) return;
  renderStoredState().catch(() => {});
}

browser.storage.onChanged.addListener(handleStorageChanged);
window.addEventListener("pagehide", () => {
  browser.storage.onChanged.removeListener(handleStorageChanged);
}, { once: true });

async function refreshNow() {
  const button = $("refresh");
  const label = $("refresh-label");
  button.disabled = true;
  button.classList.add("is-loading");
  label.textContent = i18nMessage("refreshing");
  $("message").textContent = "";

  try {
    await browser.runtime.sendMessage({ type: "CHECK_NOW" });
    await renderStoredState();
  } catch (_) {
    await renderStoredState().catch(() => {});
    showMessage("couldNotRefresh", button, true);
  } finally {
    button.disabled = false;
    button.classList.remove("is-loading");
    label.textContent = i18nMessage("refresh");
  }
}

document.querySelectorAll("[data-copy]").forEach(button => {
  button.addEventListener("click", async () => {
    const id = button.dataset.copy;
    const value = $(id).dataset.ip;
    if (!value) return;

    try {
      await navigator.clipboard.writeText(value);
      showMessage(id === "ipv4" ? "ipv4Copied" : "ipv6Copied", button);
    } catch (_) {
      showMessage("couldNotCopyAddress", button, true);
    }
  });
});

$("settings").addEventListener("click", () => browser.runtime.openOptionsPage());
$("refresh").addEventListener("click", refreshNow);
renderStoredState();
