export const demoMode = process.env.DEMO_MODE === "true";
export const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/kabadiwala_connect";

// Public, fixed key for repeatable demo records only. Production must supply one.
export const jwtSecret = process.env.JWT_SECRET || (demoMode ? "kabadiwala-connect-public-demo-key-v1-not-for-real-data" : null);

export const integrationStatus = () => ({
  mode: demoMode ? "demonstration" : "standard",
  gemini: Boolean(process.env.GEMINI_API_KEY),
  groq: Boolean(process.env.GROQ_API_KEY),
  twilio: Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN),
  metalMandi: !demoMode && process.env.METALMANDI_ENABLED === "true"
});
