/*
 * Shared extension configuration.
 * This file is loaded before the core and background scripts in both browser targets.
 */
(() => {
  const defaults = Object.freeze({
    referenceIp: "",
    intervalSeconds: 30,
    checkOnStartup: true,
    invertStatusColors: false,
    currentIpv4: "",
    currentIpv6: "",
    ipv4State: "unchecked",
    ipv6State: "unchecked",
    status: "unchecked",
    lastChecked: 0,
    lastError: ""
  });

  globalThis.IP_MATCH_CONFIG = Object.freeze({
    DEFAULTS: defaults,
    INTERVAL_SECONDS: Object.freeze({ MIN: 0, MAX: 86400 }),
    NETWORK: Object.freeze({
      IPV4_URL: "https://api.ipify.org",
      IPV6_URL: "https://api6.ipify.org",
      REQUEST_TIMEOUT_MS: 8000
    }),
    ALARMS: Object.freeze({ MIN_PERIOD_SECONDS: 30 }),
    ALARM_NAME: "ip-match-check",
    TOOLBAR_ICON_SIZES: Object.freeze([16, 32, 48, 64, 96])
  });
})();
