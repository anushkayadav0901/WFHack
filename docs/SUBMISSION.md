# Submission readiness: Kabadiwala Connect

Scaler × Wispr Flow **India Runs on Voice** · Livelihoods and Small Business · Team ScrapMinds
Deadline from the competition brief: **30 November 2026, 11:59 PM IST**.

## Release check results (28 Nov 2026, local release candidate based on `6887c80`)

| Check | Result |
| --- | --- |
| Fresh clone into `D:\WFHack-final-audit-20261128-848b233`, outside OneDrive, no private `.env` files | Passed |
| `docker compose up --build` with no provider keys and an empty database | Passed: frontend, backend and MongoDB healthy; demo seed ran; Gemini, Groq, Twilio, MetalMandi all reported disabled |
| Keyless demo login and main interface | Passed: `/mitra`, `/dashboard`, `/earnings`, `/prices`, `/scan`, `/channels` all load; hero price question answered |
| Backend tests against the release stack (`API_TEST_URL=http://localhost:3000/api npm test`) | **30 passed, 0 failed, 0 skipped** |
| Frontend tests (`npm test` in `frontend`) | **6 passed, 0 failed** |
| Production frontend build (inside Docker) | Passed. Existing large-bundle warning (about 3 MB minified) remains |
| Secret scan of the full Git history | Clean: no API keys, tokens, private keys or real `.env` files; examples contain placeholders only; no `VITE_` secrets |
| Personal data in source | Only the placeholder number `9876543210` and the demo collector `9999888877` |
| Production dependency audit | Backend: 0 advisories. Frontend tree: 19 advisories (8 low, 7 moderate, 4 high), mainly build tooling and the preserved legacy TensorFlow.js chain; no critical advisory. The release container serves static files with Nginx, not the Vite development server. |

Covered by the automated tests: all eight business intents, multi-turn clarification, lot creation, explicit confirmation, duplicate-action prevention, correct lot-to-bid association, auction creation and bid acceptance, collector and recycler visibility, handover/payment separation, earnings, demo session recovery, missing-provider behaviour, WhatsApp account-association restrictions, the WhatsApp webhook sell flow, simulated phone calls (speech and keypad), Twilio signature checks and the channel simulator.

The clean-clone smoke check also verified demo login, a dated copper price response, the authenticated WhatsApp simulator adapter, `/mitra`, `/channels`, the collector dashboard and a seeded recycler login/dashboard. All optional integration flags were false. The original Docker volumes were stopped but not deleted; the audit used its own project name and fresh volumes.

## Original hackathon work vs the SIH baseline

The SIH project is imported as one baseline commit (`be65847`). Hackathon work is kept in later commits; the final audit fix is local and awaits approval before push.

| Measure (excluding lockfiles) | Lines added |
| --- | --- |
| App and deployment source (`.js`, `.jsx`, `.css`, `.yml`, Nginx/Docker configuration; excluding tests, docs and lockfiles) | about 2,693 added and 606 removed across 54 files |
| Tests | about 672 added across 10 files |
| All hackathon changes excluding lockfiles/build output | about 3,743 added and 826 removed across 77 changed files |

`backend/services/replyLanguage.js` (about 60 lines) is a server copy of the web localizer and should not be counted twice.

## Three-minute demo script

Start the keyless stack beforehand, log in with **Try the demo**, and keep sound on.

| Time | Show | Say / do |
| --- | --- | --- |
| 0:00–0:20 | Title slide or `/mitra` | One line on the problem: about 95% of India's e-waste collectors are informal and sell without price information or income records. Kabadi Mitra lets them run the business by voice. |
| 0:20–0:55 | `/mitra`, Hindi selected | Tap the mic (or dictate with **Wispr Flow** into the command field): "Mere paas paanch kilo copper wire hai, aaj kya bhaav milega?" The price card and spoken Hindi answer appear. |
| 0:55–1:30 | Same screen | "Haan, mujhe isko bechna hai" → PIN code → the app reads the lot back and waits. Say "Haan, confirm karo". Point out that nothing changes until the collector confirms. Then "Kaun kitna de raha hai?" |
| 1:30–1:55 | Same screen | "Doosra offer accept kar do" → read-back → "Haan, confirm karo" → "Mera payment pending hai kya?" (payment stays pending: it is a record, not a bank confirmation) |
| 1:55–2:25 | `/channels` → WhatsApp | Same engine on WhatsApp: tap "Paanch kilo copper ka bhaav?" and "Kaun kitna de raha hai?". Mention voice notes use Groq Whisper. Say clearly that this is the in-app simulator unless you show a real phone. |
| 2:25–2:50 | `/channels` → Phone call | Call, press 1 for Hindi, tap the spoken sale example, press 1 to confirm. Then "Doosra offer accept karo" is refused on a phone call because caller ID can be faked. |
| 2:50–3:00 | Architecture slide | One engine, three channels (app, WhatsApp, phone), explicit confirmation, starts with no keys via Docker. |

If Wispr Flow is installed on the recording device, use it for at least one request on screen; it is the sponsor.

## What can be claimed

- Voice-first collector home in Hindi, Marathi and English, using browser speech, Groq Whisper recording (when configured) or Wispr Flow dictation into the command field.
- One conversation engine with eight business actions, shared by the app, WhatsApp and the telephone line.
- Explicit confirmation and duplicate protection before any lot is created or offer accepted.
- WhatsApp text, voice notes (with Groq or Gemini) and photos (with Gemini) through the engine; telephone speech (Twilio) and keypad through the engine.
- Twilio webhook signature verification; telephone restrictions on sensitive actions.
- WhatsApp financial and mutation restrictions for unlinked existing app accounts; webhook signatures are not presented as user authentication.
- Keyless Docker startup and an in-app channel simulator.

## Do not claim (not implemented or not verified)

- A native Wispr Flow SDK or API integration. Flow is used as ordinary dictation into a text field.
- Live WhatsApp messages or phone calls, unless you have actually tested them with Twilio and can show it. The simulator and automated tests send simulated Twilio requests.
- Real market prices, verified recycler authorisation, real bids or bank-confirmed payments in the demo. These are simulated and labelled.
- Offline speech recognition.
- Marathi on WhatsApp or the phone line (app only).
- A complete production WhatsApp account-linking or OTP flow. Existing app accounts are restricted until a trusted association exists.
- Twilio speech accuracy for real Hindi or Hinglish callers (not measured).
- The SIH baseline features (scanner, auctions, Passport, EPR, analytics) as new hackathon work.

## Still to do by a person

- [ ] Real-device pass: physical microphone, audible spoken replies (Hindi, Marathi, English), and the Groq recording button with a real key.
- [ ] Wispr Flow run on a real device; fill in the table in [WISPR_FLOW.md](WISPR_FLOW.md).
- [ ] Optional: live WhatsApp sandbox and Twilio voice test (see README).
- [ ] Offline/PWA check in normal Chrome (the embedded test browser blocks service workers).
- [ ] Rotate the Groq key that appeared in a local file earlier.
- [ ] Confirm with the organisers that reusing the SIH baseline (with attribution) is allowed.
- [ ] Review and approve the local final-audit fix before any additional push.
- [ ] Record the YouTube demo (under 3 minutes) and export the pitch deck as a text-readable PDF.
- [ ] Submit before 30 Nov, 11:59 PM IST.
