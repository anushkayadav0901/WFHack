# Hackathon development log

## Prior SIH baseline

Imported at commit `be65847`. It already contained collector and recycler screens, JWT login, image scanning, PWA caching, an informational Kabadi Mitra chat, WhatsApp and IVR services, price views, auctions, Kabadi Passport, rule-based anomaly checks and EPR/impact views. These pre-existing modules must not be counted as new hackathon code. Existing documentation describes some intended capabilities more strongly than the implementation supports.

## New Phase 1 work

- Three-service Docker Compose startup with MongoDB persistence, health checks, proxy and startup sequencing.
- Keyless demo login and non-destructive, repeatable seed for a collector, ten simulated recycler profiles, dated prices, an active auction with bids, and paid/pending ledger examples.
- Demo and integration availability endpoints; absent cloud credentials do not stop startup. Browser bundles no longer contain a Groq key fallback.
- Seeded prices and unverified recycler authorization are identified as demonstration data. The price board shows the stored source date. Price sync requires authentication and is unavailable in demo mode.
- Handover no longer marks payment paid automatically.

## New Phase 2 work

- Shared collector conversation service with deterministic Hindi, Marathi, English and Hinglish command handling; optional server-side Groq classification for unfamiliar phrasing.
- Eight intents: price, lot creation, recycler search, bid listing/acceptance, earnings, payment and safety.
- Persistent conversational slots and history, missing-detail clarification, two-minute confirmation requests, request IDs and action receipts to prevent repeated mutations.
- Validated business action services reuse the existing 15-minute auction functions and signed Passport records. Demo-only simulated bids are labelled as such.
- Authenticated `/api/assistant/turn` and `/api/assistant/session` endpoints with collector role checks.

## New Phase 3 work

- A dedicated `/mitra` collector home with a prominent microphone, waveform and listening, processing, speaking and confirmation states. New collector sessions land here; the existing dashboard remains available at `/dashboard`.
- Browser SpeechRecognition or webkitSpeechRecognition sends finalized transcripts to the Phase 2 action endpoint. SpeechSynthesis reads the returned information in the selected locale where available. Recognition is stopped before playback; permission and unavailable-browser states have a command-field fallback.
- The same authenticated command field accepts typed text or Wispr Flow dictation. No Wispr SDK or provider key is embedded in the frontend.
- Contextual cards and restored history use structured backend prices, bids, recycler profiles, earnings, payment statuses and confirmation details. Hindi and Marathi UI and speech text are formed from those data fields.
- Secondary dashboard, scanner, price and earnings navigation remains. WhatsApp and telephone links appear only when public contact numbers and Twilio availability are configured.

### Phase 3 speech reliability follow-up

