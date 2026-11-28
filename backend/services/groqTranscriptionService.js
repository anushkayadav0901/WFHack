import { parseBuffer } from "music-metadata";

const GROQ_TRANSCRIPTION_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
export const GROQ_TRANSCRIPTION_MODEL = process.env.GROQ_TRANSCRIPTION_MODEL || "whisper-large-v3-turbo";
export const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
export const MAX_AUDIO_SECONDS = 20;

const MIME_EXTENSIONS = new Map([
  ["audio/webm", "webm"],
  ["audio/ogg", "ogg"],
  ["audio/wav", "wav"],
  ["audio/x-wav", "wav"],
  ["audio/mpeg", "mp3"],
  ["audio/mp4", "m4a"],
  ["audio/m4a", "m4a"],
  ["audio/flac", "flac"]
]);

const prompts = {
  en: "Kabadiwala scrap-business request. Preserve Hindi, Marathi and English code-mixing, material names, kilograms, offer numbers and confirmation words: copper wire, battery, PCB, LCD, CRT, pickup, recycler, bhaav, paanch kilo, doosra offer, haan confirm karo.",
  hi: "कबाड़ीवाला के कारोबार की बात। हिंदी और अंग्रेज़ी मिले हुए शब्द, सामग्री के नाम, किलो, ऑफ़र नंबर और पुष्टि के शब्द सही रखें: कॉपर वायर, बैटरी, पीसीबी, पिकअप, भाव, पाँच किलो, दूसरा ऑफ़र, हाँ कन्फर्म करो।",
  mr: "कबाडी व्यवसायाची विनंती. मराठी, हिंदी आणि इंग्रजी मिश्र शब्द, साहित्याची नावे, किलो, ऑफर क्रमांक आणि पुष्टीचे शब्द जसेच्या तसे ठेवा: कॉपर वायर, बॅटरी, पीसीबी, पिकअप, पाच किलो, दुसरी ऑफर, हो कन्फर्म करा."
};

export class TranscriptionError extends Error {
  constructor(status, message, code = "TRANSCRIPTION_FAILED") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const groqApiKey = () => (process.env.GROQ_API_KEY || "").trim().replace(/[\u0000-\u001F\u007F]/g, "");
export const isGroqTranscriptionConfigured = () => Boolean(groqApiKey());

const normalizedMime = (mime = "") => mime.toLowerCase().split(";")[0].trim();
export const isSupportedAudioMime = (mime) => MIME_EXTENSIONS.has(normalizedMime(mime));

export const inspectAudio = async ({ buffer, mimetype, clientDurationMs }) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 256) {
    throw new TranscriptionError(400, "The recording is empty or too short.", "AUDIO_TOO_SHORT");
  }
  if (buffer.length > MAX_AUDIO_BYTES) {
    throw new TranscriptionError(413, "The recording is larger than 3 MB.", "AUDIO_TOO_LARGE");
  }
  const mime = normalizedMime(mimetype);
  if (!isSupportedAudioMime(mime)) {
    throw new TranscriptionError(415, "Use a WebM, OGG, WAV, MP3, M4A or FLAC audio recording.", "AUDIO_TYPE_UNSUPPORTED");
  }

  const claimedSeconds = Number(clientDurationMs) / 1000;
  if (!Number.isFinite(claimedSeconds) || claimedSeconds <= 0 || claimedSeconds > MAX_AUDIO_SECONDS + 1) {
    throw new TranscriptionError(400, `Recordings must be ${MAX_AUDIO_SECONDS} seconds or shorter.`, "AUDIO_DURATION_INVALID");
  }

  let measuredSeconds = null;
  try {
    const metadata = await parseBuffer(buffer, { mimeType: mime, size: buffer.length }, { duration: true, skipCovers: true });
    measuredSeconds = Number(metadata.format.duration) || null;
  } catch {
    // Some browser-produced WebM blobs omit a duration header. The client timer
    // is still checked, and the tight byte limit bounds what reaches Groq.
  }
  if (measuredSeconds && measuredSeconds > MAX_AUDIO_SECONDS + 1) {
    throw new TranscriptionError(400, `Recordings must be ${MAX_AUDIO_SECONDS} seconds or shorter.`, "AUDIO_TOO_LONG");
  }
  return { mime, extension: MIME_EXTENSIONS.get(mime), durationSeconds: measuredSeconds || claimedSeconds };
};

// Server-received audio (a WhatsApp voice note) has no client timer, so the
// duration comes from the container header. When the header has no duration,
// the 3 MB byte limit still bounds what reaches Groq.
export const measureAudioSeconds = async (buffer, mimetype) => {
  try {
    const mime = normalizedMime(mimetype);
    const metadata = await parseBuffer(buffer, { mimeType: mime, size: buffer.length }, { duration: true, skipCovers: true });
    return Number(metadata.format.duration) || null;
  } catch {
    return null;
  }
};

export const transcribeVoiceNote = async ({ buffer, mimetype, language = "hi" }) => {
  const seconds = Buffer.isBuffer(buffer) ? await measureAudioSeconds(buffer, mimetype) : null;
  return transcribeWithGroq({ buffer, mimetype, language, clientDurationMs: seconds ? seconds * 1000 : 1000 });
};

export const transcribeWithGroq = async ({ buffer, mimetype, language = "en", clientDurationMs }) => {
  if (!isGroqTranscriptionConfigured()) {
    throw new TranscriptionError(503, "Recording transcription is unavailable because Groq is not configured.", "TRANSCRIPTION_NOT_CONFIGURED");
  }
  const audio = await inspectAudio({ buffer, mimetype, clientDurationMs });
  const selectedLanguage = ["en", "hi", "mr"].includes(language) ? language : "en";
  const form = new FormData();
  form.append("file", new Blob([buffer], { type: audio.mime }), `kabadi-mitra.${audio.extension}`);
  form.append("model", GROQ_TRANSCRIPTION_MODEL);
  form.append("response_format", "json");
  form.append("temperature", "0");
  form.append("language", selectedLanguage);
  form.append("prompt", prompts[selectedLanguage]);

  let response;
  try {
    response = await fetch(GROQ_TRANSCRIPTION_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${groqApiKey()}` },
      body: form,
      signal: AbortSignal.timeout(30_000)
    });
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    throw new TranscriptionError(timedOut ? 504 : 502, timedOut ? "Transcription timed out. Please try a shorter recording." : "Could not reach the transcription service.", timedOut ? "TRANSCRIPTION_TIMEOUT" : "TRANSCRIPTION_NETWORK");
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.warn(`[groqTranscription] upstream ${response.status}: ${detail.slice(0, 160)}`);
    throw new TranscriptionError(response.status === 429 ? 429 : 502, response.status === 429 ? "Transcription is busy. Please wait and try again." : "The transcription service could not process that recording.", "TRANSCRIPTION_UPSTREAM");
  }
  const payload = await response.json().catch(() => ({}));
  const text = typeof payload.text === "string" ? payload.text.trim().replace(/\s+/g, " ") : "";
  if (!text) throw new TranscriptionError(422, "No speech was detected in that recording.", "NO_SPEECH");
  if (text.length > 500) throw new TranscriptionError(422, "The transcription was unexpectedly long. Please record one short command.", "TRANSCRIPT_TOO_LONG");
  return { text, model: GROQ_TRANSCRIPTION_MODEL, language: selectedLanguage, durationSeconds: Number(audio.durationSeconds.toFixed(2)) };
};
