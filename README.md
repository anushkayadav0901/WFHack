<div align="center">
  <img src="frontend/public/brand/logo-full.png" alt="Kabadiwala Connect logo" width="300" />

  # Kabadiwala Connect

  ### His Voice. His Business. His Price.

  **A voice-first digital marketplace that helps informal scrap collectors discover indicative prices, find buyers, compare offers and manage their business through natural conversation.**

  **Team ScrapMinds** · Scaler × Wispr Flow — *India Runs on Voice* · Livelihoods and Small Business

  [![Docker Compose](https://img.shields.io/badge/Docker%20Compose-keyless%20demo-2496ED?logo=docker&logoColor=white)](#quick-start-for-judges)
  [![Backend tests](https://img.shields.io/badge/backend%20tests-30%2F30%20passing-16803A)](#tested-reliable-and-honest)
  [![Frontend tests](https://img.shields.io/badge/frontend%20tests-6%2F6%20passing-16803A)](#tested-reliable-and-honest)
  [![Languages](https://img.shields.io/badge/app-Hindi%20%7C%20Marathi%20%7C%20English-4F46E5)](#one-engine-three-access-channels)

  [Quick start](#quick-start-for-judges) · [Product journey](#the-product-in-action) · [Research](#built-from-real-world-research) · [Architecture](#system-architecture) · [Wispr Flow](#wispr-flow-compatible-by-design)
</div>

---

<p align="center">
  <img src="docs/assets/readme/mitra-home-hindi.png" alt="Kabadi Mitra Hindi voice-first collector home" width="48%" />
  <img src="docs/assets/readme/mitra-price-discovery.png" alt="Hindi conversation showing a dated indicative copper price" width="48%" />
</p>

> **What makes this different?** Kabadi Mitra is not a chatbot wrapped around a dashboard. It converts a spoken request into a validated business action: understand the intent, extract material and quantity, recover missing information, read back the exact operation, request confirmation and then call the existing marketplace services.

## Contents

- [The problem](#the-problem)
- [Built from real-world research](#built-from-real-world-research)
- [The product in action](#the-product-in-action)
- [Voice to business, end to end](#voice-to-business-end-to-end)
- [One engine, three access channels](#one-engine-three-access-channels)
- [Wispr Flow-compatible by design](#wispr-flow-compatible-by-design)
- [System architecture](#system-architecture)
- [Technology and engineering decisions](#technology-and-engineering-decisions)
- [SIH foundation and new hackathon work](#sih-foundation-and-new-hackathon-work)
- [Testing and reliability](#tested-reliable-and-honest)
- [Quick start](#quick-start-for-judges)
- [Limits, impact and references](#known-limitations)

## The problem

Scrap collectors already run their businesses through conversation: asking today's rate, describing a material, negotiating a pickup and checking whether money has arrived. Most business software asks them to switch to forms, typed search and multi-screen workflows.

The wider system makes that mismatch important:

| Evidence | What it means for the product |
| --- | --- |
| The **Global E-waste Monitor 2024** reports 62 million tonnes of e-waste in 2022, while only 22.3% was documented as formally collected and recycled. [UNITAR, 2024](https://unitar.org/about/news-stories/press/global-e-waste-monitor-2024-electronic-waste-rising-five-times-faster-documented-e-waste-recycling) | Better collection and traceability tools matter, but environmental claims must be tied to verified handovers—not estimates presented as fact. |
| CPCB estimated **1,601,155.36 tonnes** of e-waste from 21 notified equipment categories in India for FY 2021–22. [CPCB Annual Report 2022–23](https://cpcb.nic.in/openpdffile.php?id=UmVwb3J0RmlsZXMvMTY2OV8xNzI3NDE0NTc1X21lZGlhcGhvdG8yOTAyNy5wZGY%3D) | The opportunity is large enough to require reliable connections between collection and authorized recovery infrastructure. |
| ILO describes both the decent-work deficits and the green-job opportunity in India's e-waste system. [ILO, 2019](https://www.ilo.org/publications/waste-jobs-decent-work-challenges-and-opportunities-management-e-waste) | Formalization should improve safety and livelihoods without erasing the workers and networks that already collect material. |
| GSMA research in India identified functional, language and mobile literacy—including inability to type—as barriers to using mobile internet. [GSMA, 2021](https://www.gsma.com/solutions-and-impact/connectivity-for-good/mobile-for-development/wp-content/uploads/2021/05/Understanding-peoples-mobile-digital-skills-needs.pdf) | Conversation, local language, large controls and familiar channels are core interaction choices, not decorative accessibility features. |

## Built from real-world research

### What the repository actually proves

The original SIH repository was reviewed before this README was rebuilt. It contains the original marketplace implementation, brand system, a feature-journey montage and a small material-reference image library. It does **not** contain interview transcripts, survey instruments, participant counts, field-visit logs or documented consent/provenance for photographs of workers.

For that reason:

- this README does not describe the original material photographs as team field research;
- no participant quote, adoption result or income improvement is claimed;
- original SIH material images remain preserved in [`images/`](images/), but are not presented as primary evidence until their ownership and context are confirmed;
- product decisions below are grounded in repository evidence and explicitly cited secondary research.

<p align="center">
  <img src="docs/assets/readme/original-sih-feature-journey.png" alt="Original SIH Kabadiwala Connect feature journey showing collector, scanner, IVR, WhatsApp, pricing, handover, EPR and assistant screens" width="620" />
  <br />
  <sub>Recovered from the original SIH README: the earlier product journey that became the foundation for the voice-first system.</sub>
</p>

### Evidence translated into design

| Research signal | Product response |
| --- | --- |
| Language, typing and digital-literacy barriers documented by GSMA | Hindi, Marathi and English in the app; voice as the primary collector entry point; text remains an accessible fallback. |
| IBM's India field study found that low-literate users could understand multimodal voice-browser concepts when interaction matched familiar communication patterns. [IBM Research / CSCW, 2013](https://research.ibm.com/publications/contextualized-spoken-web-browser-for-low-literate-users) | Short conversational turns, spoken results, visual cards and explicit error recovery instead of a command grammar users must memorize. |
| Speech and dialled input do not work equally well for every user or context. | Browser speech and optional Whisper coexist with a command field; telephone speech retains DTMF keypad fallback. |
| Informal workers are central to collection but can be excluded from formal EPR structures. [WIEGO, 2023](https://www.wiego.org/blog/waste-pickers-and-epr-india/) | The collector is treated as the business operator: they compare offers, confirm the buyer and retain a traceable transaction record. |
| Formal systems require reliable provenance and authorized processing under India's regulatory framework. [MoEFCC E-Waste Rules, 2022](https://moef.gov.in/uploads/2022/11/E-Waste-Management-Rules-2022.pdf) | Recycler records, handover references and Kabadi Passport data are structured for traceability—but demo authorization is never represented as verified. |

## Introducing Kabadiwala Connect

The platform combines a collector marketplace with a shared conversational action layer. A collector can ask a price, create a lot, find a recycler, hear competing offers, accept one after confirmation, check earnings, check payment status or ask for safety guidance.

The same engine serves the web app, WhatsApp adapter and telephone adapter. External AI improves recognition when configured; it does not get unrestricted database access and it does not invent prices.

### Eight executable intents

`CHECK_PRICE` · `CREATE_LOT` · `FIND_RECYCLERS` · `VIEW_BIDS` · `ACCEPT_BID` · `CHECK_EARNINGS` · `CHECK_PAYMENT` · `SAFETY_GUIDANCE`

## The product in action

### 1. Speak, understand and valuate

<p align="center">
  <img src="docs/assets/readme/mitra-price-discovery.png" alt="Kabadi Mitra Hindi price conversation with stored source date" width="48%" />
  <img src="docs/assets/readme/dated-price-board.png" alt="Demo rate board showing material ranges and source dates" width="48%" />
</p>

Indicative prices come from stored backend records. The interface shows the source date and labels demonstration data; a historical value is not spoken as a live market quote.

### 2. Read back before changing state

<p align="center">
  <img src="docs/assets/readme/explicit-lot-confirmation.png" alt="Kabadi Mitra confirmation card for a five kilogram copper lot" width="48%" />
  <img src="docs/assets/readme/recycler-discovery.png" alt="Recycler matching map with simulated authorization labels" width="48%" />
</p>

Lot creation and bid acceptance never execute from an uncertain transcript alone. Material, quantity, amount and buyer terms are read back before a short-lived confirmation is accepted.

### 3. Reach the same business through familiar channels

<p align="center">
  <img src="docs/assets/readme/channel-whatsapp-simulator.png" alt="Clearly labelled WhatsApp practice simulator using the shared engine" width="48%" />
  <img src="docs/assets/readme/channel-phone-simulator.png" alt="Clearly labelled telephone simulator with Hindi and English prompts and keypad" width="48%" />
</p>

These screenshots show the **keyless in-app simulator**. They are not evidence of a live Twilio message or phone call. With credentials, the same adapters can receive Twilio webhooks.

### 4. Keep the wider marketplace available

<p align="center">
  <img src="docs/assets/readme/collector-dashboard.png" alt="Hindi collector dashboard with offline scanner entry point" width="48%" />
  <img src="docs/assets/readme/material-scanner.png" alt="On-device material scanner entry screen" width="48%" />
</p>

<p align="center">
  <img src="docs/assets/readme/earnings-ledger.png" alt="Collector earnings ledger separating paid and pending records" width="48%" />
  <img src="docs/assets/readme/recycler-dashboard.png" alt="Recycler dashboard showing incoming lots and live bidding" width="48%" />
</p>

The earlier dashboard, scanner, recycler portal, auctions, earnings ledger and handover infrastructure remain available as secondary experiences.

## Voice to business, end to end

| Turn | What Kabadi Mitra does |
| --- | --- |
| **Collector:** “Mere paas paanch kilo copper wire hai. Aaj kya bhaav milega?” | Extracts `copper`, `5 kg` and price intent; returns the stored indicative range, valuation and source date. |
| **Collector:** “Haan, mujhe bechna hai.” | Reuses conversation context, prepares the lot and reads back material, quantity and indicative value. |
| **Collector:** “Haan, confirm karo.” | Creates the lot through validated business services and opens the existing 15-minute auction. |
| **Collector:** “Kaun kitna de raha hai?” | Reads the stored demonstration offers and pickup conditions. |
| **Collector:** “Doosra offer accept kar do.” | Resolves the second stored offer, reads the exact recycler and amount, then waits. |
| **Collector:** “Haan, confirm karo.” | Accepts the selected bid once, records the transaction and keeps payment pending until separately recorded. |

Demo prices, recycler profiles and bids are simulated. Lot creation, confirmation, auction state, idempotency and transaction updates are real application operations against the demo database.

## One engine, three access channels

| Channel | Input | Languages in this release | Deliberate limits |
| --- | --- | --- | --- |
| **Smartphone / PWA** | Browser speech, optional Groq Whisper recording, Wispr Flow dictation or text | Hindi, Marathi, English and common code-mixed commands | Browser recognition can depend on a browser-managed network service; offline speech is not claimed. |
| **WhatsApp** | Text, voice notes and photo context | Hindi and English | Live transport needs Twilio. Voice transcription needs Groq or Gemini. Existing app accounts cannot access sensitive actions until a trusted channel association exists. |
| **Basic telephone** | Twilio speech recognition and DTMF keypad | Hindi and English | Bid acceptance, earnings and payment details are intentionally refused because caller ID alone is not sufficient authentication. |

## Wispr Flow-compatible by design

```text
Speak with Wispr Flow
        ↓
Flow types into the Kabadi Mitra command field
        ↓
The shared engine interprets the request
        ↓
Validated business service runs after confirmation
```

Wispr Flow is used as system-wide dictation into a normal, accessible text field. Kabadiwala Connect does **not** claim a native Wispr Flow SDK or API integration. Flow remains optional: browser speech, Groq recording and manual text use the same `/api/assistant/turn` path.

The exact workflow and blank real-device verification record are documented in [`docs/WISPR_FLOW.md`](docs/WISPR_FLOW.md). Manual Wispr Flow testing is not marked complete.

## System architecture

```mermaid
flowchart LR
  subgraph Channels[Input channels]
    App[Smartphone PWA]
    WA[WhatsApp]
    IVR[Telephone and DTMF]
  end

  App --> Speech[Speech or dictated text]
  WA --> Speech
  IVR --> Speech
  Speech --> Intent[Deterministic intent recognition]
  Intent --> Entities[Material, quantity, offer and location extraction]
  Entities --> Context[Persistent conversation context]
  Context --> Confirm[Validation and explicit confirmation]
  Confirm --> Services[Shared pricing, lot, auction, earnings and safety services]
  Services --> DB[(MongoDB)]
  Services --> Reply[Structured visual and spoken response]

  Groq[Optional Groq Whisper] -. transcription .-> Speech
  Gemini[Optional Gemini] -. enhanced understanding and vision .-> Intent
  Twilio[Optional Twilio transport] -. webhooks .-> WA
  Twilio -. speech and DTMF .-> IVR
```

### Safety boundaries

- Deterministic handling covers the core demo without paid AI keys.
- Optional models can propose an intent; only validated server-side services may mutate data.
- Request receipts prevent repeated voice commands or webhook retries from duplicating actions.
- Audio uploads are authenticated, size/type/duration limited, processed in memory and not retained by the application.
- Handover confirmation and payment status are separate state transitions.
- Twilio signature validation authenticates the webhook transport—not the human sender.

## Technology and engineering decisions

| Layer | Technology | Role |
| --- | --- | --- |
| Collector experience | React, Vite, PWA, Web Speech APIs | Voice-first interface, visual confirmation cards and installable web experience |
| Local resilience | Service worker, Workbox, IndexedDB | Cached application shell, local records and queued synchronization where implemented |
| Offline material recognition | TensorFlow.js, Teachable Machine model | On-device image classification with confidence and manual review path |
| Backend | Node.js, Express, JWT, REST | Authentication, channel adapters and validated business APIs |
| Data | MongoDB, Mongoose | Users, prices, lots, auctions, transactions, sessions and idempotency receipts |
| Optional speech / AI | Groq Whisper, Gemini | Server-side transcription and enhanced understanding when credentials exist |
| Communication | Twilio WhatsApp and Voice | Optional live message, speech and keypad transport |
| Deployment | Docker Compose, Nginx, MongoDB | One-command, three-service keyless demonstration |

### Why keyless mode matters

`docker compose up --build` starts the complete demo without Gemini, Groq, Twilio, MetalMandi or an external database. An idempotent seed supplies clearly labelled demonstration collectors, recyclers, dated prices, auctions, bids and ledger records. Missing providers report unavailable status instead of crashing the product.

## SIH foundation and new hackathon work

The original Smart India Hackathon project is preserved as baseline commit [`be65847`](https://github.com/anushkayadav0901/WFHack/commit/be6584784f4b8863ad94dbed71790b631b06dbe1). Prior-code reuse permission for the new competition still requires organizer confirmation.

| Existing SIH foundation | New *India Runs on Voice* development |
| --- | --- |
| Collector and recycler interfaces | Dockerized keyless deployment and repeatable demo seed |
| Material scanner and offline model | Unified conversational action engine with eight executable intents |
| Price, recycler and auction views | Voice-first Kabadi Mitra collector home |
| Kabadi Passport and handover trail | Hindi, Marathi, English and Hinglish command handling |
| WhatsApp and IVR foundations | Shared-engine WhatsApp and speech-enabled telephone adapters |
| Earnings, safety, EPR and impact screens | Groq Whisper recording fallback and Wispr Flow-compatible input |
| Rule-based anomaly checks | Confirmation receipts, duplicate-action protection and session recovery |
| PWA and offline data foundations | In-app WhatsApp/telephone simulator and channel identity restrictions |

Verified against Git history, excluding imported baseline code, generated lockfiles and build output:

- approximately **2,693 application/deployment source additions** across 54 files;
- approximately **672 test additions** across 10 files;
- **11 distinct hackathon commits** after the imported baseline.

See [`HACKATHON_CHANGES.md`](HACKATHON_CHANGES.md) for commit-by-commit provenance.

## Tested, reliable and honest

Release audit for commit [`535edd8`](https://github.com/anushkayadav0901/WFHack/commit/535edd81a93e21bad045128be6ed69a8fde6762e):

| Verification | Result |
| --- | --- |
| Docker-backed backend tests | **30/30 passed**, 0 failed, 0 skipped |
| Frontend tests | **6/6 passed**, 0 failed |
| Fresh clone with no private `.env` or provider credentials | Passed |
| Docker health | Frontend, backend and MongoDB healthy |
| Production frontend build | Passed; PWA assets generated |
| Backend production dependency audit | 0 known advisories |
| Repository credential scan | No committed provider keys, private environment files or recordings detected |

Automated tests cover all eight intents, multi-turn context, clarification, confirmation, lot-to-bid association, bid acceptance, duplicate-request protection, collector/recycler visibility, payment/handover separation, session recovery, WhatsApp and telephone adapters, simulator routes, webhook signatures and missing-provider behaviour.

**Not represented as passed:** a live Twilio message/call, physical-microphone accuracy, audible TTS quality and Wispr Flow on a real device. The frontend dependency tree also reports 19 advisories (8 low, 7 moderate, 4 high), largely in build tooling and the preserved legacy TensorFlow.js chain; no critical advisory was reported. Full details are in [`docs/SUBMISSION.md`](docs/SUBMISSION.md).

## Quick start for judges

### Requirements

- Docker Desktop with Docker Compose
- A modern browser
- No API key or external account

### Start

```bash
git clone https://github.com/anushkayadav0901/WFHack.git
cd WFHack
docker compose up --build
```

1. Open [http://localhost:3000](http://localhost:3000).
2. Select **Try the demo · no account needed**.
3. Ask Kabadi Mitra: `Mere paas paanch kilo copper wire hai. Aaj kya bhaav milega?`
4. Continue the confirmed sale journey or open `/channels` for the WhatsApp and telephone simulator.
5. Stop with `docker compose down`. Do not add `-v` unless you intentionally want to delete the demo database volume.

### Optional integrations

| Integration | Server-side variable | Keyless fallback |
| --- | --- | --- |
| Groq Whisper recording | `GROQ_API_KEY` | Browser recognition, Wispr Flow dictation or text |
| Gemini understanding / vision | `GEMINI_API_KEY` | Deterministic intent engine and on-device TF.js scanner |
| WhatsApp and telephone transport | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `PUBLIC_BASE_URL` | Authenticated in-app channel simulator |
| External market sync | Provider-specific configuration | Dated, labelled demonstration prices |

Never put provider credentials in `VITE_` variables or commit a private `.env` file. Optional configuration is documented in [`backend/.env.example`](backend/.env.example).

### Troubleshooting

- **Microphone permission:** allow microphone access for `localhost`, then retry.
- **Browser speech `network` error:** browser recognition may depend on an external browser-managed service. Use the command field or configure the server-side Groq recording fallback.
- **Old PWA screen after an update:** close installed app tabs, unregister the old service worker or clear site data, then reload.
- **Docker on OneDrive:** keep the folder fully available offline, or clone to a normal local folder so Docker does not receive cloud placeholders.
- **Port 3000 already in use:** stop the other local stack before starting this one.

## Intended impact and scalability

Kabadiwala Connect is designed to support:

- more accessible digital business tools for people who prefer speaking to typing;
- dated price transparency and clearer offer comparison;
- buyer discovery beyond a collector's immediate intermediary network;
- safer, more understandable handling guidance;
- verifiable earnings, handover and payment-status records;
- connection to formal recovery channels without removing the collector from the decision.

These are **intended benefits**, not measured outcomes. The project has not established adoption, income uplift, recycling volume, revenue or environmental savings in a field deployment.

## Known limitations

- Demo prices, recycler authorization records, bids and payments are simulated.
- Image classification indicates a visual category; it cannot establish chemical composition or recoverable mineral quantity.
- Browser and cloud speech require connectivity to their respective services. Offline speech is not implemented.
- Marathi is supported in the web app, not in the current WhatsApp or telephone adapters.
- Live WhatsApp and telephone operation require Twilio credentials and public HTTPS webhooks.
- A production WhatsApp account-linking/OTP flow is not implemented; sensitive actions for unlinked app accounts are blocked.
- Payment processing is not implemented; the system records payment status.
- Offline synchronization exists only where documented and does not make remote prices or auctions available offline.
- Rule-based anomaly checks are not a trained machine-learning model.
- Primary field-research evidence and photograph provenance are not present in the repository and must be supplied before making team-research claims.

## Team ScrapMinds

Built by **Team ScrapMinds** for **Scaler × Wispr Flow — India Runs on Voice**, under the **Livelihoods and Small Business** theme.

- Current voice-first repository: [anushkayadav0901/WFHack](https://github.com/anushkayadav0901/WFHack)
- Original SIH repository: [anushkayadav0901/Kabadiwala-sih](https://github.com/anushkayadav0901/Kabadiwala-sih)
- Release provenance: [`HACKATHON_CHANGES.md`](HACKATHON_CHANGES.md)
- Submission facts and demo script: [`docs/SUBMISSION.md`](docs/SUBMISSION.md)

## Research references

1. UNITAR & ITU. **Global E-waste Monitor 2024**. [Official release and report](https://unitar.org/about/news-stories/press/global-e-waste-monitor-2024-electronic-waste-rising-five-times-faster-documented-e-waste-recycling).
2. Central Pollution Control Board. **Annual Report 2022–23**. [Official CPCB report](https://cpcb.nic.in/openpdffile.php?id=UmVwb3J0RmlsZXMvMTY2OV8xNzI3NDE0NTc1X21lZGlhcGhvdG8yOTAyNy5wZGY%3D).
3. International Labour Organization. **From Waste to Jobs: Decent work challenges and opportunities in the management of e-waste in India** (2019). [ILO publication](https://www.ilo.org/publications/waste-jobs-decent-work-challenges-and-opportunities-management-e-waste).
4. GSMA. **Understanding people's mobile digital skills needs: Insights from India and Ghana** (2021). [GSMA report](https://www.gsma.com/solutions-and-impact/connectivity-for-good/mobile-for-development/wp-content/uploads/2021/05/Understanding-peoples-mobile-digital-skills-needs.pdf).
5. Mahelaqua et al. **Contextualized spoken web browser for low literate users** (CSCW 2013). [IBM Research](https://research.ibm.com/publications/contextualized-spoken-web-browser-for-low-literate-users).
6. Ministry of Environment, Forest and Climate Change. **E-Waste (Management) Rules, 2022**. [Gazette notification](https://moef.gov.in/uploads/2022/11/E-Waste-Management-Rules-2022.pdf).
7. WIEGO. **Waste Pickers and EPR in India** (2023). [Research and policy analysis](https://www.wiego.org/blog/waste-pickers-and-epr-india/).

---

<div align="center">
  <strong>Kabadiwala Connect</strong><br />
  His Voice. His Business. His Price.
</div>
