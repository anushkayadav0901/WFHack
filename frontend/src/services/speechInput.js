export const MAX_RECORDING_MS = 20_000;
export const MAX_RECORDING_BYTES = 3 * 1024 * 1024;

export const recorderMimeType = (MediaRecorderClass = globalThis.MediaRecorder) => {
  if (!MediaRecorderClass) return null;
  return ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"]
    .find((type) => MediaRecorderClass.isTypeSupported?.(type)) || "";
};

export const recordingExtension = (mime = "") => {
  if (mime.startsWith("audio/ogg")) return "ogg";
  if (mime.startsWith("audio/mp4")) return "m4a";
  return "webm";
};

export const validateRecording = (blob, durationMs) => {
  if (!blob || blob.size < 256) return { ok: false, reason: "empty" };
  if (blob.size > MAX_RECORDING_BYTES) return { ok: false, reason: "large" };
  if (!Number.isFinite(durationMs) || durationMs < 250) return { ok: false, reason: "short" };
  if (durationMs > MAX_RECORDING_MS + 1_000) return { ok: false, reason: "long" };
  return { ok: true };
};

export const speechEnvironment = () => ({
  secureContext: globalThis.isSecureContext,
  recognition: Boolean(globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition),
  recorder: Boolean(globalThis.MediaRecorder && globalThis.navigator?.mediaDevices?.getUserMedia),
  locale: globalThis.document?.documentElement?.lang || globalThis.navigator?.language
});

// Maps backend transcription error codes to localized copy keys, so the
// collector never sees a raw English server message.
export const transcriptionErrorKey = (error) => {
  if (!error) return "audioError";
  if (error.message === "Failed to fetch") return "sendError";
  const byCode = {
    TRANSCRIPTION_TIMEOUT: "transcribeTimeout",
    TRANSCRIPTION_NETWORK: "transcribeFailed",
    TRANSCRIPTION_UPSTREAM: error.status === 429 ? "transcribeBusy" : "transcribeFailed",
    TRANSCRIPTION_NOT_CONFIGURED: "transcriptionUnavailable",
    NO_SPEECH: "noSpeechRecorded",
    TRANSCRIPT_TOO_LONG: "audioError",
    AUDIO_TOO_SHORT: "audioError",
    AUDIO_TOO_LARGE: "audioError",
    AUDIO_TOO_LONG: "audioError",
    AUDIO_DURATION_INVALID: "audioError",
    AUDIO_TYPE_UNSUPPORTED: "recorderOff"
  };
  if (byCode[error.code]) return byCode[error.code];
  if (error.status === 429) return "transcribeBusy";
  if (error.status === 504) return "transcribeTimeout";
  return "transcribeFailed";
};

// Browser recognition failures that will keep failing on this device; after
// one of these, the microphone button switches to server recording.
export const prefersServerRecording = (errorCode) => ["network", "service-not-allowed", "language-not-supported"].includes(errorCode);
