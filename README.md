# Stream Switch for Safari

Find other places to watch the film or series in your current tab. Designed for the “I’m watching Gantz on Crunchyroll; can I watch it on Prime in Italian?” workflow.

## What works

- Click the toolbar extension to detect the current title using series metadata, page headings and title tags. Edit the detected title when needed.
- Choose the country where you are watching (Italy by default). This is separate from your preferred audio language (Italian by default).
- Automatically fetch JustWatch’s public search results when the popup opens and show provider names with watch links, without any account or API token. Exact, unambiguous matches open immediately; ambiguous titles require choosing the correct adaptation. Search shortcuts are tucked under More ways to check.
- Optionally add your personal **TMDB API Read Access Token** as an alternative data source for provider results. Choose the correct adaptation and release year before checking availability.
- Open the supplied TMDB watch page for provider links. TMDB does not supply direct playback links through this endpoint.

**Audio is not verified.** This data source reports country-level provider availability, not audio tracks or episode/season coverage. The extension never claims that a title has Italian dubbing. Open the destination catalogue and inspect Audio languages. The preferred audio setting is a reminder; it does not filter provider results. Search shortcuts are not proof that a title is available. Prime search uses the region of your Amazon account. No playback, progress, account or subscription transfers are attempted.

## Build and install in Safari (macOS)

Full Xcode is required to wrap a Web Extension in a Safari app. Command Line Tools alone are insufficient.

1. Install Xcode from the Mac App Store, open it and finish first-launch setup.
2. The scripts automatically use `/Applications/Xcode.app` without changing the system developer directory. For another location, set `DEVELOPER_DIR`.
3. In this directory run:

   ```sh
   npm run package:safari
   ```

   The script detects Apple's current `safari-web-extension-packager` or the older `safari-web-extension-converter` and generates an Xcode project under `build/`.
4. Run `npm run build:safari` for a locally ad hoc signed development app. Open `build/DerivedData/Build/Products/Debug/Stream Switch.app`. Alternatively, open the generated `.xcodeproj`, select the macOS app scheme, configure signing if requested and run the app.
5. For a local unsigned development build, enable Safari’s developer features in Settings → Advanced, then enable Develop → Allow Unsigned Extensions (menu placement may vary by Safari version).
6. Enable Stream Switch in Safari Settings → Extensions. Open a streaming title and click the extension toolbar button. Grant access to the current page if Safari requests it.
7. Optional: get your API Read Access Token from https://www.themoviedb.org/settings/api and save it under Lookup settings. Use the long Read Access Token, not the short v3 API key.

The native macOS app has been built successfully with Xcode and ad hoc signing and its setup window opened. Safari popup runtime verification is still pending manual activation: Safari blocks automated extension enabling. Development builds require Allow Unsigned Extensions; only enable this for local testing. Distribution requires Apple's signing/distribution workflow and compliance with TMDB/JustWatch terms; this is a personal development prototype. The package script also corrects an Xcode 27 converter mismatch between the containing app and extension bundle identifiers.

Apple reference: https://developer.apple.com/documentation/safariservices/packaging-a-web-extension-for-safari
TMDB provider endpoint and attribution: https://developer.themoviedb.org/reference/tv-series-watch-providers

## Development

No dependencies or build step for extension JavaScript.

```sh
npm test
```

Tests cover title cleaning, country separation, offer categories, title disambiguation, request authentication, API errors and parent-series detection. Live API calls require a user token; tests use mocked responses. Manual Safari checks: Crunchyroll series and episode pages, Prime title pages, restricted pages with manual input, same-name film/series results, empty country results, invalid token, country changes during a request, and Italian audio verification on the destination service.

## Privacy

The extension uses `activeTab` and `scripting` only when opened; it has no always-on content scripts and no browsing history permission. Host permissions cover `www.justwatch.com` and `api.themoviedb.org`. Your token and preferences are stored in extension-local browser storage, not encrypted or synced by the extension. Opening the popup automatically sends the detected title and chosen country to JustWatch (or TMDB if configured). Changing country also reruns the lookup. Public JustWatch HTML is parsed locally without executing remote scripts or sending cookies. This integration may break if JustWatch changes its public markup or blocks requests; errors are shown explicitly rather than inventing availability. JustWatch and Prime receive the title when you open their search links. No analytics or backend. Remove the token using Lookup settings → Remove token.

## Files

- `extension/`: Safari-compatible Manifest V3 source, popup, detection and provider client.
- `scripts/package-safari.sh`: creates the native Xcode wrapper.
- `tests/`: Node built-in tests; no dependency installation needed.

## Raycast on macOS

Use **Check Streaming for Current Page** from a film or series page with Raycast Companion enabled in that browser. **Search Streaming Availability** accepts a title directly. When several adaptations match, choose by year and format. The results list shows providers, offer types and links where the data source supplies them.

From this directory, with Node.js 22.22.2 or newer:

```sh
cd raycast
npm ci
npm run dev
```

Wait until the commands appear in Raycast. You can then stop the development watcher with Ctrl+C and continue using the local extension. Set **Country** and **Preferred Audio** in Raycast Settings → Extensions → Stream Switch. To use the richer availability lookup, enter both your **TMDB Read Access Token** ([TMDB settings](https://www.themoviedb.org/settings/api)) and your **Movie of the Night API Key** ([Developer Portal](https://developers.movieofthenight.com/)). TMDB identifies the title, then Movie of the Night returns availability for the selected country using its TMDB ID.

The results distinguish reported preferred audio, tracks that do not list it, and missing audio data. Hover over the audio accessory for the reported languages. For series, use **View Season Availability** to check providers and languages for individual seasons. The audio information is reported by the data source and can be incomplete or stale.

Without a Movie of the Night key, the existing TMDB/JustWatch or public JustWatch lookup remains available. Audio is unverified in those modes.

Raycast sends the detected or entered title to the configured search source. When Movie of the Night is configured, it sends the selected TMDB ID and catalogue country to that API using the key in an HTTP header. Page HTML is parsed locally and browser cookies are omitted from public JustWatch requests.
