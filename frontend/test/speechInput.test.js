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
