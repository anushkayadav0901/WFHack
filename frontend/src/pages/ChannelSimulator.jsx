import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  HiOutlineArrowLeft, HiOutlineChatBubbleLeftRight, HiOutlineMicrophone, HiOutlinePaperAirplane,
  HiOutlinePhone, HiOutlinePhoneXMark, HiOutlineSpeakerWave, HiOutlineSpeakerXMark, HiOutlineStopCircle
} from "react-icons/hi2";
import { getIntegrationStatus } from "../services/assistantService";
import { newSimulatedCallSid, sendSimulatedCall, sendSimulatedVoiceNote, sendSimulatedWhatsApp } from "../services/simulatorService";
import { MAX_RECORDING_MS, recorderMimeType, recordingExtension, validateRecording } from "../services/speechInput";
import "./ChannelSimulator.css";

const SpeechRecognitionClass = () => window.SpeechRecognition || window.webkitSpeechRecognition;

const WHATSAPP_EXAMPLES = ["help", "Paanch kilo copper ka bhaav?", "Mujhe copper bechna hai", "Kaun kitna de raha hai?", "Doosra offer accept karo", "Mera payment aaya kya?", "ENGLISH", "HINDI"];
const PHONE_EXAMPLES = ["Paanch kilo copper ka bhaav kya hai?", "Mujhe paanch kilo copper bechna hai, pin code 110001", "Kaun kitna de raha hai?", "Doosra offer accept karo"];
const KEYPAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];

const timeLabel = () => new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

function SimulatorNotice() {
  return (
    <p className="sim-notice" role="note">
      <strong>Simulator.</strong> Not a real WhatsApp message or phone call. Your messages go through the same backend code that Twilio webhooks reach, as your own phone number, so lots and offers created here are real records in this app.
    </p>
  );
}

function WhatsAppSimulator({ groqReady }) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const startedRef = useRef(0);
  const limitRef = useRef(null);
  const endRef = useRef(null);
  const canRecord = groqReady && typeof window.MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia) && window.isSecureContext;

  useEffect(() => { endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [messages.length, busy]);
  useEffect(() => () => { streamRef.current?.getTracks().forEach((track) => track.stop()); clearTimeout(limitRef.current); }, []);

  const deliver = useCallback(async (outgoing, request) => {
    setError("");
    setMessages((list) => [...list, { from: "me", ...outgoing, at: timeLabel() }]);
    setBusy(true);
    try {
      const { reply } = await request();
      setMessages((list) => [...list, { from: "mitra", text: reply, at: timeLabel() }]);
    } catch (requestError) {
      setError(requestError.message || "The simulator could not reach the server.");
    } finally {
      setBusy(false);
    }
  }, []);

  const sendText = (text) => {
    const value = text.trim();
    if (!value || busy) return;
    setDraft("");
    deliver({ text: value }, () => sendSimulatedWhatsApp(value));
  };

  const stopRecording = () => { if (recorderRef.current?.state === "recording") recorderRef.current.stop(); };

  const startRecording = async () => {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = recorderMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        clearTimeout(limitRef.current);
        stream.getTracks().forEach((track) => track.stop());
        setRecording(false);
        const durationMs = Date.now() - startedRef.current;
        const type = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunks, { type });
        if (!validateRecording(blob, durationMs).ok) { setError("That voice note was empty, too long or too large. Record one short request."); return; }
        const file = new File([blob], `voice-note.${recordingExtension(type)}`, { type });
        deliver({ voiceSeconds: Math.max(1, Math.round(durationMs / 1000)) }, () => sendSimulatedVoiceNote(file));
      };
      recorderRef.current = recorder;
      startedRef.current = Date.now();
      recorder.start();
      setRecording(true);
      limitRef.current = setTimeout(stopRecording, MAX_RECORDING_MS);
    } catch {
      setError("Recording could not start. Check microphone permission.");
    }
  };

  return (
    <section className="sim-panel" aria-label="WhatsApp simulator">
      <div className="sim-wa-header"><span className="sim-wa-avatar">KM</span><div><strong>Kabadi Mitra</strong><small>WhatsApp · simulated</small></div></div>
      <div className="sim-wa-chat" role="log" aria-live="polite">
        {!messages.length && <p className="sim-empty">Send a message, a voice note, or tap an example below. Replies come from the real WhatsApp adapter.</p>}
        {messages.map((message, index) => (
          <div key={index} className={`sim-bubble ${message.from === "me" ? "is-me" : "is-mitra"}`}>
            {message.voiceSeconds ? <span className="sim-voice-note"><HiOutlineMicrophone /> Voice note · {message.voiceSeconds}s</span> : <p>{message.text}</p>}
            <time>{message.at}</time>
          </div>
        ))}
        {busy && <div className="sim-bubble is-mitra is-typing"><p>typing…</p></div>}
        <div ref={endRef} />
      </div>
      <div className="sim-chips">{WHATSAPP_EXAMPLES.map((example) => <button type="button" key={example} onClick={() => sendText(example)} disabled={busy || recording}>{example}</button>)}</div>
      {error && <p className="sim-error" role="alert">{error}</p>}
      <form className="sim-compose" onSubmit={(event) => { event.preventDefault(); sendText(draft); }}>
        <input type="text" value={draft} maxLength={500} onChange={(event) => setDraft(event.target.value)} placeholder="Type a message" aria-label="Message" disabled={recording} />
        {draft.trim() || !canRecord
          ? <button type="submit" className="sim-round" disabled={busy || !draft.trim()} aria-label="Send"><HiOutlinePaperAirplane /></button>
          : <button type="button" className={`sim-round ${recording ? "is-recording" : ""}`} onClick={recording ? stopRecording : startRecording} disabled={busy} aria-label={recording ? "Stop and send voice note" : "Record voice note"}>{recording ? <HiOutlineStopCircle /> : <HiOutlineMicrophone />}</button>}
      </form>
      <p className="sim-footnote">{canRecord ? "Voice notes are transcribed with Groq Whisper, as on real WhatsApp. Up to 20 seconds; audio is not stored." : groqReady ? "Voice notes need microphone recording over HTTPS or localhost." : "Voice notes need GROQ_API_KEY on the server. Text works without keys."}</p>
    </section>
  );
}

