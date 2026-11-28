import crypto from "node:crypto";
import { createWhatsAppHandler, defaultDeps as whatsappDeps } from "./whatsappService.js";
import { buildGatherTwiml, buildIncomingTwiml } from "./voiceService.js";

// In-app channel simulator. It sends the signed-in collector's messages through
// the real WhatsApp and telephone adapters (the same code Twilio webhooks
// reach), using the collector's own phone number as the sender. Only the
// Twilio transport is replaced, and every response is labelled as simulated.

const unescapeXml = (value = "") => value
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&amp;/g, "&");

const attributes = (source = "") => Object.fromEntries([...source.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [key, unescapeXml(value)]));

// Turns TwiML into what a caller would hear and what the phone waits for next.
export const describeVoiceTwiml = (xml = "") => {
  const gatherOpen = xml.match(/<Gather([^>]*)>/);
  const gatherAttrs = gatherOpen ? attributes(gatherOpen[1]) : null;
  const gatherBody = xml.match(/<Gather[^>]*>([\s\S]*?)<\/Gather>/)?.[1] || "";
  const sayAll = (source) => [...source.matchAll(/<Say([^>]*)>([\s\S]*?)<\/Say>/g)].map(([, attrs, text]) => ({ language: attributes(attrs).language || "en-IN", text: unescapeXml(text) }));
  const prompt = sayAll(gatherBody);
  const afterGather = gatherOpen ? xml.slice(xml.indexOf("</Gather>") + 9) : xml;
  return {
    said: prompt.length ? prompt : sayAll(afterGather),
    // Said only if the caller stays silent until the gather times out.
    onTimeout: gatherOpen ? sayAll(afterGather) : [],
    waitingFor: gatherAttrs ? {
      keys: true,
      speech: String(gatherAttrs.input || "").includes("speech"),
      numDigits: Number(gatherAttrs.numDigits) || 1,
      finishOnKey: gatherAttrs.finishOnKey || "",
      language: gatherAttrs.language || null,
      seq: Number(new URLSearchParams(String(gatherAttrs.action || "").split("?")[1] || "").get("seq")) || null
    } : null,
    hungUp: !gatherOpen && /<Hangup\s*\/>/.test(xml)
  };
};

export const simulateWhatsApp = async ({ phone, text = "", audio = null }) => {
  const messageSid = `SIM${crypto.randomUUID().replace(/-/g, "")}`;
  if (audio) {
    // Same voice-note path as a real message; only the Twilio media download
    // is replaced by the uploaded recording.
    const handle = createWhatsAppHandler({ ...whatsappDeps, downloadMedia: async () => audio.buffer });
    return handle({ from: phone, mediaUrl: "simulator://voice-note", mediaType: audio.mimetype, messageSid, identityVerified: true });
  }
  return createWhatsAppHandler(whatsappDeps)({ from: phone, body: text, messageSid, identityVerified: true });
};

export const simulateVoice = async ({ phone, event, callSid, digits, speech, confidence, seq }) => {
  const xml = event === "incoming"
    ? await buildIncomingTwiml({ from: phone, callSid })
    : await buildGatherTwiml({ from: phone, callSid, digits, speechResult: speech, confidence, seq });
  return describeVoiceTwiml(xml);
};
