# Kabadiwala Connect

**His Voice. His Business. His Price.**

Kabadiwala Connect is becoming a voice-first business platform for India's informal scrap collectors. This repository is the ScrapMinds entry for the Scaler × Wispr Flow **India Runs on Voice** hackathon, in the **Livelihoods and Small Business** theme.

## Run the keyless demonstration

Install Docker Desktop, make sure it is running, then run this command from the repository root:

```bash
docker compose up --build
```

Open **http://localhost:3000**, choose collector login, and select **Try the demo · no account needed**. The collector opens at **Kabadi Mitra**. The frontend, backend and MongoDB start together. No Gemini, Groq, Twilio, MetalMandi or other provider credentials are needed. The demo database is initialized automatically and stored in a persistent Docker volume.

On Windows, keep the clone fully available on the device. If it is inside a OneDrive Files On-Demand folder, select the repository in Explorer and choose **Always keep on this device**, or clone it to a normal local folder before building. Docker can otherwise receive zero-byte cloud placeholders instead of source files.

`docker compose down` stops the services and keeps the data. `docker compose down -v` also deletes the demo database volume.

## What works in this checkpoint

- Collector and recycler application screens, on-device material scanner, rate board, auction views, handover records and existing accessibility features remain available.
- The demonstration contains a collector, recycler profiles, dated material prices, active bidding examples, transactions and earnings records.
- An authenticated conversation API understands common Hindi, Marathi, English and Hinglish requests for prices, lot creation, recycler discovery, bids, earnings, payment status and safety guidance.
- Lot creation and bid acceptance require a separate confirmation turn. The engine calls validated business services and reuses the 15-minute auction workflow.
- Conversation context and action receipts are stored in MongoDB. Repeated request IDs do not create another lot or accept another bid.
- API responses identify simulated prices and offers. Handover confirmation leaves payment pending until payment is recorded separately.
- Price cards and spoken replies use the stored price source date. A cached or historical record is never described as a live quote for "today".
- The collector home at `/mitra` sends browser microphone transcripts and dictated or typed commands to the same authenticated action API. It reads responses aloud where the device supports speech synthesis, and shows backend-derived cards and conversation history. The previous dashboard remains at `/dashboard`.

- WhatsApp text, voice notes and photos, and the telephone line (speech or keypad), use the same conversation engine, with the same confirmation and duplicate protection.
- A channel simulator at `/channels` lets anyone try WhatsApp and the phone line without Twilio or keys.

The action engine is available through `POST /api/assistant/turn` with a collector Bearer token. The older floating chat remains on secondary screens.

## WhatsApp, phone and the channel simulator

**Simulator (no keys):** from Kabadi Mitra, open **Try WhatsApp & phone (simulator)**, or go to `/channels`. The WhatsApp tab is a chat; the Phone tab places a simulated call where you press keys or speak. Both send your input through the real WhatsApp and telephone adapters as your own phone number; only Twilio is skipped. Everything there is labelled as simulated.

**WhatsApp (Twilio sandbox):** set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `PUBLIC_BASE_URL` (your public HTTPS URL, e.g. ngrok), and point the sandbox's incoming-message webhook to `https://<public-url>/api/whatsapp/webhook`. Text works without other keys; voice notes need `GROQ_API_KEY` (or `GEMINI_API_KEY`); photo identification needs `GEMINI_API_KEY`. Hindi replies are default; send `ENGLISH` or `HINDI` to switch. A Twilio signature proves the webhook came through Twilio; it does not prove that the sender owns an existing app account. The adapter therefore refuses lots, bids, earnings and payment access for an app account that has not been explicitly associated with that WhatsApp channel. The signed-in simulator is treated as a trusted test association.

**Telephone (Twilio voice number):** set the number's incoming-call webhook to `https://<public-url>/api/voice/incoming`. Callers press 1 for Hindi or 2 for English, then speak or use the keypad. Because caller ID can be faked, accepting offers, earnings and payment details are refused on calls.

Webhook signatures are verified whenever `TWILIO_AUTH_TOKEN` is set.

| Channel | Languages in this release | Notes |
| --- | --- | --- |
| Kabadi Mitra web app | Hindi, Marathi, English and common code-mixed commands | Browser speech, optional Groq recording, Wispr Flow dictation or text |
| WhatsApp | Hindi and English | Marathi is not offered; sensitive actions require a channel-owned or verified association |
| Telephone | Hindi and English | DTMF remains available; bid acceptance, earnings and payment are intentionally restricted |

## Speak with Kabadi Mitra

Select Hindi, Marathi or English, tap the large microphone, allow browser microphone access, and speak a supported request. A finalized transcript is sent to the same action API used by the command field. The assistant shows and speaks the recorded result. Creating a lot or accepting an offer pauses for an explicit second confirmation; say “haan, confirm karo” or use the visible confirmation button. The app stops recognition before playing its own response.