function PhoneSimulator() {
  const [call, setCall] = useState(null);
  const [log, setLog] = useState([]);
  const [busy, setBusy] = useState(false);
  const [digits, setDigits] = useState("");
  const [typed, setTyped] = useState("");
  const [listening, setListening] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [error, setError] = useState("");
  const recognitionRef = useRef(null);
  const endRef = useRef(null);
  const ttsReady = typeof window.speechSynthesis !== "undefined";
  const speechReady = Boolean(SpeechRecognitionClass());
  const waiting = call?.waitingFor;

  useEffect(() => { endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [log.length, busy]);
  useEffect(() => () => { recognitionRef.current?.abort(); window.speechSynthesis?.cancel(); }, []);

  const speakAloud = useCallback((segments) => {
    if (!soundOn || !ttsReady) return;
    window.speechSynthesis.cancel();
    for (const segment of segments) {
      const utterance = new SpeechSynthesisUtterance(segment.text);
      utterance.lang = segment.language;
      window.speechSynthesis.speak(utterance);
    }
  }, [soundOn, ttsReady]);

  const send = useCallback(async (payload, callerLine) => {
    setError("");
    if (callerLine) setLog((list) => [...list, { who: "caller", text: callerLine }]);
    setBusy(true);
    try {
      const result = await sendSimulatedCall(payload);
      setLog((list) => [...list, ...result.said.map((segment) => ({ who: "line", text: segment.text }))]);
      speakAloud(result.said);
      if (result.hungUp || !result.waitingFor) {
        setLog((list) => [...list, { who: "system", text: "Call ended" }]);
        setCall(null);
      } else {
        setCall((current) => ({ ...current, ...payload, waitingFor: result.waitingFor }));
      }
    } catch (requestError) {
      setError(requestError.message || "The simulator could not reach the server.");
    } finally {
      setBusy(false);
    }
  }, [speakAloud]);

  const startCall = () => {
    const callSid = newSimulatedCallSid();
    setLog([{ who: "system", text: "Calling Kabadi Mitra…" }]);
    setDigits("");
    setCall({ callSid, waitingFor: null });
    send({ event: "incoming", callSid }, null);
  };

  const hangUp = () => {
    recognitionRef.current?.abort();
    window.speechSynthesis?.cancel();
    setLog((list) => [...list, { who: "system", text: "You hung up" }]);
    setCall(null);
  };

  const submitKeys = (value) => {
    setDigits("");
    send({ event: "gather", callSid: call.callSid, digits: value, seq: waiting?.seq }, `Pressed ${value.split("").join(" ")}`);
  };

  const pressKey = (key) => {
    if (!call || busy || !waiting) return;
    const multi = waiting.numDigits > 1;
    if (!multi) return submitKeys(key);
    if (key === (waiting.finishOnKey || "#")) return digits && submitKeys(digits);
    const next = `${digits}${key}`.replace(/[*#]/g, "");
    if (next.length >= waiting.numDigits) submitKeys(next);
    else setDigits(next);
  };

  const sendSpeech = (text, confidence = 0.9) => {
    const value = text.trim();
    if (!value || !call || busy || !waiting?.speech) return;
    setTyped("");
    window.speechSynthesis?.cancel();
    send({ event: "gather", callSid: call.callSid, speech: value, confidence, seq: waiting.seq }, `“${value}”`);
  };

  const listen = () => {
    const Recognition = SpeechRecognitionClass();
    if (!Recognition) return;
    window.speechSynthesis?.cancel();
    const recognition = new Recognition();
    recognition.lang = waiting?.language || "hi-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const best = event.results?.[0]?.[0];
      if (best?.transcript) sendSpeech(best.transcript, best.confidence || 0.9);
    };
    recognition.onerror = (event) => setError(event.error === "network" ? "Browser speech recognition returned a network error. Type what you would say instead." : "Speech was not captured. Try again or type it.");
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  return (
    <section className="sim-panel" aria-label="Phone call simulator">
      <div className="sim-phone-header">
        <div><strong>{call ? "On call · Kabadi Mitra" : "Kabadi Mitra helpline"}</strong><small>{call ? (waiting?.speech ? "Speak or press a key" : waiting ? `Enter ${waiting.numDigits > 1 ? `up to ${waiting.numDigits} digits, then #` : "a key"}` : "Connecting…") : "Telephone · simulated"}</small></div>
        <button type="button" className="sim-icon-button" onClick={() => { if (soundOn) window.speechSynthesis?.cancel(); setSoundOn((value) => !value); }} aria-label={soundOn ? "Mute line audio" : "Play line audio"} disabled={!ttsReady}>{soundOn && ttsReady ? <HiOutlineSpeakerWave /> : <HiOutlineSpeakerXMark />}</button>
      </div>
      <div className="sim-call-log" role="log" aria-live="polite">
        {!log.length && <p className="sim-empty">Start a call to hear the real IVR. Press 1 for Hindi or 2 for English, then speak or use the keypad.</p>}
        {log.map((line, index) => <p key={index} className={`sim-line is-${line.who}`}>{line.who === "line" && <span>Line</span>}{line.who === "caller" && <span>You</span>}{line.text}</p>)}
        {busy && <p className="sim-line is-system">…</p>}
        <div ref={endRef} />
      </div>
      {error && <p className="sim-error" role="alert">{error}</p>}
      {call ? (
        <>
          {waiting?.speech && (
            <div className="sim-speak">
              {speechReady && <button type="button" className={`sim-speak-button ${listening ? "is-listening" : ""}`} onClick={listen} disabled={busy || listening}><HiOutlineMicrophone />{listening ? "Listening…" : "Speak"}</button>}
              <form onSubmit={(event) => { event.preventDefault(); sendSpeech(typed); }}>
                <input type="text" value={typed} maxLength={300} onChange={(event) => setTyped(event.target.value)} placeholder="Or type what you'd say" aria-label="What you would say" />
                <button type="submit" className="sim-round" disabled={busy || !typed.trim()} aria-label="Say it"><HiOutlinePaperAirplane /></button>
              </form>
            </div>
          )}
          {waiting?.speech && <div className="sim-chips">{PHONE_EXAMPLES.map((example) => <button type="button" key={example} onClick={() => sendSpeech(example)} disabled={busy}>{example}</button>)}</div>}
          {digits && <p className="sim-digits" aria-live="polite">{digits}</p>}
          <div className="sim-keypad">{KEYPAD.map((key) => <button type="button" key={key} onClick={() => pressKey(key)} disabled={busy || !waiting}>{key}</button>)}</div>
          <button type="button" className="sim-hangup" onClick={hangUp}><HiOutlinePhoneXMark /> Hang up</button>
        </>
      ) : (
        <button type="button" className="sim-call" onClick={startCall} disabled={busy}><HiOutlinePhone /> Call Kabadi Mitra</button>
      )}
      <p className="sim-footnote">Speech here uses your browser's recognition. A real call uses Twilio speech recognition. On a phone call, accepting offers, earnings and payment details are refused because caller ID can be faked.</p>
    </section>
  );
}

export function ChannelSimulator() {
  const [tab, setTab] = useState("whatsapp");
  const [integrations, setIntegrations] = useState(null);
  useEffect(() => { getIntegrationStatus().then(setIntegrations).catch(() => setIntegrations({})); }, []);

  return (
    <div className="sim-page">
      <header className="sim-topbar">
        <div className="sim-shell sim-topbar-inner">
          <Link to="/mitra" className="sim-icon-button" aria-label="Back to Kabadi Mitra"><HiOutlineArrowLeft /></Link>
          <span>Channel simulator</span>
        </div>
      </header>
      <main className="sim-shell sim-main">
        <SimulatorNotice />
        <div className="sim-tabs" role="tablist" aria-label="Channel">
          <button type="button" role="tab" aria-selected={tab === "whatsapp"} className={tab === "whatsapp" ? "is-selected" : ""} onClick={() => setTab("whatsapp")}><HiOutlineChatBubbleLeftRight /> WhatsApp</button>
          <button type="button" role="tab" aria-selected={tab === "phone"} className={tab === "phone" ? "is-selected" : ""} onClick={() => setTab("phone")}><HiOutlinePhone /> Phone call</button>
        </div>
        {tab === "whatsapp" ? <WhatsAppSimulator groqReady={Boolean(integrations?.groq)} /> : <PhoneSimulator />}
        <p className="sim-twilio-status">Live Twilio {integrations?.twilio ? "is configured on this server: real messages and calls also work." : "is not configured on this server: only the simulator is available."}</p>
      </main>
    </div>
  );
}
