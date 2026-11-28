import test from "node:test";
import assert from "node:assert/strict";
import { MAX_RECORDING_BYTES, recorderMimeType, recordingExtension, validateRecording } from "../src/services/speechInput.js";

test("recorder chooses a browser-supported speech format", () => {
  const fakeRecorder = { isTypeSupported: (type) => type === "audio/webm" };
  assert.equal(recorderMimeType(fakeRecorder), "audio/webm");
  assert.equal(recordingExtension("audio/ogg;codecs=opus"), "ogg");
});

test("client recording validation rejects empty, oversized and long blobs", () => {
  assert.equal(validateRecording(new Blob([new Uint8Array(300)]), 1000).ok, true);
  assert.equal(validateRecording(new Blob([]), 1000).reason, "empty");
  assert.equal(validateRecording({ size: MAX_RECORDING_BYTES + 1 }, 1000).reason, "large");
  assert.equal(validateRecording(new Blob([new Uint8Array(300)]), 22_000).reason, "long");
});

test("transcription failures map to localized copy, never raw server text", async () => {
  const { transcriptionErrorKey, prefersServerRecording } = await import("../src/services/speechInput.js");
  const { copy } = await import("../src/services/mitraLanguage.js");
  const cases = [
    [{ code: "TRANSCRIPTION_TIMEOUT", status: 504 }, "transcribeTimeout"],
    [{ code: "TRANSCRIPTION_UPSTREAM", status: 429 }, "transcribeBusy"],
    [{ code: "TRANSCRIPTION_UPSTREAM", status: 502 }, "transcribeFailed"],
    [{ code: "NO_SPEECH", status: 422 }, "noSpeechRecorded"],
    [{ code: "TRANSCRIPTION_NOT_CONFIGURED", status: 503 }, "transcriptionUnavailable"],
    [{ code: "AUDIO_TOO_LONG", status: 400 }, "audioError"],
    [{ message: "Failed to fetch" }, "sendError"],
    [{ status: 500, message: "Something went wrong on the server" }, "transcribeFailed"]
  ];
  for (const [error, key] of cases) {
    assert.equal(transcriptionErrorKey(error), key, JSON.stringify(error));
    for (const language of ["en", "hi", "mr"]) assert.ok(copy[language][key], `${language}.${key} is translated`);
  }
  assert.equal(prefersServerRecording("network"), true);
  assert.equal(prefersServerRecording("no-speech"), false);
  for (const language of ["en", "hi", "mr"]) for (const key of ["recordDirect", "recordingStopped", "permissionBlocked"]) assert.ok(copy[language][key], `${language}.${key}`);
});
