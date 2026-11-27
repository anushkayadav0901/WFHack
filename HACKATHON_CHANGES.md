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

## External services and limits

Gemini, Groq, Twilio and MetalMandi remain optional. No WhatsApp, telephone, Wispr Flow or browser microphone adapter calls the new conversation service yet. The current collector screen has not been redesigned. Simulated prices, authorizations, bids and ledger records are not real-world data. Recorded payment status is not bank verification. The deterministic parser covers common phrases, not all speech variants. The demo signing key is public and must never be used with real data.

## Verification

- `docker compose up --build -d`: frontend, backend and MongoDB healthy from a keyless startup.
- `npm test` in `backend`: parser tests pass.
- `API_TEST_URL=http://localhost:3000/api npm test`: authenticated API journey passed through price, confirmed lot, bids, confirmed acceptance, collector/recycler visibility, payment and earnings; role and duplicate-request checks passed.
- Frontend build is performed in the Docker image build.
- Backend production dependency audit: zero known advisories after compatible lockfile updates. The development-only `nodemon`/`minimatch` tree still has a moderate advisory.

## Pending competition decisions

Confirm permission to reuse the SIH baseline and retain attribution. Phase 3 must connect browser microphone, speech output and optional dictation to the new API. Phase 6 must verify Twilio webhooks and caller identity before sensitive actions. Browser/offline speech behavior still needs device testing.
