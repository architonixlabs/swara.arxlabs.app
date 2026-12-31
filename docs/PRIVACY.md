# Privacy and operational data

Swara's music generation and audio export run locally in the browser or native shell. There are
no accounts, cookies, advertising identifiers, or client-side analytics libraries.

The Android and iOS apps make no network requests, and the Android app has no internet permission. The
public policy for the website and both apps is
[`privacy.html`](../apps/web/public/privacy.html); keep it in step with this file.

The hosted web app makes two small same-origin requests:

- `POST /api/visit` increments one global visit integer.
- `POST /api/play` increments one global play integer.

The service persists only those two aggregate integers. They are not keyed by a person, device,
address, tune, or timestamp, and are retained until the deployment owner resets the counter file.

## What stays on your device

- **My tunes** (`swara.library.v1`), your **language choice** (`swara.lang`) and, if you type one,
  the **sender name** you add to links (`swara.from`) are kept in the browser's local storage on
  your device only. They are never sent anywhere; clearing site data removes them.
- **My people** (`swara.people.v1`): the names, dates and occasions you add are kept in the same local
  storage. They are never sent anywhere. A reminder shows only on the page, when Swara is opened.
- **A recorded voice** (website only) stays in the page's memory until it is removed or the page is closed.
  It is never uploaded, stored or put in a link. It leaves the device only inside a video you share.
- **Your sender name is optional.** When you add it, it is written into the links you send (so the
  person who opens one sees who sent it and can answer), and nowhere else. My tunes keeps the tune
  without it.
- **Gift occasions and messages**, like the tune text, exist only inside the share link you create.
  Nothing is stored on a server. The OG service reads them from a link only to draw that link's
  preview image, and keeps nothing.
- **Videos, flower GIFs and pictures, keepsakes, MIDI and audio** are rendered entirely on your device.
- The **embeddable player** (`/embed/t/…`) behaves like any shared link; a play counts towards the
  same anonymous play total.

## Anonymous operational log

Nginx writes a coarse access log for service health and aggregate GoAccess reports. Each row contains
only time, HTTP method, a route class (`/`, `/t`, `/embed`, `/share`, `/og`, `/assets`, or an API
endpoint), status, and response-byte count. It deliberately substitutes a constant address and omits:

- client IP addresses;
- tune text, path segments, and query strings;
- referrers and user-agent strings;
- cookies or other client identifiers.

Nginx's error log keeps only critical server faults, because its ordinary error lines would quote the
requested path and address.

The repository does not currently enforce automatic expiry of this anonymous log. On the documented
self-hosted deployment it remains in `/srv/weblogs/swara/access.log` until the operator rotates or
deletes it. Before deploying the privacy-preserving format, the operator must remove the historical
log once because older rows used the combined format and may contain IP addresses and readable tune
paths. This migration step is recorded in `deploy/REMOTE-UBUNTU.md`.

## Abuse prevention

For `POST /api/visit` and `POST /api/play` only, nginx uses the connecting address transiently as an
in-memory rate-limit key (30 requests/minute with a burst of 15). The key is not written to disk or
forwarded to the application and disappears when nginx restarts or evicts inactive rate-limit state.
All other application behavior remains local-first; dynamic share cards are generated only when a
share URL is requested.
