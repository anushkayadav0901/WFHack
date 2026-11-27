import { api } from "./api";

// Provider credentials stay on the backend; VITE_ values are public bundle data.
export async function sendChatMessage(messages, language = "en") {
  try {
    const { reply } = await api("/chat", { method: "POST", body: { messages, language }, auth: true });
    return (reply || "").trim();
  } catch (error) {
    if (!navigator.onLine || error.message === "Failed to fetch") {
      throw new Error("Cannot reach server. Check your connection or backend configuration.");
    }
    throw error;
  }
}

export const SPEECH_LOCALES = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
};