The keyless path uses the browser's Web Speech implementation. Some Chromium installations return the Web Speech `network` error when their browser-managed recognition service cannot connect even though microphone permission is allowed. The interface now shows the exact error code, configured locale, permission state and secure-context state instead of hiding the cause. If `GROQ_API_KEY` is configured on the backend, a **Record instead · Groq Whisper** button is always shown under the microphone, and after a browser-service failure the main microphone switches to recording automatically. It records one command for at most 20 seconds, transcribes it with `whisper-large-v3-turbo`, and sends the transcript to the same `/api/assistant/turn` endpoint. Audio is validated, processed in memory and not retained by this application.

Demonstration sessions recover automatically if a previously cached demo JWT is stale: the client obtains a new demo token once and retries the same request. Real collector sessions are never silently replaced with demo identity; an expired real login is cleared and must authenticate again.

Example flow: “Mere paas paanch kilo copper wire hai. Aaj kya bhaav milega?” → “Haan, mujhe bechna hai. Pickup wala recycler dhundo.” → confirm → “Kaun kitna de raha hai?” → “Doosra offer accept kar do.” → confirm. The demonstration bids are simulated and labelled. The resulting matched lot can be opened in the collector auction and recycler dashboard.

**Wispr Flow workflow:** On a device where Wispr Flow dictation is supported and installed, focus the **“Type or dictate with Wispr Flow”** command input. Dictate the request using Flow, review the inserted text, then press Send or Enter. This is ordinary text input compatibility; this project does not use or claim an embeddable Wispr Flow SDK. Wispr Flow is optional. The full walkthrough and a manual test record are in [docs/WISPR_FLOW.md](docs/WISPR_FLOW.md).

A recording interrupted by the app going to the background or the microphone disconnecting is discarded, not sent half-finished. Transcription timeouts, busy or failed transcription, and blocked microphone permission are shown as clear messages in the selected language.

If browser speech recognition is unavailable or permission is denied, use Wispr Flow dictation or type in the same field. Speech recognition may require a network service even in an installed PWA. Offline speech recognition is not claimed.

To enable the recording fallback locally, put one `GROQ_API_KEY` value in `backend/.env` for a non-Docker backend, or set it once in your shell before Docker Compose starts. Do not concatenate or duplicate the value, and never use a `VITE_` variable for this key. `GROQ_TRANSCRIPTION_MODEL` defaults to `whisper-large-v3-turbo`.

## Verify the checkpoint

With the Docker stack running, use a second terminal:

```bash
cd backend
npm ci
npm test
```

The command above runs language and entity tests. Set `API_TEST_URL=http://localhost:3000/api` and run `npm test` again for the Docker-backed business workflow test. Run `npm test` in `frontend` for localized response tests. In PowerShell:

```powershell
$env:API_TEST_URL='http://localhost:3000/api'
npm test
```

The final Docker-backed release run completed **30 backend tests and 6 frontend tests with no failures or skips**. The API tests cover all eight intents, authorization, clarification, confirmation, duplicate requests, lot creation, bid acceptance, collector and recycler visibility, payment status after handover, WhatsApp identity restrictions, the WhatsApp webhook sell flow, simulated phone calls (speech and keypad), signature validation, missing-provider behaviour and the channel simulator. Provider fixtures are mocked or simulated unless a live provider is explicitly stated.

## Architecture

| Part | Current implementation |
| --- | --- |
| Frontend | React, Vite and PWA, served by Nginx in Docker |
| Backend | Node.js, Express, JWT authentication and REST APIs |
| Data | MongoDB, Mongoose, persistent Docker volume |
| Business actions | Shared conversation and action services using existing pricing, lot, auction and Passport models |
| Optional providers | Gemini, Groq, Twilio and live price sync; unavailable without their own configuration |

Optional local configuration is documented in [backend/.env.example](backend/.env.example). Never put provider keys in frontend variables or commit private credentials. Docker Compose starts in demonstration mode by default. A non-demo backend requires its own `JWT_SECRET` and MongoDB configuration.

## Demonstration boundaries

Prices, recycler profiles, authorization fields, bids and ledger examples in demo mode are **simulated**. They are not live market quotes, verified recycler authorizations or bank-confirmed payments. The demo's public signing key is suitable only for local demonstration data. Browser microphone recognition and voice quality depend on the device and browser. Offline speech has not been verified. WhatsApp and telephone actions are tested with simulated Twilio requests and the in-app simulator; a live Twilio message or call is a separate manual check. The simulator is not evidence of a live Twilio interaction.

Development provenance, new work and test results are recorded in [HACKATHON_CHANGES.md](HACKATHON_CHANGES.md). The imported baseline and hackathon work are separate Git commits. Permission to reuse prior project code in the competition still needs confirmation.
