<div align="center">

# 🌌 Komari Glassmorphism

## A frosted glass theme for Komari Monitor

Check server health at a glance and choose which live metrics to show on your dashboard.

[简体中文](./README.md) | **English**

![Version](https://img.shields.io/github/v/release/sanrokamlan-prog/komari-theme-Glassmorphism?style=for-the-badge&label=release&color=10b981)
![Vue](https://img.shields.io/badge/Vue-3-42b883?style=for-the-badge&logo=vue.js)
![Vite](https://img.shields.io/badge/Vite-7-646cff?style=for-the-badge&logo=vite)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-38bdf8?style=for-the-badge&logo=tailwindcss)
![Bun](https://img.shields.io/badge/Bun-%3E%3D1.2-000000?style=for-the-badge&logo=bun)
![License](https://img.shields.io/badge/license-MIT-blue?style=for-the-badge)

**[📥 Download](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases)** ·
**[🚀 Install](#-installation-and-upgrades)** ·
**[✨ Features](#-node-details)** ·
**[⚙️ Settings](#️-theme-settings)** ·
**[🛠️ Development](#️-local-development)**

</div>

---

**Status page language**

In Komari Admin, open Glassmorphism Theme Management. Use “Status page language” to choose Simplified Chinese (`zh-CN`, the default) or English (`en-US`). Save your changes and reload the status page. The dashboard and node pages use this language by default.

Visitors can switch languages using the language icon in the header. The browser remembers their choice. Selecting “Site default” restores the language set by the administrator. Changing the display language doesn’t affect the admin interface or translate user content.

**Adding a language**

1. To add Indonesian, run `bun run i18n:add id-ID`. The script copies the existing English (`en-US`) files for you to translate.
2. Open `src/i18n/locales/id-ID/meta.json`. Review the language’s native name, its writing direction, and the language key that Komari uses.
3. Translate the text in the JSON files, including `admin.json`. Leave keys, named parameters, and configuration tokens intact. Use [Vue I18n message syntax](https://vue-i18n.intlify.dev/guide/essentials/syntax) for the status page and plain text for admin settings.
4. Run `bun run i18n:sync` to update the registry and theme manifest. Then run `bun run i18n:check` and `bun run build`.
5. Test the new language in Komari Admin. Include the generated files in your pull request.

**Theme settings**

Komari displays setting names and descriptions in the language you use in the admin panel. Each preset menu shows the saved value, so all languages share the same English preset names. In Chinese, the help text gives the Chinese equivalent of each name.

If you see old preset names after an upgrade, save any pending changes. Click “Review old preset labels after upgrading (save other edits first)” in Theme Management. If the link is missing, sign in as an administrator and open `/?presetLabels=en-US` on your status page domain. Review the changes and click “Update labels” before returning to theme settings. This optional step changes only the names.

For Komari 1.2.x, run `bun run build:legacy` and upload the ZIP file from `legacy/`. On Komari 1.6.2, the standard build displays the theme name and description in the admin panel’s language.

## 📸 Preview

<div align="center">

<img src="docs/preview.png" width="80%" alt="Komari Glassmorphism dashboard with configurable node cards and metrics" />

</div>

---

## 🚀 Project overview

| Item            | Details                                                                                                                |
| :-------------- | :--------------------------------------------------------------------------------------------------------------------- |
| Current version | **v3.5.1**                                                                                                             |
| Installation    | Import the theme ZIP file into an existing Komari Monitor instance.                                                    |
| Appearance      | Frosted glass cards, dynamic backgrounds, and light and dark modes that can switch automatically based on Beijing time |
| Data sources    | The theme uses the Metric Store when available and falls back to older APIs, including those in Komari 1.2.x.          |
| Advanced tools  | Topology, cost comparisons, health summaries, snapshot exports, and visitor audits                                     |
| Release file    | `komari-theme-Glassmorphism-build-<short-sha>.zip`                                                                     |

> The v3 dashboard shows node metrics, Ping results, traffic, and costs in one place, with access to health summaries and other tools.

---

## 📡 v3.5.1 · Mobile dashboard card transparency presets and independent blur control

[Release notes](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.5.1) · 2026-12-28 (UTC)

- [#67](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/67) Added **Mobile dashboard card style** (`Default`, `Detail`, `Light Glass`, `Custom`) under **Theme settings → 02 · Dashboard layout**, with separate **opacity** and **blur** percentage fields (`0–100`). `Default` keeps the existing desktop glass appearance unchanged, `Detail` matches node detail cards (50% translucent surface with no blur), and `Custom` adjusts tint opacity and backdrop blur independently.
- Prevented sticky `:hover` backgrounds after tapping cards on touch devices and released the mobile enter-animation backdrop root once the animation finishes.

---

## 📡 v3.5.0 · Status page language and translated theme settings

[Release notes](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.5.0) · 2026-12-16 (UTC)

- [#65](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/pull/65) added English support. Administrators can set the default language for the site, and visitors can override it on the dashboard and node pages.
- Setting labels and descriptions now use the language selected in Komari Admin. Administrators can review and update old preset names without changing which presets are selected.
- Visitor audit exports now include translated summaries of browsers and operating systems. English node counts use the correct singular or plural form.
- Dashboard sparklines adjust to the sampling interval so that infrequent probes don’t leave gaps. Visitor lookups try the primary source first. If it fails, the theme queries the remaining sources in parallel.

---

## 📡 v3.4.5 · Faster loading, chart peaks, list view, and search

[Release notes](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.4.5) · 2026-11-23 (UTC)

- **Download size and startup**. Converting four globe textures to WebP cut their combined size from 2.99 MB to 439 KB (85.3%). The published ZIP shrank from **7.62 MB in v3.4.4 to 5.21 MB in v3.4.5 (31.7%)**. The 3D globe now starts when the browser is idle. In v3.4.5, the theme loaded the visitor geolocation code separately, cached results in `sessionStorage` for 30 minutes, and queried all sources in parallel. The build now caches the Vite configuration. This release also dropped unused dependencies such as `@iconify/json`.
- **Background activity**. Dashboard polling, live charts on node pages, the summary clock, and video backgrounds pause when the page is hidden and resume when you return. `NodeGeneralCards` now performs a shallow comparison of `node.ping` instead of watching the entire node list for nested changes. Retries can be canceled and use exponential backoff with jitter. Flag labels on the globe no longer animate `filter: blur()`.
- **Charts and latency statistics**
  - Load charts keep up to 700 points after the server downsamples the data. They no longer resample it at 15-minute intervals. Network charts use `max` to match the daily peak summary. The rate axis includes `/s`, and connection and process counts use whole numbers.
  - If the latest Ping probe fails, the node page no longer shows a latency reading from hours earlier as the latest result.
  - In this release, small latency charts divided the past hour into 60 one-minute intervals and weighted averages by `count`. Hovering over a minute showed its peak latency.
- **List view, search, and layout**
  - Sort nodes in list view by CPU, memory, disk, or traffic. Long provider names use a smaller font to keep the ASN visible. Hover over a metric for details.
  - `DataTooltip` and the tooltips for network history and swap usage now share the same frosted glass style.
  - Press `/` or `Ctrl+K` to open search. The search field collapses to an icon and aligns with the right edge of the cards. Use `|` or `，` for alternatives and `-` or `!` for exclusions. Search by city, provider, ASN, hardware (`2c`, `4g`, `512m`), or status. Region codes such as `se`, `de`, and `in` no longer match unrelated technical fields.
  - Quick controls align with the summary cards. Mobile search opens in the correct direction, and narrow cards no longer clip text. On a node page, use `Alt + ←/→` or `[` and `]` to switch nodes. The theme caches failed IP lookups for 10 minutes. If a lookup returns no results, node pages automatically retry it. City and region names appear in English.

---

## 📡 v3.4.4 · Admin links, city lookup, and Ping statistics

[Release notes](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.4.4) · 2026-10-29 (UTC)

- You can now middle-click or Ctrl/Cmd-click the admin link or use the browser’s context menu ([#63](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/63)). A regular click opens the admin page in the current tab.
- The theme tries location sources in the order you specify. If a request fails or a source is in its backoff period, the theme tries the next source. Each configuration has its own cache and pending requests. Changing the configuration triggers a new lookup. Older results can no longer overwrite newer data or change the public view after you sign out. The theme now groups city names by language, including Chinese and Japanese. After an upgrade, it refreshes old location data without requiring you to clear the cache.
- Regression tests cover these fixes using a fixed set of inputs. Without the original IP address and lookup response, it’s unclear why the reported city in Japan changed. External databases can return the same city for different locations. If that happens, move a more accurate source to the top of the list.
- Sparklines and bars for each network now show **average latency and packet loss over the past hour**, matching the time range in the history summary ([#64](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/64)). A successful probe no longer clears earlier losses. A dash indicates missing history. If all probes fail, the display shows “Unreachable” and 100% loss. The dashboard overview already used historical averages.

---

## 📡 v3.4.3 · Clear assignments for deleted Ping tasks

[Release notes](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.4.3) · 2026-10-20 (UTC)

- Deleted tasks used to count toward the selection limit ([#62](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/62)). Both the global and per-server editors now show which selected IDs are missing from the task list. Remove those IDs, save the settings, and select replacements.
- You can remove outdated task assignments even if the list is empty or fails to load. When you search, the controls for removing tasks stay visible and your selections stay intact. Only administrators can save changes. Saving leaves other nodes and unrelated settings unchanged.

---

## 📡 v3.4.2 · Latency chart scale and globe locations

[Release notes](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.4.2) · 2026-10-14 (UTC)

- The node page calculates the latency range as `max(actual span, 10 ms, maximum latency × 20%)` and rounds the axis limits to tick marks ([#61](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/61)). Dashboard sparklines use a minimum span of 8 ms so small changes do not fill the chart.
- Network sparklines on node cards now use cubic Bézier curves with horizontal tangents at each sample. The curves stay within the measured range and preserve gaps and single points. This change applies only to latency charts. CPU, memory, and traffic charts retain their previous behavior.
- Node flags previously used the server’s `region` value, while globe markers used an IP address lookup ([#60](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/60)). Both now use the same lookup and fall back to the server’s `region` value if it fails.
- In section 02, enter one URL per line under **IP geolocation URLs**. The theme tries them in order and replaces `{ip}` with the node’s IP address. Edit the four default sources or add your own endpoint. Built-in sources have dedicated parsers. Other endpoints can return `latitude/longitude`, `lat/lon/lng`, or `loc: "lat,lng"`. Optional fields include `city`, `country_code`, `org`, and `asn`.
- In section 05, **Show node tags on the status page** controls whether custom tags appear on cards, in lists, and on node pages. It’s off by default. You can still view and edit tags in Komari Admin.
- Leave the URL list blank to use the server’s region data for both the globe and cards. If the theme cannot recognize the URLs, it falls back to the default sources.
- Linting, type checking, and packaging all passed. The Release On Version Bump, Code Quality, and Visual Regression workflows also passed.

---

## 📡 v3.4.1 · Network layout and task selection

[Release notes](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.4.1) · 2026-10-12 (UTC)

- Adopted towersip’s shared column widths, row heights, status colors, abbreviated names, and history tooltips. Compact cards need only 24 px of extra height.
- Added separate switches for per-network latency and sparklines. You can also select tasks globally or for individual servers. Only administrators can save changes. Saving leaves other settings intact.
- Improved contrast for Ping statistics, tooltips, inactive tabs, and unselected tasks.
- Linting, type checking, and the theme build all passed. All browser regression tests passed (**42/42**).

---

## 📡 v3.4.0 · Network sparklines and compatibility

[Release notes](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.4.0) · 2026-10-12 (UTC)

- Ping tooltips stay inside the viewport and avoid screen edges ([#59](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/59)).
- CPU, load, and process charts now include legends. Metric cards share a consistent layout. Improved the header, dialogs, and handling of safe areas on mobile devices.
- The theme caches the public Ping task list to avoid duplicate requests. It pauses list updates while the page is in the background or the browser is offline. Updates resume when the page is active and the browser is online. Live status updates run independently.
- If WebGL is unavailable, initialization fails, or the browser loses the graphics context, the globe switches to a flat map. Location lookups exclude non-public IP addresses and invalid coordinates. They can fall back to IPv6 and ignore stale responses. Visitors can view the country map. External city lookups require the appropriate permissions.
- On mobile, tap a tooltip again to close it. Scrolling and long presses no longer open it accidentally. The Ping chart offers 7-, 15-, and 30-day ranges when the server retains enough history. The 6- and 12-hour ranges remain available.
- Section 05 adds **Show node counts on group tabs**. It’s off by default. Counts include offline nodes. Each node counts toward the total for every group it belongs to. Visitors see counts that exclude hidden nodes.

### Show latency sparklines on the dashboard (A4)

Open **Theme settings → 05 · Node cards, lists and quick controls**. Turn on **Show latency by network**, select the routes, and turn on **Use sparklines**. Both switches are off by default. The default card size is still compact.

- Each card shows up to three routes with their names, average latency, history, and packet loss over the past hour. A dash means there is no history. “Unreachable” means all probes failed.
- Hover over the chart or tap it on a phone to see details for a time interval. Swipe to scroll or tap outside the tooltip to close it. With a keyboard, use the left and right arrow keys to select a point and press Escape to close the tooltip. Click a route name to open the full Ping chart.
- Under **Multi-network ping tasks**, select one to three tasks in the order you want them to appear. Clear the selection to restore the overview. The theme accepts numeric arrays, JSON strings, and older lists such as `20,10,30`. If an older admin interface displays `pingtasks` as text, use the dashboard editor to select tasks without typing their IDs.
- Sign in as an administrator and open **Ping tasks by server** at the top of the dashboard. Here you can adjust both display settings and choose global tasks or assign tasks to individual servers. A server’s own task list takes precedence. Clear it to use the global list again. When you save, the theme checks your session and merges your changes with the latest settings for all servers.
- The layout uses towersip’s shared grid, 16 px sparklines, 20 px rows, status colors, and name abbreviations. Card widths and column counts stay the same. Three sparklines add only 24 px to a compact card. Turn off “Use sparklines” to display latency and packet loss as bars for each route.
- In the current version, bars show up to 20 intervals from the past hour. Sparklines adapt to the sampling interval and show up to 60 intervals over the same hour. Gaps indicate missing data. The latest probe does not replace the hourly average.

This release also improves public task caching, background updates, and mobile safe areas. It distinguishes duplicate task names in the legend and escapes tooltip text. See the [integration notes](docs/fork-integration-2026-10-12.md) for sources, design decisions, and test results.

---

## 📜 Earlier releases

This list shows the newest releases first, using the publication dates (UTC) from [GitHub Releases](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases). Select a version to open its release page. See [AICACHE.md](AICACHE.md) for development notes.

- **[v3.3.8](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.8)** · 2026-10-10 · Node details and finance tools now use the theme’s select control. Fixed overlays in dark mode ([#56](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/56)). Added support for nested GPU usage data and corrected GPU memory percentages ([#53](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/pull/53)).
- **[v3.3.7](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.7)** · 2026-08-19 · Cumulative traffic now uses the last value in each time bucket. Averaging the values understated the total ([#49](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/pull/49)).
- **[v3.3.6](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.6)** · 2026-08-14 · The flat map and globe use the same overview card settings. Added the Code Quality workflow.
- **[v3.3.5](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.5)** · 2026-08-11 · Ping tasks on node pages follow the order in Komari Admin.
- **[v3.3.4](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.4)** · 2026-08-10 · Expiration dates appear in red when five days or fewer remain and in yellow when six to ten days remain. For short time ranges, the theme falls back to the older API if CPU history is missing.
- **[v3.3.3](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.3)** · 2026-07-30 · Made the wording for free nodes consistent with how the theme calculates remaining value ([#37](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/37)).
- **[v3.3.2](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.2)** · 2026-07-29 · Metric titles on node cards use outline icons. Mini cards use fixed icon sizes.
- **[v3.3.1](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.1)** · 2026-07-29 · The theme now cleans up Ping queries when you leave the dashboard. Fixed a bug that capped the remaining value after early renewals ([#35](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/issues/35)).
- **[v3.3.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.3.0)** · 2026-07-25 · Expanded search, added favorites and node comparisons, and improved health rankings and deferred rendering. Added seven visual regression scenarios. Restored PWA settings and fixed iOS icons ([#29](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/pull/29)).
- **[v3.2.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.2.0)** · 2026-07-16 · Restored the globe’s original size and fixed a bug that applied the map’s dark styles to the entire page.
- **[v3.1.9](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.9)** · 2026-07-16 · Switched back to the official `komari-web` admin interface. Added a usage-based cost estimator and persistent `local:` backgrounds. Removed the monthly cost shortcut.
- **[v3.1.8](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.8)** · 2026-07-15 · Fixed clipped Swap tooltips in card slots.
- **[v3.1.7](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.7)** · 2026-07-15 · Fixed a bug that left only the background visible after navigating to another page. The Full preset displays all available metrics in the dashboard overview. Updated the embedded admin interface.
- **[v3.1.6](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.6)** · 2026-07-15 · Added light and dark styles for the official admin interface and support for exporting visitor audits. You can now open full charts from latency and packet loss cells. Added early support for traffic rates, hourly rates, and the timestamp used to calculate the one-time startup fee in [Komari PR #604](https://github.com/komari-monitor/komari/pull/604) and [komari-web PR #82](https://github.com/komari-monitor/komari-web/pull/82).
- **[v3.1.5](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.5)** · 2026-07-15 · Added patterns, line styles, and text for users with color vision deficiencies. Visitor audits include early support for trusted source IP addresses and activity records from [Komari PR #602](https://github.com/komari-monitor/komari/pull/602).
- **[v3.1.4](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.4)** · 2026-07-14 · The dashboard now weights packet loss by the number of samples for each task. Each cell shows the loss for its own interval instead of the average for the entire period.
- **[v3.1.3](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.3)** · 2026-07-14 · Page transitions preserve DOM anchors when reduced motion is on.
- **[v3.1.2](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.2)** · 2026-07-14 · Startup tasks run in parallel. If one task fails, the application can still start.
- **[v3.1.1](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.1)** · 2026-07-13 · Fixed dark backgrounds and overlapping Ping tooltips. Restored public Ping history for ordinary nodes and prevented stale requests from replacing newer results.
- **[v3.1.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.1.0)** · 2026-07-13 · Added the metrics dashboard to node details.
- **[v3.0.3](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.0.3)** · 2026-07-13 · Limited the number of history records per request on node pages.
- **[v3.0.2](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.0.2)** · 2026-07-12 · Simplified dashboard cards and kept disk forecasts and sample warnings on node pages.
- **[v3.0.1](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.0.1)** · 2026-07-12 · Added an audit log panel and custom time ranges for load charts.
- **[v3.0.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v3.0.0)** · 2026-07-12 · Added topology, cost comparisons, health summaries, and snapshot exports.

<details>
<summary>Releases before v3.0.0</summary>

- **[v2.3.1](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.3.1)** · 2026-07-08 · Fixed live node metrics that stopped updating.
- **[v2.3.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.3.0)** · 2026-07-08 · Added the `mini` node card size.
- **[v2.2.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.2.0)** · 2026-07-08 · Improved the node list, provider identification, and city lookups.
- **[v2.1.1](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.1.1)** · 2026-07-06 · Removed redundant currency codes from amounts that already displayed a currency symbol.
- **[v2.1.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.1.0)** · 2026-06-30 · Added automatic theme switching based on Beijing time, a way to override the theme in your browser, and support for more currencies.
- **[v2.0.4](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.0.4)** · 2026-06-27 · This release uses the same commit as v2.0.3 (`1070994`).
- **[v2.0.3](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.0.3)** · 2026-06-26 · Moved connection arcs closer to the globe’s surface.
- **[v2.0.2](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.0.2)** · 2026-06-26 · Made HTTP the default RPC transport.
- **[v2.0.1](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.0.1)** · 2026-06-26 · Reduced the work needed to render the globe, calculate totals, and poll for updates.
- **[v2.0.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v2.0.0)** · 2026-06-24 · Added a choice of a textured globe, a dotted globe, or a flat map.
- **[v1.1.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v1.1.0)** · 2026-06-22 · The number of days online now reflects the server’s uptime. On phones, you can scroll horizontally through groups and shortcuts.
- **[v1.0.6](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v1.0.6)** · 2026-06-22 · Build `abefd2a` supports configurable dashboard shortcuts.
- **[v1.0.5](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v1.0.5)** · 2026-06-21 · Fixed missing edges on background images.
- **[v1.0.4](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v1.0.4)** · 2026-06-21 · Added node card sizes and provider aliases.
- **[v1.0.3](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v1.0.3)** · 2026-06-21 · Updated the cache key for the packaged preview image.
- **[v1.0.2](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v1.0.2)** · 2026-06-21 · Updated the theme preview version.
- **[v1.0.1](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v1.0.1)** · 2026-06-21 · Added configurable overview cards and updated the previews.
- **[v1.0.0](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v1.0.0)** · 2026-06-14 · Improved node details and provider identification. Administrators can hide prices from visitors.
- **[0.23](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/komari)** · 2026-06-09 · Improved globe rendering. The release tag is `komari`.
- **[v0.0.22](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v0.0.22)** · 2026-06-07 · Added device scores and updated the interface and globe connections.
- **[v0.0.21](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases/tag/v0.0.21)** · 2026-06-06 · Published the Glassmorphism theme archive.

</details>

---

## ✨ Node details

The node details page organizes metrics from Komari and komari-web by category.

| Category           | Metrics                                                                                             |
| :----------------- | :-------------------------------------------------------------------------------------------------- |
| 💻 CPU             | CPU usage, load, processes                                                                          |
| 🧠 Memory          | Used and total RAM, used and total swap space                                                       |
| 💾 Storage         | Used and total disk space, estimated time until the disk fills up                                   |
| 🚀 GPU             | Overall and per-device GPU utilization, used and total GPU memory, temperature                      |
| 🌐 Network         | Download and upload speeds, traffic this billing cycle, cumulative traffic, TCP and UDP connections |
| 📡 Network quality | Ping latency, packet loss, and statistics across tasks                                              |
| 🌡️ Temperature     | System and GPU temperatures                                                                         |

> The page groups 25 metrics into 12 chart types so you can compare related measurements.

### 📐 Node page layout

| Area                 | Options                                                           |
| :------------------- | :---------------------------------------------------------------- |
| Overview cards       | 18 metric types and 7 presets                                     |
| Chart panel          | 12 chart types and 10 options, including Custom and Advanced JSON |
| Overview card layout | 2 columns on phones, 3 on medium screens, and 4 on wide screens   |
| Tabs                 | Optional tabs for overview, load, and latency                     |
| Compatibility        | Existing chart keys, card slots, and JSON templates still work.   |

---

## 🎨 Customize node details

In the theme settings, choose a preset or list the keys for the cards and charts in the order you want them to appear. You don’t need to edit the source code.

| Feature                                      | Supported |
| :------------------------------------------- | :-------- |
| Overview card presets                        | ✅        |
| Chart presets                                | ✅        |
| Selecting cards and charts by key            | ✅        |
| Standard and full-width commas as separators | ✅        |
| Spaces and semicolons as separators          | ✅        |
| Pasting multiple lines of keys               | ✅        |
| Key descriptions in Komari Admin             | ✅        |
| Older settings                               | ✅        |

### Choosing a preset

| Preset       | What it shows                                                                                                                        |
| :----------- | :----------------------------------------------------------------------------------------------------------------------------------- |
| `Resources`  | CPU, memory, and disk usage                                                                                                          |
| `Network`    | Live network speeds, traffic, and connection counts. Choose `Latency` for Ping latency and packet loss.                              |
| GPU          | GPU usage, GPU memory, temperature, CPU, and RAM. GPU charts appear when you enable “Show GPU charts” and the node reports GPU data. |
| `Operations` | Resource usage, connection and process counts, temperatures, and network quality                                                     |
| `Full`       | All 12 chart types. Your settings and the data each node reports determine which charts appear.                                      |
| `Custom`     | The cards and charts you choose, in the order you specify                                                                            |

---

## 📈 Metric API support

The theme tries the current Metric API first and falls back to the older Komari API when necessary.

```text
Query the Metric API
        ↓
public:queryMetrics / public:getPingMetricStats
        ↓
If required data is missing or the API is unavailable
        ↓
common:getRecords / legacy records
        ↓
Display charts and Ping history
```

| Feature                                                    | Behavior                                                                                     |
| :--------------------------------------------------------- | :------------------------------------------------------------------------------------------- |
| `public:queryMetrics`                                      | ✅ Preferred                                                                                 |
| `public:getPingMetricStats`                                | ✅ Preferred                                                                                 |
| `common:getRecords`                                        | ✅ Automatic fallback                                                                        |
| Custom `start` and `end`                                   | ✅ The Metric API accepts exact times. With older APIs, the theme requests history in hours. |
| Metric `null` values                                       | ✅ Charts show gaps for missing values. These gaps don’t count as packet loss.               |
| Negative values that indicate packet loss in the older API | ✅ Supported                                                                                 |

---

## 📶 Ping monitoring

| Feature                                            | Supported |
| :------------------------------------------------- | :-------- |
| Minimum, maximum, average, and latest latency      | ✅        |
| P50, P99, and jitter                               | ✅        |
| Packet loss across multiple tasks                  | ✅        |
| Tasks with 100% packet loss remain visible         | ✅        |
| Missing values stay distinct from packet loss      | ✅        |
| Custom start and end times                         | ✅        |
| Automatic switching between current and older APIs | ✅        |
| Stale results are ignored when you switch tasks    | ✅        |

Use these charts to investigate jitter, brief periods of packet loss, and other network problems over a specific time range.

---

## 🪟 Dashboard

- Choose a textured globe, a dotted globe, or a flat map.
- Switch between cards and a list. For large lists, the theme renders only the rows near the viewport.
- Choose `mini`, `compact`, `comfortable`, or `large` cards. The default is `compact`.
- The overview presets are Original, Basic, Operations, Resources, Finance, Traffic, GPU, Inventory, Full, and Custom.
- Quick controls include favorites, total traffic, upload and download speeds, peaks, offline nodes, high load, and upcoming expirations. To show the monthly cost, add `monthlyCost` to the dashboard overview cards.
- Cards and lists display each node’s `message` as plain text without using `v-html`.
- Customize image or video backgrounds, glass color palettes, color vision support, and reduced motion.

---

## 🧰 Advanced dashboard tools

When dashboard tools are enabled, visitors can compare nodes. Sign in as an administrator to use the tools below.

| Tool        | Purpose                                                                                                                 |
| :---------- | :---------------------------------------------------------------------------------------------------------------------- |
| 🗺️ Topology | Explore how nodes are related and spot clusters of problems by autonomous system number (ASN), provider, group, or tag. |
| 💰 Value    | Compare costs per CPU core or per GB of memory. You can also compare costs by traffic allowance or billing period.      |
| 🩺 Health   | Review load, disk usage, traffic, offline nodes, and risks flagged by Ping monitoring.                                  |
| 📤 Export   | Save snapshots as JSON or CSV. CSV exports include protection against formula injection.                                |
| 📜 Logs     | Review administrator and visitor activity, inspect security details, and export logs as JSON or CSV.                    |

---

## 🧱 Architecture

New features follow the same path from the interface to the server.

```text
Component
    ↓
Composable
    ↓
Service
    ↓
RequestManager / CacheService
    ↓
API / RPC
```

The request and cache layers share data across views.

- [x] Request deduplication and concurrency limits
- [x] Timeouts, retries, and cleanup after cancellation
- [x] Cache expiration, eviction based on recent use, and reference counting
- [x] Metric Store with fallback to older APIs
- [x] Shared Ping and load history
- [x] Permission checks for sign-in and sensitive actions
- [x] Reactive Vue node indexes and live updates

---

## 🔒 Public access and security

You can view the dashboard and node pages without signing in. The theme checks your permissions when you use features that involve sensitive data.

| Public access                           | Administrator access                                                      |
| :-------------------------------------- | :------------------------------------------------------------------------ |
| Node status and live metrics            | Hidden nodes                                                              |
| Load and Ping history charts            | Topology, cost comparisons, and health summaries                          |
| Ping latency and packet loss statistics | Snapshot exports and audit logs                                           |
| Public provider metadata                | Additional location data, disk forecasts, and other sensitive information |

The following safeguards apply to sensitive actions and user content.

- Only administrators can export snapshots. The browser checks the optional second password. It doesn’t replace the server’s permission checks.
- CSV exports neutralize formula prefixes such as `=`, `+`, `-`, `@`, and `|`.
- The theme allows only supported URL schemes for Markdown links and images and blocks `javascript:`.
- Administrators can hide prices, cost cards, and the admin link from visitors.
- When a session expires, the dashboard returns to the public view.

---

## 📱 WebKit and iOS compatibility

| Environment                             | Behavior                                                                               |
| :-------------------------------------- | :------------------------------------------------------------------------------------- |
| Safari 15.4+                            | Build target for basic functionality                                                   |
| Safari 16.4+                            | Baseline for full Tailwind CSS v4 styling                                              |
| Browsers without `oklch` or `color-mix` | The theme uses sRGB colors and fallback styles to keep text readable.                  |
| Older WebKit versions                   | The theme disables resource-intensive glass effects to keep controls and text visible. |
| Firefox                                 | The theme disables layered `backdrop-filter` effects on dense cards and controls.      |

> On older browsers, the theme prioritizes basic functionality and readable text. Visual effects may look different from those in newer browsers.

---

## ⚙️ Theme settings

Komari Admin reads the settings from [`komari-theme.json`](komari-theme.json). You can change them without editing the source code.

| Category                             | Examples                                                                                                                                         |
| :----------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| General settings and appearance      | Status page language, theme mode, refresh interval, RPC connection mode, default view, and card size                                             |
| Dashboard layout                     | Announcements, map style, IP geolocation URLs, visitor information, glass colors, and color vision support                                       |
| Dashboard overview cards             | 10 presets, custom keys, and display order                                                                                                       |
| Advanced tools and privacy           | Dashboard tools, visibility of the admin link and prices, provider aliases, and a second password for exports                                    |
| Node cards, lists and quick controls | Group counts, network latency, Ping tasks by server, shortcuts, details shown in lists, tags, placement of offline nodes, and warning thresholds |
| Node detail cards                    | 18 metric types, 7 presets, and optional tabs                                                                                                    |
| Node detail charts                   | 12 chart types, 10 options including Custom and Advanced JSON, GPU charts, and custom keys                                                       |
| Custom background                    | Light and dark mode URLs, images or videos, blur, and overlays                                                                                   |

Under **Theme settings → 02 · Dashboard layout → Mobile dashboard card style**, adjust the overview and node cards on touch-first devices. `Default` keeps the desktop glass look, `Detail` matches the node detail cards (50% translucent surface with no blur), `Light Glass` uses 70% tint and light blur, and `Custom` lets you tune opacity and blur independently with the two percentage fields below.

---

## 📦 Installation and upgrades

### Option 1. Install from GitHub

In Komari Admin, open Theme Management and enter the repository URL below to fetch the latest release.

```text
https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism
```

### Option 2. Upload the ZIP file

1. Open the [Releases page](https://github.com/sanrokamlan-prog/komari-theme-Glassmorphism/releases).
2. Under Assets for the latest release, download `komari-theme-Glassmorphism-build-*.zip`.
3. Sign in to Komari Monitor and open **Settings → Theme Management**.
4. Upload the ZIP and enable the theme.
5. Open the theme settings to customize the appearance, cards, quick controls, and advanced tools.

> GitHub’s auto-generated source archives don’t include the built theme. Use the ZIP file from the release assets. For Komari 1.2.x, build the legacy version from source and upload the ZIP file from `legacy/`.

---

## 🛠️ Local development

Use Node.js `^20.19.0` or `>=22.12.0` and Bun `>=1.2.0`. Run the commands from the repository root.

```bash
bun install
bun run dev
bun run lint
bun run build
bun run test:visual
bun run preview
```

Once you’ve reviewed the visual changes, run this command to update the baseline screenshots.

```bash
bun run test:visual:update
```

Before your first visual test, install Chromium with `bunx playwright install chromium`. You’ll find screenshot differences in `test-results/` and `playwright-report/`. If the tests fail in GitHub Actions, the workflow uploads those files as artifacts.

The build creates a directory and a ZIP file in the repository root.

- `dist/`
- `komari-theme-Glassmorphism-build-<short-sha>.zip`

The ZIP file has the following structure.

```text
komari-theme.json
preview.png
dist/
```

> To change the release version, edit only the top-level `version` in [`komari-theme.json`](komari-theme.json). Do not add a top-level `version` to `package.json`.

---

## ⭐ Support

Here are a few ways to support the project.

- ⭐ Star the repository.
- 🍴 Fork the project and contribute code.
- 💬 Report a bug or request a feature.
- 📢 Share the theme with other Komari users.

Every star helps keep the project going.

---

## ☕ Donations and sponsorship

Donations help fund new features, bug fixes, performance improvements, documentation, and long-term maintenance.

Thank you to **可乐杯里泡枸杞**, **Leo Lin**, **HelloWorldx**, and **johnmill** for supporting the project.

---

## 🙏 Acknowledgments

Thank you to **Tokinx**, the original theme author, and to the teams behind [Komari](https://github.com/komari-monitor/komari), [Komari Naive](https://github.com/tonyliuzj/komari-naive), Vue, Vite, reka-ui, and Tailwind CSS. Thanks also to everyone who reported issues, submitted pull requests, or shared suggestions.

These contributors shared code and ideas through their forks. This project adapted their work to fit its architecture. See the [integration notes](docs/fork-integration-2026-10-12.md) for the original commits and details on how the implementations differ.

| Author and project                                                                                                                                           | Code and design contributions                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [towersip](https://github.com/towersip) · [komari-theme-Glassmorphism](https://github.com/towersip/komari-theme-Glassmorphism)                               | A4 network sparklines in SVG, shared column widths and row heights, status colors, abbreviations, history tooltips, independent style controls, and global and per-server task selection. This theme also adapts how the fork handles safe areas on iOS. These features are off by default. The main project preserves peaks and gaps, distinguishes taps from swipes, and checks permissions when merging settings. |
| [thinkemm](https://github.com/thinkemm) · [komari-theme-Glassmorphism](https://github.com/thinkemm/komari-theme-Glassmorphism)                               | Caching the public Ping task list with a time limit, canceling pending requests for task details when a history query stops, and keeping live Ping data on reactive node objects.                                                                                                                                                                                                                                    |
| [VoyagerProbe](https://github.com/VoyagerProbe) · [Glassmorphism-Plus](https://github.com/VoyagerProbe/Glassmorphism-Plus)                                   | HTML escaping in Ping tooltips, distinct legend entries for tasks with the same name, and chart smoothing that preserves gaps while using an exponentially weighted moving average (EWMA). Also contributed label spacing for narrow charts and ideas for shared scheduling, background updates, mobile headers, and dialogs. The main project adapted these ideas to its services and UI components.                |
| [pwremilk](https://github.com/pwremilk) · [komari-theme-Glassmorphism-custom](https://github.com/pwremilk/komari-theme-Glassmorphism-custom)                 | A flat map when WebGL is unavailable. The main project also checks the renderer, handles initialization failures and lost graphics contexts, and adjusts the map layout.                                                                                                                                                                                                                                             |
| [3560912451zz-stack](https://github.com/3560912451zz-stack) · [komari-theme-Glassmorphism](https://github.com/3560912451zz-stack/komari-theme-Glassmorphism) | Filters for non-public IP addresses, invalid zero coordinates, and stale location results. The main project rewrote the code that parses IPv4 and IPv6 addresses, filters mapped addresses, and checks for outdated queries.                                                                                                                                                                                         |
| [casiuna](https://github.com/casiuna) · [Glassmorphism-Enhanced](https://github.com/casiuna/Glassmorphism-Enhanced)                                          | City lookups that fall back from IPv4 to IPv6. The main project retains its permission checks, cache, request deduplication, and country-level fallback.                                                                                                                                                                                                                                                             |
| [zfloong](https://github.com/zfloong) · [komari-theme-Glassmorphism](https://github.com/zfloong/komari-theme-Glassmorphism)                                  | Ping history shortcuts for 7, 15, and 30 days. The main project keeps the 6- and 12-hour options and shows only the ranges covered by the server’s retention period.                                                                                                                                                                                                                                                 |

Group counts draw on thinkemm’s work and are off by default. Mobile gesture handling draws on VoyagerProbe’s work and integrates with the existing reka-ui tooltips.

The source projects use the MIT license. This repository retains the original copyright and license notice in [LICENSE](LICENSE).

## 📄 License

[MIT](LICENSE)
