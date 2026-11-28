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
