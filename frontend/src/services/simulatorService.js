import { api } from "./api";

export const sendSimulatedWhatsApp = (text) => api("/simulator/whatsapp", { method: "POST", auth: true, body: { text } });

export const sendSimulatedVoiceNote = (audio) => {
  const body = new FormData();
  body.append("audio", audio, audio.name || "voice-note.webm");
  return api("/simulator/whatsapp", { method: "POST", auth: true, body });
};

export const sendSimulatedCall = (payload) => api("/simulator/voice", { method: "POST", auth: true, body: payload });

export const newSimulatedCallSid = () => `SIM${(crypto.randomUUID?.() || `${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9]/g, "").slice(0, 32)}`;
