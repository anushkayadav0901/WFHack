import test from "node:test";
import assert from "node:assert/strict";
import { inspectAudio, MAX_AUDIO_SECONDS, TranscriptionError, transcribeWithGroq } from "../services/groqTranscriptionService.js";

const wav = (seconds = 1, sampleRate = 8000) => {
  const dataSize = seconds * sampleRate * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write("RIFF", 0); buffer.writeUInt32LE(36 + dataSize, 4); buffer.write("WAVE", 8);
  buffer.write("fmt ", 12); buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22); buffer.writeUInt32LE(sampleRate, 24); buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34); buffer.write("data", 36); buffer.writeUInt32LE(dataSize, 40);
  return buffer;
};

test("audio inspection enforces server-side type, size and duration", async () => {
  const audio = await inspectAudio({ buffer: wav(1), mimetype: "audio/wav", clientDurationMs: 1000 });
  assert.equal(audio.extension, "wav");
  assert.ok(audio.durationSeconds >= 0.9 && audio.durationSeconds <= 1.1);
  await assert.rejects(() => inspectAudio({ buffer: wav(1), mimetype: "text/plain", clientDurationMs: 1000 }), (error) => error instanceof TranscriptionError && error.status === 415);
  await assert.rejects(() => inspectAudio({ buffer: wav(1), mimetype: "audio/wav", clientDurationMs: (MAX_AUDIO_SECONDS + 2) * 1000 }), (error) => error.code === "AUDIO_DURATION_INVALID");
});

test("Groq transcription uses Whisper turbo and returns only normalized text", async () => {
  const previousKey = process.env.GROQ_API_KEY;
  const previousFetch = globalThis.fetch;
  process.env.GROQ_API_KEY = "test-only-key\u0016\u0016";
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://api.groq.com/openai/v1/audio/transcriptions");
    assert.equal(options.headers.Authorization, "Bearer test-only-key");
    assert.equal(options.body.get("model"), "whisper-large-v3-turbo");
    assert.equal(options.body.get("language"), "hi");
    assert.match(options.body.get("prompt"), /कॉपर वायर/);
    assert.equal(options.body.get("file").type, "audio/wav");
    return new Response(JSON.stringify({ text: "  Mere paas   paanch kilo copper wire hai.  " }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const result = await transcribeWithGroq({ buffer: wav(1), mimetype: "audio/wav", language: "hi", clientDurationMs: 1000 });
    assert.equal(result.text, "Mere paas paanch kilo copper wire hai.");
    assert.equal(result.model, "whisper-large-v3-turbo");
  } finally {
    if (previousKey == null) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = previousKey;
    globalThis.fetch = previousFetch;
  }
});

test("missing Groq credentials fail without reading or retaining audio", async () => {
  const previousKey = process.env.GROQ_API_KEY;
  delete process.env.GROQ_API_KEY;
  try {
    await assert.rejects(() => transcribeWithGroq({ buffer: wav(1), mimetype: "audio/wav", language: "en", clientDurationMs: 1000 }), (error) => error.code === "TRANSCRIPTION_NOT_CONFIGURED" && error.status === 503);
  } finally {
    if (previousKey != null) process.env.GROQ_API_KEY = previousKey;
  }
});
