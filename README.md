# Cher

A local-first wardrobe pilot for phones and desktop browsers. The sample portrait and eight sample pieces are generated demo assets. They are independent of the live virtual try-on service.

## Run the local sample

Use Node 22 and npm. Run `npm ci`, `npm run build` and `npm start`. Visit http://127.0.0.1:3017. Development mode uses `npm run dev` on the same port. Stop the production preview before starting development.

With APP_URL and DATABASE_URL unset, only localhost or 127.0.0.1 on port 3017 serves the demo. Keep it on loopback. All demo visitors using one browser profile share its sample closet. Try Settings → Start empty for a blank wardrobe. Export any existing edits first. The demo uses rule-based suggestions and simulated weather. Its portrait only represents the original sample outfit. Local photos, touch-ups, wear tracking, preferences, studio and backups work without a provider.

## Configure a private test instance

1. Copy .env.example to .env.local and fill in server values. Keep secrets out of browser code and source control. Use a dedicated PostgreSQL database. APP_URL must be the exact origin without a trailing slash. For phones, serve the app on a trusted HTTPS origin. The included start script binds to loopback for local use or a same-host reverse proxy. Configure the proxy to avoid logging request bodies, cookies, OAuth parameters and images. Allow long-running image requests. Check body limits on the host.
2. Register APP_URL/api/callback for [Google](https://developers.google.com/identity/openid-connect/openid-connect) and [Apple](https://developer.apple.com/help/account/configure-app-capabilities/configure-sign-in-with-apple-for-the-web/). Use the Apple Services ID and a valid signed Apple client secret. Rotate the secret before expiry. Configure Google Calendar separately and add test accounts as needed. Connectors use short-lived access cookies and require reconnection on expiry. Calendar uses the primary calendar. Gmail reads event-specific search snippets only. Leave ENABLE_GMAIL false until eligibility, OAuth verification and any assessment requirements are resolved under [Google’s policy](https://developers.google.com/workspace/gmail/api/policy). Enter missing dress codes in chat. Check [Open-Meteo terms](https://open-meteo.com/en/terms) before deployment.
3. Provide server keys and confirm model access for [OpenAI](https://developers.openai.com/api/docs/guides/image-generation) and [Gemini](https://ai.google.dev/gemini-api/docs/image-generation). Model names are configurable starting points. Review each provider’s retention and pricing. The pilot has no app spending cap. Usage counts in PostgreSQL track calls, including failures. Use provider reports to assess actual cost.
4. From the root run `node --env-file=.env.local invite.mjs` to create the schema and issue one private, single-use link valid for seven days. Treat the link as a secret. The first authenticated identity to redeem it gets the account, including Apple relay users. Repeat for each tester. Rebuild and restart after changing configuration. Use a separate browser profile per user on a shared device.
5. Test both logins and revoked access before inviting anyone. Sign-out removes session cookies but leaves the local wardrobe for the next sign-in. Browser storage is not a vault. Offline access uses the most recent active local profile. Device access and backups should be protected. Never share a backup passphrase. Restore replaces the current wardrobe. Unfinished captures remain in memory while the editor is open. Use one editing tab at a time.

## Verification

- `npm run check` and `npm test` cover type checks, wear edits, inferred preferences, backup validation, invalid IDs and simulated image retries.
- With the production sample running, `node tests/browser.mjs` and `node tests/sprint.mjs` use installed Chrome in temporary profiles. Screenshots go to /tmp. The offline test deliberately disconnects the browser. The Sprint test uses 30 copies of a small synthetic file.
- `bash tests/db.sh` uses local PostgreSQL command-line tools, a temporary private database and port 3018. It starts and stops its own processes. It checks access with a test session, not live OAuth. The private temporary database directory remains under /private/tmp.
- The local worker removes edge-connected pixels similar to the background corners. Use a solid contrasting backdrop. Check translucent lenses, straps and fine edges manually. The editor has a brush and undo. Processing caps the longest side at 2,200 pixels and sends smaller AI references. One request supports up to 14 pieces. Large camera batches and backups may exceed a phone’s memory. No physical device testing has been completed.

## Pilot quality gate

Use at least three consenting adults and the same 12 looks per provider. Include a plain knit, printed text, plaid, dark layers, light layers, close colors, denim, a jacket, shoes, sunglasses, bag straps and a mixed outfit. Repeat difficult looks with extra references. Record anonymous case IDs, provider and model, number of views, elapsed time, cost, retry, wearer rating and fallback. Do not put private images or names in the report. Check face, proportions, item identity, styling and natural drape. Require at least 10 acceptable previews per provider and zero known major errors shown as successes. This benchmark has not run. Previews do not establish physical fit.

Before release, exercise real cameras, uploads and permission denials on iPhone Safari and Android Chrome including installed mode. Verify screen readers, keyboard access, text resizing, account isolation, backup restoration after clearing storage, low storage behavior, consent revocation, calendars with and without dress details, time zones, offline reconnect and request-log privacy. Inspect the generated result and cutouts separately. Withhold failing integrations from the pilot until corrected.
