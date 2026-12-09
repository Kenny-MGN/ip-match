/* Pure shared helpers. No browser APIs or DOM dependencies. */
(() => {
  function normalizeIp(value) {
    const ip = String(value || "").trim();
    if (!ip) return "";

    if (ip.includes(":")) {
      try {
        return new URL(`http://[${ip}]/`).hostname
          .replace(/^\[|\]$/g, "").toLowerCase();
      } catch (_) {
        return "";
      }
    }

    const parts = ip.split(".");
    if (parts.length !== 4) return "";
    for (const part of parts) {
      if (!/^\d{1,3}$/.test(part)) return "";
      const number = Number(part);
      if (number < 0 || number > 255) return "";
    }
    return parts.map(part => String(Number(part))).join(".");
  }

  function getAddressState(address, previousCheckTime, failedState = "error") {
    if (address) return "ready";
    return previousCheckTime ? failedState : "unchecked";
  }

  function getReferenceStatus(referenceIp, ipv4, ipv6, lastChecked) {
    const reference = normalizeIp(referenceIp);
    if (!reference) return "unset";
    if (!lastChecked) return "unchecked";

    // Compare only the family used by the configured reference IP.
    const targetAddress = reference.includes(":") ? ipv6 : ipv4;
    if (!targetAddress) return "error";
    return normalizeIp(targetAddress) === reference ? "match" : "mismatch";
  }

  /*
   * Default color scheme: match = green, mismatch = red.
   * Enabling the preference reverses these colors.
   */
  function getIndicatorColor(status, invertStatusColors = false) {
    if (status !== "match" && status !== "mismatch") return "neutral";
    if (invertStatusColors) return status === "mismatch" ? "green" : "red";
    return status === "match" ? "green" : "red";
  }

  globalThis.IP_MATCH_CORE = Object.freeze({
    normalizeIp,
    getAddressState,
    getReferenceStatus,
    getIndicatorColor
  });
})();