- The reported browser failure was traced to `SpeechRecognitionErrorEvent.error === "network"`, not a hidden permission denial. The Web Speech recognition service failed its required network communication.
- Browser recognition remains the keyless option. Its failure panel now exposes the exact error code, selected locale, microphone permission state and secure-context state.
- An optional MediaRecorder fallback records a single command for up to 20 seconds and uploads at most 3 MB to an authenticated collector-only endpoint. The backend accepts only supported audio types, checks declared and parsed duration where available, and never writes recordings to disk.
- Groq `whisper-large-v3-turbo` performs multilingual transcription when `GROQ_API_KEY` is present. The transcript is passed to the existing `/api/assistant/turn` action engine; no parallel chatbot or business logic was added.
- Listening, recording, transcribing, processing and speaking are separate UI states. Recognition is aborted and recording is stopped before speech synthesis begins, preventing the assistant reply from becoming the next command.
- Missing Groq credentials return a clear 503 availability response while browser speech, Wispr Flow dictation, text input and keyless Docker startup remain available.
- A stale demo JWT no longer strands the collector on an apparently logged-in screen after transcription. The API client performs one keyless `/api/demo/login` refresh and safely retries the original authenticated request; expired real-account sessions are cleared and returned to login instead of repeatedly failing.
- The reported retry failure had two independent causes: the browser held an expired demo JWT, and the locally supplied Groq value had been duplicated with trailing non-printable characters. Server-side transcription now strips control characters defensively, while invalid credentials still fail normally. The committed example contains no provider credential.
- Deterministic quantity parsing conservatively recovers short speech-engine prefixes immediately before a weight unit (for example, Whisper's `pospanch kilo`) without changing offer-number parsing.

## New Phase 4 work: WhatsApp on the shared engine

- `services/whatsappService.js` is now a channel adapter over the Phase 2 conversation engine (`channel: "whatsapp"`). The SIH-era WhatsApp state machine, which wrote lots directly without an auction, confirmation receipt or duplicate protection, no longer creates lots.
- WhatsApp text supports the same eight intents as the web assistant: price, lot creation with 15-minute bidding, recycler search, bid comparison, confirmed bid acceptance, earnings, payment status and safety.
- Twilio's `MessageSid` is the engine request ID, so a webhook retry replays the stored result instead of repeating an action.
- Voice notes are downloaded in memory (5 MB cap), transcribed with Groq `whisper-large-v3-turbo` (Gemini as fallback), echoed back as "Heard: …" and passed to the engine. Notes over 20 seconds get a clear reply. Audio is not retained.
- Photos still use the existing Gemini classification. The identified material is now stored as conversation context, so replying "5" continues the normal confirmed lot flow instead of creating a lot directly.
- The engine accepts a bare number only as the answer to an outstanding "How many kilograms?" question.
- Hindi WhatsApp replies are formed from structured engine data (`services/replyLanguage.js`, a server copy of the web localizer). English is also supported. Marathi is not yet offered on WhatsApp.
- `services/twilioWebhook.js` verifies `X-Twilio-Signature` on WhatsApp and voice webhooks whenever `TWILIO_AUTH_TOKEN` is set. `PUBLIC_BASE_URL` reconstructs the public webhook URL behind ngrok/nginx. Keyless startup is unaffected. Webhook logs mask the sender number.
- Tests: `test/whatsappAdapter.test.js` (offline, fake dependencies) covers routing, idempotency IDs, voice notes, photo priming, language switching and signature acceptance/rejection. `test/whatsappApi.test.js` runs the full sell flow against a live keyless stack. Neither is a live Twilio message.

## New Phase 4 work: speech on the telephone line

- Callers can speak at the main menu, material menus and after any answer. Twilio `<Gather input="dtmf speech">` in `hi-IN` or `en-IN`, with scrap-business hints, returns text that goes to the shared conversation engine with `channel: "telephone"`. The original keypad menus still work, and 0 always returns to the main menu.
- Keypad sales no longer write lots directly. Material, PIN code and weight are stored as engine context and the engine prepares the lot, so phone lots get the same read-back, explicit confirmation (press 1 or say yes), 15-minute auction and duplicate protection.
- Each prompt carries a `seq` number in its gather URL, and `CallSid:seq` is the engine request ID, so a retried Twilio request replays the stored result. Conversation context is scoped to the call.
- Caller ID can be spoofed, so the engine refuses bid acceptance, earnings and payment details on the telephone channel and points the caller to the app or WhatsApp. Price, recycler search, safety, lot creation in the caller's own name and reading offers remain available.
- Low-confidence recognition (Twilio confidence below 0.35) asks the caller to repeat instead of guessing.
- Spoken replies read rupee amounts as words and lot references character by character. Hindi replies come from the same structured-data localizer as WhatsApp.
- Keypad option 7 is now aluminium (it was "mixed metal", which had no price record, so it always failed).
- Marathi is not offered on the phone line (the existing IVR prompts are Hindi and English only).
- Tests: `test/voiceIvr.test.js` simulates Twilio form posts against the live keyless stack: spoken price, spoken sale confirmed by key, retry replay, restricted actions, low confidence, keypad sale and cancel, and Hindi replies. These are not real phone calls.

## New Phase 4 work: in-app channel simulator

- `/channels` (linked from the Kabadi Mitra home) lets judges try WhatsApp and the phone line without Twilio or any keys. It is labelled as a simulator on screen and in every API response (`simulated: true`).
- `POST /api/simulator/whatsapp` and `POST /api/simulator/voice` are collector-only. They call the real WhatsApp and telephone adapters (`services/channelSimulator.js`) as the signed-in collector's own phone number. Only the Twilio transport is replaced, so lots and offers created there are real app records.
- WhatsApp tab: chat UI, example messages and, when `GROQ_API_KEY` is set, recorded voice notes that use the real voice-note path (only the Twilio media download is replaced).
- Phone tab: the TwiML the IVR returns is turned into spoken lines (read aloud with browser speech synthesis in the line's language) and a keypad that knows whether the line expects one key, several digits plus #, or speech. Speech uses the browser's recognition, or the caller can type what they would say. A real call uses Twilio speech recognition instead.
- Tests: `test/channelSimulator.test.js` (TwiML description offline; both simulator routes against the live stack). Checked in a 375 px mobile browser: WhatsApp Hindi price reply, phone call with Hindi menu, spoken sale read back for confirmation, no horizontal overflow.

## New Phase 5 work: voice reliability and Wispr Flow guide

- When Groq is configured, **Record instead · Groq Whisper** is always shown under the microphone, instead of only after a browser recognition failure. After a browser-service failure (`network`, `service-not-allowed`, `language-not-supported`), the main microphone switches to recording for the rest of the visit.
- A recording interrupted by the app being hidden or the microphone track ending is discarded with a message, not sent half-finished. Recorder errors now also release the microphone.
- Transcription errors (timeout, busy, upstream failure, no speech, not configured, invalid audio, network) map to localized Hindi, Marathi and English messages instead of raw English server text. A blocked microphone permission is shown up front.
- Quantity safety: lot creation always reads back the material and quantity and waits for explicit confirmation, so a misheard quantity is visible before anything is saved.
- `docs/WISPR_FLOW.md`: setup, the dictation workflow, the hero journey and a blank manual verification record. No Wispr SDK is claimed. README updated for WhatsApp, phone, the simulator and Wispr Flow.
- Tests: frontend test for error-code mapping and translations (6 frontend tests pass). The record button was checked in the browser with a dummy key. Physical microphone and Wispr Flow use still require a manual pass on a real device.

## Release check (Phase 6)

A fresh clone with no environment files and an empty database started keylessly with `docker compose up --build`; all three services were healthy and the demo seeded itself. The final release audit runs 30 backend tests (against the running stack) and 6 frontend tests with none skipped. A full-history secret scan found no credentials. Results, the original-code measurement, a three-minute demo script and the list of things not to claim are in [docs/SUBMISSION.md](docs/SUBMISSION.md).

## Final release audit (28 November 2026)

- Price cards and assistant replies now use `priceDate` or `lastSyncedAt`. Historical and cached records are announced as recorded references with their real source date, never as a live price for today.
- The WhatsApp adapter no longer treats a matching phone number as proof of ownership of an existing app account. Channel-owned WhatsApp collectors may use supported actions; an unlinked app account is blocked from lot creation, bids, earnings and payment information. The authenticated in-app simulator passes an explicit trusted association only for that signed-in test session.
- Telephone restrictions on bid acceptance, earnings and payment information remain unchanged.
- The Docker-backed suite now explicitly exercises all eight conversation intents and the WhatsApp account-association restriction. Final local result: 30 backend tests and 6 frontend tests passed.
- Live WhatsApp, live telephone calls, physical-microphone accuracy, audible speech quality and Wispr Flow on a real device remain manual checks; simulated or mocked provider tests are not described as live verification.

## External services and limits

Gemini, Groq, Twilio and MetalMandi remain optional. WhatsApp and the telephone line both call the shared conversation service. The channel simulator works without any of them; it is not evidence of a live Twilio message or call. Wispr Flow compatibility is through its normal dictation into an input, with no claimed SDK. Simulated prices, authorizations, bids and ledger records are not real-world data. Recorded payment status is not bank verification. The deterministic parser covers common phrases, not all speech variants. The demo signing key is public and must never be used with real data.

## Verification

- `docker compose up --build -d`: frontend, backend and MongoDB healthy from a keyless startup of a fully local working-tree copy; the demo seed ran and the backend explicitly reported Gemini disabled.
- The current Windows checkout is under OneDrive Files On-Demand. Docker Desktop reads its cloud reparse points as zero-byte files unless the checkout is pinned locally, so local verification used an exact copy on `D:`. A normal fresh clone is unaffected; the README documents this Windows-specific condition.
- `npm test` in `backend` without `API_TEST_URL`: 21 local tests pass and 9 Docker/API tests skip by design because no running URL is supplied.
- `API_TEST_URL=http://localhost:3000/api npm test`: all 30 tests pass through the Compose proxy with no failures or skips. The Groq response fixture is mocked; this result is not a live-provider claim.
- `npm test` in `frontend`: all 6 tests pass, including demo-session refresh, localized structured responses, source-date speech and recorder validation.
- `npm run build`: 848 modules compile and the PWA assets are generated. The pre-existing application bundle remains large (about 2.96 MB minified; 835 KB gzip) and Vite reports a chunk-size warning.
- Final clean-clone build: 851 modules compile, 21 PWA entries are precached, and the main bundle is about 2.98 MB minified (839 KB gzip). Backend production dependencies report zero known advisories. The frontend dependency tree reports 19 advisories (8 low, 7 moderate, 4 high), primarily in build tooling and the preserved legacy TensorFlow.js chain; the static production image serves only the compiled files through Nginx. No critical advisory is reported. Major dependency replacement was not attempted during the release freeze.
- Mobile browser verification at 390 × 844 showed no horizontal overflow. The full transcript-driven hero journey created lot `VOICE-7CD22DEC2DE4`, accepted the stored second offer for ₹3,550 after explicit confirmation, and displayed it in the collector ledger as pending payment.
- A real WAV payload was sent through the authenticated Docker endpoint to Groq `whisper-large-v3-turbo`; the returned imperfect Hinglish transcript (`Mere pospanch kilo copper wire...`) still resolved to `CHECK_PRICE`, copper and 5 kg, with audio reported as not retained. Five additional WAV payloads completed lot confirmation, stored bid comparison, exact second-offer confirmation and bid acceptance; payment remained pending.
- The user's Chrome screenshots confirm that `getUserMedia`/MediaRecorder reached the recording state. This environment cannot hear the user's physical microphone or audible speaker output, so a physical-microphone accuracy pass and audible TTS quality pass are not claimed. TTS availability/lifecycle and recognition-abort-before-playback remain separately implemented; device listening is still required for final audio QA.
- Backend production dependency audit: zero known advisories after compatible lockfile updates. The development-only `nodemon`/`minimatch` tree still has a moderate advisory.

## Pending competition decisions

Confirm permission to reuse the SIH baseline and retain attribution. A production WhatsApp account-linking flow is still required before existing app accounts may use sensitive actions through WhatsApp. Offline speech is not claimed and still needs device testing if it is ever added.

## UI copy cleanup

Removed repeated developer-facing provider names and raw error details from the normal screens. Demo mode remains marked in the Kabadi Mitra top bar, the channel simulator remains explicitly labelled as practice mode, recycler authorization shows its demo source, and the API still returns `simulated` / `demonstration` flags. Assistant replies are shorter, use local material names in Hindi/Marathi, and describe prices as a recorded dated reference rather than a live price for today.

## Scrap photo identification

- Online identification (Gemini) returns a structured result: image type (scrap item, person, animal, food, scenery, document or screen, blurry, other object), detected object, main material, composition, recommended category, matching price-list ID (only when it genuinely belongs), custom category otherwise, confidence and an uncertainty flag. The backend validates it: a photo that is not scrap never carries a category, and an ID outside the price list is never accepted.
- Photos that are not scrap get a specific message, for example "The uploaded image contains a person rather than a scrap item…", and nothing is selected.
- Real scrap outside the price list (wood, rubber, glass, …) is shown as an AI-detected custom category with an editable name and no invented price; lots record that category.
- Identify uses online identification when it is reachable and falls back to the on-device model otherwise. The on-device model now only accepts a clear prediction (at least 75% and 15 points ahead of the next); otherwise it selects nothing and suggests Identify online. Where the browser supports on-device face detection, faces are rejected offline too.
- WhatsApp photos use the same result: specific Hindi/English reasons for rejected photos, and items without a price-board entry are named instead of being priced as something else.
- Tests: `backend/test/scrapIdentification.test.js`, new WhatsApp photo cases, `frontend/test/identification.test.js`. A live run against Gemini used drawn test pictures (not photographs): person, dog, food, blurry and a plant were rejected; chair, bed and log became wood categories; a wheel became rubber; a bucket, box, laptop and battery matched price-list items.
