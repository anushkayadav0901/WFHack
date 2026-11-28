# Using Kabadi Mitra with Wispr Flow

Wispr Flow is a system-wide dictation app: you speak, and Flow types the text into whichever text field has focus. Kabadi Mitra works with Flow through its ordinary command field. **This project does not embed a Wispr Flow SDK or API, and does not claim one.** Flow is optional; the app also accepts browser speech, Groq Whisper recording and typed text.

## Why it fits

Flow turns natural, code-mixed speech into clean text. Kabadi Mitra's engine is built for exactly that text: Hindi, Marathi, English and Hinglish requests about prices, lots, bids, earnings and payments. Flow handles the speech-to-text step on the collector's own device, and Kabadi Mitra handles the business action, with explicit confirmation before anything changes.

## Setup

1. Install Wispr Flow on a supported device (Windows, macOS or iOS) from the official Wispr Flow website, and sign in.
2. In Flow's settings, choose the dictation language you want (Hindi or English work well for code-mixed speech). Note your activation shortcut.
3. Start Kabadi Mitra: `docker compose up --build`, open http://localhost:3000, and choose **Enter demonstration · no account needed**.

## Workflow

1. On the Kabadi Mitra home (`/mitra`), click the field labelled **"Dictate with Wispr Flow or type here"**.
2. Hold or press your Flow shortcut and speak one request, for example:
   *"Mere paas paanch kilo copper wire hai, aaj kya bhaav milega?"*
3. Release. Flow types the text into the field. Check it, then press **Enter** or **Send**.
4. Kabadi Mitra answers on screen and reads the answer aloud (if sound is on).
5. Continue by voice with Flow:
   - *"Haan, mujhe isko bechna hai"* → asks for a PIN code if needed → *"110001"*
   - The app reads back the lot and waits. Dictate *"Haan, confirm karo"* or press **Yes, confirm**.
   - *"Kaun kitna de raha hai?"* → reads the (simulated) offers
   - *"Doosra offer accept kar do"* → read-back → *"Haan, confirm karo"*
   - *"Mera payment pending hai kya?"*

The same Flow dictation also works in the WhatsApp tab of the channel simulator (`/channels`), and in real WhatsApp on a phone where Flow is installed.

## Safety built into the flow

- Nothing that changes data happens on the first request. Creating a lot or accepting an offer always reads back the material, quantity, amount and buyer, then waits up to two minutes for an explicit confirmation.
- If Flow mishears a quantity, the read-back shows it before anything is saved; say "cancel" and dictate again.
- Repeated submissions (double Enter) carry the same request ID and do not create a second lot.

## Manual verification record

Fill this in when testing on a real device. Do not mark a row as passed without actually doing it.

| Date | Device / OS | Flow language | Request dictated | Text Flow inserted | App result | Pass? |
| --- | --- | --- | --- | --- | --- | --- |
| | | | Mere paas paanch kilo copper wire hai, aaj kya bhaav milega? | | | |
| | | | Haan, mujhe isko bechna hai | | | |
| | | | Haan, confirm karo | | | |
| | | | Kaun kitna de raha hai? | | | |
| | | | Doosra offer accept kar do | | | |
| | | | Mera payment pending hai kya? | | | |

## Limits

- Flow availability, languages and accuracy depend on Wispr Flow itself and the device.
- Kabadi Mitra receives only the text Flow types. It cannot see Flow's audio or confidence.
- Without Flow, use the microphone button (browser speech), **Record instead · Groq Whisper** (needs `GROQ_API_KEY` on the server), or type.
