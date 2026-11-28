import twilio from "twilio";

// Twilio signs every webhook with the account auth token over the exact public
// URL it called plus the POST parameters. Behind ngrok/nginx the URL Express
// sees is not the public one, so PUBLIC_BASE_URL (e.g. https://abc.ngrok.app)
// is the reliable way to reconstruct it; forwarded headers are the fallback.
export const twilioWebhookUrl = (req) => {
  const base = (process.env.PUBLIC_BASE_URL || "").trim().replace(/\/+$/, "");
  if (base) return `${base}${req.originalUrl}`;
  const proto = String(req.get("x-forwarded-proto") || req.protocol || "http").split(",")[0].trim();
  const host = String(req.get("x-forwarded-host") || req.get("host") || "").split(",")[0].trim();
  return `${proto}://${host}${req.originalUrl}`;
};

// Validation is enforced whenever TWILIO_AUTH_TOKEN is configured, so a keyless
// demo still starts and the in-app channel simulator keeps working. Setting
// TWILIO_VALIDATE_WEBHOOKS=false is an explicit local-debugging escape hatch.
export const verifyTwilioSignature = ({
  authToken = () => process.env.TWILIO_AUTH_TOKEN,
  enforce = () => process.env.TWILIO_VALIDATE_WEBHOOKS !== "false",
  validate = twilio.validateRequest
} = {}) => (req, res, next) => {
  const token = String(authToken() || "").trim();
  if (!token || !enforce()) return next();
  const signature = req.get("x-twilio-signature");
  if (signature && validate(token, signature, twilioWebhookUrl(req), req.body || {})) return next();
  console.warn("Rejected Twilio webhook with a missing or invalid signature:", { path: req.originalUrl });
  return res.status(403).type("text/plain").send("Invalid Twilio signature");
};
