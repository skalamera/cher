# Clad — Styled by Cher

A local-first wardrobe pilot for phones and desktop browsers. The sample portrait and eight sample pieces are generated demo assets. They are independent of the live virtual try-on service.

## Run the local sample

Use Node 22 and npm. Run `npm ci`, `npm run build` and `npm start`. Visit http://127.0.0.1:3017. Development mode uses `npm run dev` on the same port. Stop the production preview before starting development.

With APP_URL and DATABASE_URL unset, only localhost or 127.0.0.1 on port 3017 serves the demo. Keep it on loopback. All demo visitors using one browser profile share its sample closet. Try Settings → General → Start empty for a blank wardrobe. Export any existing edits first. The demo defaults to local suggestions and simulated weather. For optional text chat, set GEMINI_API_KEY in .env.local, restart the server and manage Gemini chat under Settings → Models. Chat starts on when the key is configured. This shares chat and wardrobe text with Google and may incur API charges. Greetings are handled locally. Its portrait only represents the original sample outfit. Local photos, touch-ups, wear tracking, preferences, studio and backups work without a provider.

### Closet Sprint

Open Closet → Add pieces. Capture repeatedly and tap Finish capture, or upload a batch. Processing continues while the camera stays open. Gemini identification starts on. Turn it off before adding photos to skip automatic labels. This requires a Gemini key and, for signed-in accounts, AI consent under Models. One resized cutout is sent to Gemini per new photo for a name, category, brand, color, type, apparent material and style. Unreadable brands may be blank. Already transparent uploads bypass background removal and can include visible surroundings. The identification toggle is independent of chat and try-on.

Review flagged photos, correct labels or brush edges and mark reviewed. Pinch to zoom from 1× to 4×, drag with two fingers to pan and use one finger to restore or erase. Click any thumbnail to adjust a ready piece. Matching uses a local file hash and approximate color and shape comparison against earlier photos and saved pieces. Choose Skip duplicate or Keep both before approving the batch.

Save & exit pauses the queue. Return to Add pieces → Resume sprint on the same browser, profile and origin. Originals, cutouts, edits and waiting files stay in local IndexedDB until approval, removal or discard. Reset and restore replace an unfinished Sprint. Encrypted exports contain saved pieces only. Let local saving finish before closing the page and use one tab per Sprint.

### Settings

Open Profile for your first name, optional gender and age, and guided body photos. Connectors holds forecast, calendar and email preferences. Memory lets you edit learned preferences or add notes. General groups appearance, chat history, encrypted backups, storage and demo resets.

Settings → Models → API keys accepts Gemini and OpenAI keys for your current browser session. Clad keeps these in server memory for up to 12 hours. The browser receives an opaque session handle. The keys do not go into the wardrobe database or its backups. Removing a session key, ending the session or restarting the server restores the configured server default if present. Use a single server process for session keys. For persistent defaults, configure the private server environment.

### Virtual try-on

Set `GEMINI_API_KEY` or `OPENAI_API_KEY` in the private `.env.local` file and restart Clad. In Settings → Models → Virtual try-on, Gemini (Nano Banana 3) is the default. You can switch to OpenAI (Sunburst). Add a full-body front photo in Settings → Profile → Body photos. Choose Try on in Today or Dress me in Closet Studio. The selected provider receives body and item images for generation and review. A mismatch can trigger one additional generation with that same provider. If the reviewer still flags a difference, Clad keeps the second preview with a review note. Try again requests a new generation. Chat consent is separate. Changing the active image provider requires enabling the new selection.

## Configure a private test instance

