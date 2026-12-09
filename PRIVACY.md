# Privacy Policy — IP Match

**Last updated: December 7, 2026**

IP Match checks the public IPv4 and IPv6 addresses used by your current internet connection and compares them with the reference address you enter in the extension settings.

## Network requests

IP Match makes HTTPS GET requests to:

- `https://api.ipify.org` to retrieve the public IPv4 address.
- `https://api6.ipify.org` to retrieve the public IPv6 address, when IPv6 is available.

Requests are made only when you press Refresh, when the optional browser-startup check is enabled and the browser starts (and once after a fresh installation when enabled), or when the configured periodic interval triggers a check. A periodic interval of `0` disables periodic checks only; it does not disable the separate startup check. To disable automatic checks entirely, set the interval to `0` and turn off the startup checkbox.

These requests do not include your reference IP address, browsing history, page content, or other user-provided information. The extension does not add your IP address to a URL, query string, request body, or custom request header. As with any ordinary internet request, the receiving service can observe the connection's source IP address as network metadata. The ipify website states that it does not log visitor information; see [ipify](https://www.ipify.org/).

The IP addresses returned by ipify are processed locally by the extension. The configured reference IP, check interval, startup preference, color-inversion preference, retrieved IPv4/IPv6 addresses, per-address state, comparison status, and last-check time are stored in the browser's local extension storage. The comparison is performed locally. The reference IP is never sent to ipify or to any other service.

## Data and tracking

IP Match does not include analytics, advertising, tracking, telemetry, browsing-history collection, page-content access, remote scripts, or user accounts. It does not transmit the values stored in its local extension storage to the developer or to any other service.

## Permissions

- `storage` is used to store the reference IP, preferences, and last lookup results locally in the browser.
- `alarms` is used to schedule periodic checks when the interval is greater than zero.
- `clipboardWrite` is used only when you press an IPv4 or IPv6 copy button.
- Host access is limited to `api.ipify.org` and `api6.ipify.org` for public-IP lookups.

## Contact

For questions or issues, visit [IP Match on GitHub](https://github.com/Kenny-MGN/ip-match) or open a [GitHub Issue](https://github.com/Kenny-MGN/ip-match/issues).