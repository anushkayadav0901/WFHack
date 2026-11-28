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

## External services and limits

Gemini, Groq, Twilio and MetalMandi remain optional. WhatsApp and telephone services do not call the new conversation service yet. Wispr Flow compatibility is through its normal dictation into an input, with no claimed SDK. Simulated prices, authorizations, bids and ledger records are not real-world data. Recorded payment status is not bank verification. The deterministic parser covers common phrases, not all speech variants. The demo signing key is public and must never be used with real data.

## Verification

- `docker compose up --build -d`: frontend, backend and MongoDB healthy from a keyless startup of a fully local working-tree copy; the demo seed ran and the backend explicitly reported Gemini disabled.
- The current Windows checkout is under OneDrive Files On-Demand. Docker Desktop reads its cloud reparse points as zero-byte files unless the checkout is pinned locally, so local verification used an exact copy on `D:`. A normal fresh clone is unaffected; the README documents this Windows-specific condition.
- `npm test` in `backend`: 2 parser tests pass; the environment-gated API test is skipped unless its URL is provided.
- `API_TEST_URL=http://localhost:3000/api npm test`: 1 authenticated end-to-end API test passes through the Compose proxy, including confirmation, duplicate protection, collector/recycler visibility and pending payment state.
- `npm test` in `frontend`: 2 localized structured-response tests pass.
- `npm run build`: 847 modules compile and the PWA assets are generated. The pre-existing application bundle remains large (about 2.95 MB minified; 832 KB gzip) and Vite reports a chunk-size warning.
- Mobile browser verification at 390 × 844 showed no horizontal overflow. The full transcript-driven hero journey created lot `VOICE-7CD22DEC2DE4`, accepted the stored second offer for ₹3,550 after explicit confirmation, and displayed it in the collector ledger as pending payment.
- The available in-app browser exposed neither Web Speech Recognition nor Speech Synthesis, so no live microphone audio or audible TTS pass is claimed. The same action-engine command input remained usable and the unsupported-browser path was verified.
- Backend production dependency audit: zero known advisories after compatible lockfile updates. The development-only `nodemon`/`minimatch` tree still has a moderate advisory.

## Pending competition decisions

Confirm permission to reuse the SIH baseline and retain attribution. Phase 6 must verify Twilio webhooks and caller identity before sensitive actions. Offline speech behavior still needs device testing.