1. Copy .env.example to .env.local and fill in server values. Keep secrets out of browser code and source control. Use a dedicated PostgreSQL database. APP_URL must be the exact origin without a trailing slash. For phones, serve the app on a trusted HTTPS origin. The included start script binds to loopback for local use or a same-host reverse proxy. Configure the proxy to avoid logging request bodies, cookies, OAuth parameters and images. Allow long-running image requests. Check body limits on the host.
2. Register APP_URL/api/callback for [Google](https://developers.google.com/identity/openid-connect/openid-connect) and [Apple](https://developer.apple.com/help/account/configure-app-capabilities/configure-sign-in-with-apple-for-the-web/). Use the Apple Services ID and a valid signed Apple client secret. Rotate the secret before expiry. Configure Google Calendar separately and add test accounts as needed. Connectors use short-lived access cookies and require reconnection on expiry. Calendar uses the primary calendar. Gmail reads event-specific search snippets only. Leave ENABLE_GMAIL false until eligibility, OAuth verification and any assessment requirements are resolved under [Google’s policy](https://developers.google.com/workspace/gmail/api/policy). Enter missing dress codes in chat. Check [Open-Meteo terms](https://open-meteo.com/en/terms) before deployment.
3. Provide server keys and confirm model access for [OpenAI](https://developers.openai.com/api/docs/guides/image-generation) and [Gemini](https://ai.google.dev/gemini-api/docs/image-generation). Model names are configurable starting points. Review each provider’s retention and pricing. The pilot has no app spending cap. Usage counts in PostgreSQL track calls, including failures. Use provider reports to assess actual cost.
4. From the root run `node --env-file=.env.local invite.mjs` to create the schema and create the local database schema. OAuth test users can sign in directly without a Clad invite. Add them under Google Auth Platform → Audience while publishing status is Testing. Rebuild and restart after changing configuration. Use a separate browser profile per user on a shared device.
5. Test both logins and revoked access before inviting anyone. Any account permitted by the OAuth provider can sign in without a Clad invitation. Sign-out removes session cookies but leaves the local wardrobe for the next sign-in. Browser storage is not a vault. Offline access uses the most recent active local profile. Device access and backups should be protected. Never share a backup passphrase. Restore replaces the current wardrobe. Unfinished captures remain in memory while the editor is open. Use one editing tab at a time.

### Separate Google sign-in preview

Keep the sample at 127.0.0.1:3017. For the optional local sign-in preview, use an ignored private file named .env.signin.local with APP_URL=http://127.0.0.1:3018, DATABASE_URL=postgresql:///clad?host=/tmp for the local socket, and GOOGLE_ID and GOOGLE_SECRET from a Google web application OAuth client. Register http://127.0.0.1:3018/api/callback. Run `node --env-file=.env.signin.local invite.mjs` privately, then `npm run start:signin` after building. Use the generated link for first access. Account storage on port 3018 is separate from the demo. To copy an existing closet, export an encrypted backup and restore it after signing in.

## Verification

- `npm run check` and `npm test` cover type checks, wear edits, inferred preferences, backup validation, invalid IDs and simulated image retries.
- With the production sample running, `node tests/browser.mjs` and `node tests/sprint.mjs` use installed Chrome in temporary profiles. Screenshots go to /tmp. The offline test deliberately disconnects the browser. The Sprint test uses 30 copies of a small synthetic file and mocks Gemini. Run `node tests/continuous.mjs` for a simulated camera and interrupted queue. Run `node --env-file=.env.signin.local --import tsx tests/google-login.mjs` against the local Clad database for mocked OAuth in a temporary test schema.
- `bash tests/db.sh` uses local PostgreSQL command-line tools, a temporary private database and port 3018. It starts and stops its own processes. It checks access with a test session, not live OAuth. The private temporary database directory remains under /private/tmp.
- The local worker applies [U²-Net small](https://github.com/xuebinqin/U-2-Net) via ONNX Runtime Web. The [rembg weights](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx) and runtime are served locally and cached on first use. Already transparent images bypass segmentation. Use a solid contrasting backdrop. Check translucent lenses, straps and fine edges manually. The editor has a brush and undo. Processing caps the longest side at 2,200 pixels and sends smaller AI references. One request supports up to 14 pieces. Large camera batches and backups may exceed a phone’s memory. No physical device testing has been completed.

## Pilot quality gate

Use at least three consenting adults and the same 12 looks per provider. Include a plain knit, printed text, plaid, dark layers, light layers, close colors, denim, a jacket, shoes, sunglasses, bag straps and a mixed outfit. Repeat difficult looks with extra references. Record anonymous case IDs, provider and model, number of views, elapsed time, cost, retry, wearer rating and fallback. Do not put private images or names in the report. Check face, proportions, item identity, styling and natural drape. Require at least 10 acceptable previews per provider and zero known major errors shown as successes. This benchmark has not run. Previews do not establish physical fit.

Before release, exercise real cameras, uploads and permission denials on iPhone Safari and Android Chrome including installed mode. Verify screen readers, keyboard access, text resizing, account isolation, backup restoration after clearing storage, low storage behavior, consent revocation, calendars with and without dress details, time zones, offline reconnect and request-log privacy. Inspect the generated result and cutouts separately. Withhold failing integrations from the pilot until corrected.
