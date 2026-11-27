import { INTENTS, extractMaterial, extractQuantity } from "./voiceIntent.js";

const URL = "https://api.groq.com/openai/v1/chat/completions";

// Optional language understanding only. Its output is validated before any action.
export const parseWithCloud = async (text) => {
  if (!process.env.GROQ_API_KEY) return null;
  try {
    const response = await fetch(URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
      body: JSON.stringify({
        model: process.env.GROQ_TEXT_MODEL || "llama-3.3-70b-versatile",
        temperature: 0,
        max_tokens: 120,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: `Classify the user's scrap-market request. Return JSON with intent from ${INTENTS.join(", ")} or null, material as one of copper,cables,batteries,PCB,LCD,CRT,motors,aluminum,brass,steel,mixed_plastic or null, and quantityKg as a positive number or null. No prices, IDs, actions or explanations.` },
          { role: "user", content: text.slice(0, 500) }
        ]
      }),
      signal: AbortSignal.timeout(4000)
    });
    if (!response.ok) return null;
    const raw = JSON.parse((await response.json()).choices?.[0]?.message?.content || "{}");
    if (!INTENTS.includes(raw.intent)) return null;
    const material = typeof raw.material === "string" ? extractMaterial(raw.material) : null;
    const quantityKg = Number(raw.quantityKg);
    return { intent: raw.intent, entities: { material, quantityKg: quantityKg > 0 && quantityKg <= 500 ? quantityKg : extractQuantity(text) } };
  } catch {
    return null;
  }
};
