import { api } from "./api";

export const sendAssistantTurn = (text, language, requestId) => api("/assistant/turn", {
  method: "POST", auth: true, body: { text, language, requestId, sessionKey: "primary" }
});

export const getAssistantSession = () => api("/assistant/session", { auth: true });
export const getIntegrationStatus = () => api("/integrations");
export const getDemoStatus = () => api("/demo/status");
