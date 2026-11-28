import { api } from "./api";

export const sendAssistantTurn = (text, language, requestId) => api("/assistant/turn", {
  method: "POST", auth: true, body: { text, language, requestId, sessionKey: "primary" }
});

export const getAssistantSession = () => api("/assistant/session", { auth: true });
export const getIntegrationStatus = () => api("/integrations");
export const getDemoStatus = () => api("/demo/status");
export const transcribeAssistantAudio = (audio, { language, durationMs }) => {
  const body = new FormData();
  body.append("audio", audio, audio.name || "kabadi-mitra.webm");
  body.append("language", language);
  body.append("durationMs", String(Math.round(durationMs)));
  return api("/assistant/transcribe", { method: "POST", auth: true, body });
};
