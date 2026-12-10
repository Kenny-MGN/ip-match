# IP Match

A cross-browser WebExtension that checks public IPv4 and IPv6 addresses against a reference IP. The repository has one shared source tree and separate Firefox and Chromium manifests.

## Settings and status colors

- Periodic interval: `0`–`86400` seconds. `0` disables periodic checks; the browser-start check remains independently controlled. For consistent behavior across browsers, non-zero periodic intervals below 30 seconds are scheduled at 30 seconds (browser alarm minimum).
- Browser-start check is enabled by default.
- By default, a **match is green** and a **mismatch is red**. Enable **Invert status colors** to use green when the current IP does not match the reference IP, and red when it does. Unknown, unchecked, and unavailable comparison states use a neutral toolbar icon.
- If an IPv6 address cannot be retrieved, the IPv6 row displays `N/A` with a tooltip explaining that the current network may not support IPv6. IPv4 request failures continue to display `Network error`.

## Supported Browsers

- Chrome 148 or later
- Firefox 140 or later

## Repository layout

```text
src/                    Shared extension code, UI, assets, and _locales
manifests/firefox.json   Firefox-specific manifest
manifests/chromium.json Chromium MV3 service-worker manifest
scripts/build.mjs       Dependency-free build and ZIP packager
tests/                  Node.js tests for shared core logic
.github/workflows/      CI and tag-triggered Release workflows
dist/                   Generated output (not committed)
```

## Build Requirements

- Node.js 22 or later

## Build

Install the project dependencies (there are currently no third-party runtime or build dependencies):

```bash
npm ci
```

Build one browser or both: 

```bash
npm run build:firefox
npm run build:chromium
npm run build:all
```

Each build creates an unpacked directory and a ready-to-upload ZIP in `dist/`:

```text
dist/
├── firefox/
├── chromium/
├── ip-match-firefox-1.1.0.zip
└── ip-match-chromium-1.1.0.zip
```

The ZIP contents have `manifest.json` at the archive root. The version is read from `package.json` and injected into the generated manifest, so the version is maintained in one place.

## Test locally

Run the shared-core tests and build both targets:

```bash
npm test
npm run build:all
```

For Firefox Developer Edition, open `about:debugging` → This Firefox → Load Temporary Add-on and select `dist/firefox/manifest.json`.

For Chrome, open `chrome://extensions`, enable Developer mode, select Load unpacked, and choose `dist/chromium/`.

## Release process

1. Update `version` in `package.json`.
2. Commit and push the changes to `main`.
3. Create and push a matching semantic-version tag, for example `1.2.0`.
4. GitHub Actions runs tests and builds both browser packages. It creates a **draft** GitHub Release with both ZIP files attached. If a Release for that tag already exists, the workflow uploads or replaces the ZIP assets instead.
5. Review the draft (or updated Release) and publish it if it is still a draft. Upload the Firefox ZIP to AMO and the Chromium ZIP to the Chrome Web Store separately.

Example:

```bash
git add .
git commit -m "Prepare 1.2.0"
git push origin main
git tag -a 1.2.0 -m "Release 1.2.0"
git push origin 1.2.0
```

To rebuild an existing tag or repair a Release whose browser ZIPs are missing, open **Actions → Release → Run workflow**, select the default branch, and enter the existing tag (for example, `1.1.0`). The workflow checks out that tag, rebuilds both packages, and uploads them to the existing Release. It does not move or recreate the Git tag.

## Localization

All user-facing strings are stored in the standard WebExtensions `_locales` format. English currently lives in `src/_locales/en/messages.json`. Add another locale by creating a sibling folder (for example `src/_locales/ru/messages.json`) with the same message keys.

## Privacy

The extension requests public IP addresses from ipify. It does not collect or transmit the user's reference IP or settings to a project-controlled server. See [PRIVACY.md](PRIVACY.md).

## About version 1.0.0

The original Firefox-only implementation is preserved in the [ip-match-firefox](https://github.com/Kenny-MGN/ip-match-firefox) repository as a read-only archive.