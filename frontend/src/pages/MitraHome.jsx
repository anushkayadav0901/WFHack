import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  HiOutlineArrowRight, HiOutlineCamera, HiOutlineChatBubbleLeftRight, HiOutlineCheckCircle, HiOutlineClock,
  HiOutlineExclamationCircle, HiOutlineMapPin, HiOutlineMicrophone,
  HiOutlinePaperAirplane, HiOutlineSpeakerWave, HiOutlineSpeakerXMark,
  HiOutlineSquares2X2, HiOutlineTag, HiOutlineWallet, HiOutlineXMark
} from "react-icons/hi2";
import { BrandMark } from "../components/icons/Illustrations";
import { useApp } from "../context/AppContext";
import { getAssistantSession, getDemoStatus, getIntegrationStatus, sendAssistantTurn, transcribeAssistantAudio } from "../services/assistantService";
import { copy, formatAssistantResult, rupees, speechLocale } from "../services/mitraLanguage";
import { MAX_RECORDING_MS, prefersServerRecording, recorderMimeType, recordingExtension, speechEnvironment, transcriptionErrorKey, validateRecording } from "../services/speechInput";
import "./MitraHome.css";

const SpeechRecognitionClass = () => window.SpeechRecognition || window.webkitSpeechRecognition;
const voiceError = (error, words) => {
  if (error === "not-allowed" || error === "service-not-allowed") return words.permission;
  if (error === "no-speech") return words.noSpeech;
  if (error === "network") return words.micNetwork;
  return words.micError;
};

function ResultCard({ result, language }) {
  if (!result) return null;
  const words = copy[language] || copy.en;
  const data = result.data || {};
  const preview = result.cards?.find((card) => card.type === "lot_preview");
  const bid = result.cards?.find((card) => card.type === "bid");
  const price = result.intent === "CHECK_PRICE" && result.status === "answered";
  const earnings = result.intent === "CHECK_EARNINGS" && result.status === "answered";
  const payment = result.intent === "CHECK_PAYMENT" && data.reference;
  const recyclerList = result.intent === "FIND_RECYCLERS" && data.recyclers?.length;
  const bids = result.intent === "VIEW_BIDS" && data.bids?.length;
  const lotCreated = result.intent === "CREATE_LOT" && result.status === "completed";
  const accepted = result.intent === "ACCEPT_BID" && result.status === "completed";
  if (!price && !earnings && !payment && !recyclerList && !bids && !lotCreated && !accepted && !preview && !bid) return null;

  return (
    <section className="mitra-result" aria-label={words.status}>
      <div className="mitra-result-head">
        <span className="mitra-result-icon">{price ? <HiOutlineTag /> : earnings || payment ? <HiOutlineWallet /> : recyclerList ? <HiOutlineMapPin /> : <HiOutlineCheckCircle />}</span>
        <span>{price ? words.prices : earnings ? words.earnings : payment ? words.pending : recyclerList ? words.recyclers : bids ? words.offer : lotCreated ? words.lotReady : accepted ? words.matched : words.confirmation}</span>
        {(result.demonstration || data.simulated || preview?.simulated || bid?.simulated) && <span className="mitra-demo-pill">{words.demo}</span>}
      </div>
      {price && <>
        <div className="mitra-result-main">{data.material} <strong>{rupees(data.minPerKg)}–{rupees(data.maxPerKg)}<small>/kg</small></strong></div>
        {data.indicativeTotal != null && <p className="mitra-result-note">{data.quantityKg} kg · {words.approximate} <b>{rupees(data.indicativeTotal)}</b></p>}
        <p className="mitra-result-meta">{words.source}: {data.source} · {data.sourceDate ? new Date(data.sourceDate).toLocaleDateString(speechLocale(language)) : "—"}</p>
      </>}
      {preview && <><div className="mitra-result-main">{preview.quantityKg} kg {preview.material} <strong>{rupees(preview.indicativeTotal)}</strong></div><p className="mitra-result-note">15 min · {words.approximate}</p></>}
      {lotCreated && <><div className="mitra-result-main">{data.reference}</div><Link className="mitra-result-link" to={`/auction/${data.lotId}`}>{words.offer} <HiOutlineArrowRight /></Link></>}
      {(bid && !bids) && <div className="mitra-offer-row"><span>{bid.index}. {bid.recyclerName}<small>{bid.pickupAvailable ? words.pickup : words.noPickup}</small></span><strong>{rupees(bid.amount)}</strong></div>}
      {bids && data.bids.map((item) => <div className="mitra-offer-row" key={item.recyclerId}><span>{item.index}. {item.recyclerName}<small>{item.pickupAvailable ? words.pickup : words.noPickup}{item.simulated ? ` · ${words.simulated}` : ""}</small></span><strong>{rupees(item.amount)}</strong></div>)}
      {bids && <Link className="mitra-result-link" to={`/auction/${data.lotId}`}>{words.offer} <HiOutlineArrowRight /></Link>}
      {recyclerList && data.recyclers.map((item) => <Link className="mitra-offer-row" to={`/recycler/${item.id}`} key={item.id}><span>{item.name}<small>{item.pickupAvailable ? words.pickup : words.noPickup}</small></span><HiOutlineArrowRight /></Link>)}
      {earnings && <><div className="mitra-result-main">{words.earnings} <strong>{rupees(data.totalEarnings)}</strong></div><p className="mitra-result-note">{words.pending}: {data.pendingCount}</p><Link className="mitra-result-link" to="/earnings">{words.dashboard} <HiOutlineArrowRight /></Link></>}
      {payment && <div className="mitra-result-main">{data.reference} <strong>{data.paymentStatus === "paid" ? words.paid : words.pending}</strong></div>}
      {accepted && <><div className="mitra-result-main">{result.cards?.[0]?.recyclerName} <strong>{rupees(data.amount)}</strong></div><p className="mitra-result-note">{words.pending}</p><Link className="mitra-result-link" to="/earnings">{words.earnings} <HiOutlineArrowRight /></Link></>}
    </section>
  );
}

export function MitraHome() {
  const { user, language, changeLanguage, isOnline } = useApp();
  const words = copy[language] || copy.en;
  const [mode, setMode] = useState("idle");
  const [transcript, setTranscript] = useState("");
  const [draft, setDraft] = useState("");
  const [history, setHistory] = useState([]);
  const [result, setResult] = useState(null);
  const [pending, setPending] = useState(null);
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(null);
  const [soundOn, setSoundOn] = useState(true);
  const [integrations, setIntegrations] = useState(null);
  const [demo, setDemo] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [ttsSupported, setTtsSupported] = useState(false);
  const [recordingSupported, setRecordingSupported] = useState(false);
  const [permissionState, setPermissionState] = useState("unknown");
  const [browserError, setBrowserError] = useState(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [preferRecording, setPreferRecording] = useState(false);
  const discardRecordingRef = useRef(false);
  const recognitionRef = useRef(null);
  const finalTranscriptRef = useRef("");
  const recognitionErrorRef = useRef(false);
  const utteranceRef = useRef(null);
  const recorderRef = useRef(null);
  const recorderStreamRef = useRef(null);
  const recorderChunksRef = useRef([]);
  const recorderStartedRef = useRef(0);
  const recorderTimerRef = useRef(null);
  const recorderLimitRef = useRef(null);
  const workingRef = useRef(false);
  const historyEndRef = useRef(null);

  useEffect(() => {
    const environment = speechEnvironment();
    setSpeechSupported(environment.recognition);
    setRecordingSupported(environment.recorder);
    setTtsSupported(Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance));
    if (navigator.permissions?.query) navigator.permissions.query({ name: "microphone" }).then((permission) => {
      setPermissionState(permission.state);
      permission.onchange = () => setPermissionState(permission.state);
    }).catch(() => setPermissionState("unknown"));
    let active = true;
    Promise.allSettled([getAssistantSession(), getIntegrationStatus(), getDemoStatus()]).then(([session, status, demoStatus]) => {
      if (!active) return;
      if (session.status === "fulfilled") {
        setHistory(session.value.history || []);
        setPending(session.value.pendingAction);
        const lastAssistant = [...(session.value.history || [])].reverse().find((item) => item.role === "assistant");
        if (lastAssistant) setResult(lastAssistant);
      }
      if (status.status === "fulfilled") setIntegrations(status.value);
      if (demoStatus.status === "fulfilled") setDemo(Boolean(demoStatus.value.available));
    });
    return () => {
      active = false;
      recognitionRef.current?.abort();
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      recorderStreamRef.current?.getTracks().forEach((track) => track.stop());
      clearInterval(recorderTimerRef.current);
      clearTimeout(recorderLimitRef.current);
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => { historyEndRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [history.length]);

  const stopAudio = useCallback(() => {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    utteranceRef.current = null;
  }, []);

  const speak = useCallback((text, confirmationNeeded = false) => {
    if (!soundOn || !ttsSupported || !text) { setMode(confirmationNeeded ? "confirmation" : "idle"); return; }
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    stopAudio();
    const utterance = new window.SpeechSynthesisUtterance(text.replace(/₹\s*([\d,]+)/g, language === "en" ? "rupees $1" : "$1 रुपये"));
    utterance.lang = speechLocale(language);
    utterance.rate = 0.92;
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find((voice) => voice.lang?.toLowerCase().replace("_", "-") === utterance.lang.toLowerCase());
    if (preferred) utterance.voice = preferred;
    utterance.onstart = () => { if (utteranceRef.current === utterance) setMode("speaking"); };
    const done = () => { if (utteranceRef.current === utterance) { utteranceRef.current = null; setMode(confirmationNeeded ? "confirmation" : "idle"); } };
    utterance.onend = done;
    utterance.onerror = done;
    utteranceRef.current = utterance;
    setMode("speaking");
    window.speechSynthesis.speak(utterance);
  }, [language, soundOn, stopAudio, ttsSupported]);

  const submitTurn = useCallback(async (text, requestId = window.crypto.randomUUID()) => {
    const cleaned = text.trim();
    if (!cleaned || workingRef.current) return;
    if (!isOnline) { setNotice(words.offline); return; }
    workingRef.current = true;
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    stopAudio();
    setMode("processing");
    setNotice("");
    setTranscript(cleaned);
    setRetry({ text: cleaned, requestId });
    try {
      const next = await sendAssistantTurn(cleaned, language, requestId);
      setHistory(next.history || []);
      setResult(next);
      setPending(next.status === "confirmation_required" ? { kind: next.intent, expiresAt: next.data?.expiresAt } : null);
      setDraft("");
      setRetry(null);
      speak(formatAssistantResult(next, language), next.status === "confirmation_required");
    } catch (error) {
      setNotice(error.message === "Failed to fetch" ? words.sendError : `${words.sendError} ${error.message}`);
      setMode("idle");
    } finally { workingRef.current = false; }
  }, [isOnline, language, speak, stopAudio, words.offline, words.sendError]);

  const stopRecording = useCallback(() => {
    clearTimeout(recorderLimitRef.current);
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  // An interrupted recording (app hidden, microphone unplugged) is discarded
  // rather than sent half-finished.
  const cancelRecording = useCallback(() => {
    if (recorderRef.current?.state !== "recording") return;
    discardRecordingRef.current = true;
    stopRecording();
  }, [stopRecording]);

  useEffect(() => {
    const onVisibility = () => { if (document.hidden) cancelRecording(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [cancelRecording]);

  const startRecording = useCallback(async () => {
    if (mode === "recording") { stopRecording(); return; }
    if (["processing", "transcribing", "speaking"].includes(mode)) return;
    if (!window.isSecureContext) { setNotice(words.secureRequired); return; }
    if (!integrations?.groq) { setNotice(words.transcriptionUnavailable); return; }
    if (!recordingSupported) { setNotice(words.recorderOff); return; }
    stopAudio();
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setNotice("");
    setBrowserError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      setPermissionState("granted");
      recorderStreamRef.current = stream;
      discardRecordingRef.current = false;
      stream.getAudioTracks().forEach((track) => { track.onended = cancelRecording; });
      const mimeType = recorderMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 64_000 }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorderChunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data?.size) recorderChunksRef.current.push(event.data); };
      recorder.onerror = () => {
        discardRecordingRef.current = true;
        clearInterval(recorderTimerRef.current);
        clearTimeout(recorderLimitRef.current);
        recorderStreamRef.current?.getTracks().forEach((track) => track.stop());
        setNotice(words.recordError);
        setMode("idle");
      };
      recorder.onstop = async () => {
        clearInterval(recorderTimerRef.current);
        clearTimeout(recorderLimitRef.current);
        const durationMs = Math.min(Date.now() - recorderStartedRef.current, MAX_RECORDING_MS + 1_000);
        recorderStreamRef.current?.getTracks().forEach((track) => track.stop());
        recorderStreamRef.current = null;
        recorderRef.current = null;
        if (discardRecordingRef.current) {
          discardRecordingRef.current = false;
          recorderChunksRef.current = [];
          setNotice(words.recordingStopped);
          setMode("idle");
          return;
        }
        const type = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(recorderChunksRef.current, { type });
        recorderChunksRef.current = [];
        const validation = validateRecording(blob, durationMs);
        if (!validation.ok) { setNotice(words.audioError); setMode("idle"); return; }
        const file = new File([blob], `kabadi-mitra.${recordingExtension(type)}`, { type });
        setMode("transcribing");
        try {
          const transcription = await transcribeAssistantAudio(file, { language, durationMs });
          setTranscript(transcription.text);
          await submitTurn(transcription.text);
        } catch (error) {
          setNotice(words[transcriptionErrorKey(error)] || words.audioError);
          setMode("idle");
        }
      };
      recorder.start(250);
      recorderStartedRef.current = Date.now();
      setRecordingSeconds(0);
      setMode("recording");
      recorderTimerRef.current = setInterval(() => setRecordingSeconds(Math.min(20, Math.ceil((Date.now() - recorderStartedRef.current) / 1000))), 250);
      recorderLimitRef.current = setTimeout(stopRecording, MAX_RECORDING_MS);
    } catch (error) {
      if (error?.name === "NotAllowedError" || error?.name === "SecurityError") { setPermissionState("denied"); setNotice(words.permission); }
      else setNotice(words.recordError);
      setMode("idle");
    }
  }, [cancelRecording, integrations?.groq, language, mode, recordingSupported, stopAudio, stopRecording, submitTurn, words]);

  const startListening = useCallback(() => {
    if (mode === "processing") return;
    if (mode === "listening") { recognitionRef.current?.stop(); return; }
    if (!speechSupported) { setNotice(words.micOff); return; }
    if (!isOnline) { setNotice(words.offline); return; }
    stopAudio();
    recognitionRef.current?.abort();
    finalTranscriptRef.current = "";
    recognitionErrorRef.current = false;
    setBrowserError(null);
    setTranscript("");
    setNotice("");
    const recognition = new (SpeechRecognitionClass())();
    recognitionRef.current = recognition;
    recognition.lang = speechLocale(language);
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => setMode("listening");
    recognition.onresult = (event) => {
      let finalText = "";
      let interim = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const text = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) finalText += `${text} `;
        else interim += `${text} `;
      }
      if (finalText.trim()) finalTranscriptRef.current = finalText.trim();
      setTranscript((finalText + interim).trim());
    };
    recognition.onerror = (event) => {
      recognitionErrorRef.current = true;
      finalTranscriptRef.current = "";
      if (event.error !== "aborted") {
        setBrowserError({ code: event.error || "unknown", message: event.message || "", locale: recognition.lang, secureContext: window.isSecureContext, at: new Date().toISOString() });
        setNotice(voiceError(event.error, words));
        if (prefersServerRecording(event.error)) setPreferRecording(true);
      }
      setMode(pending ? "confirmation" : "idle");
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      const finalText = finalTranscriptRef.current;
      finalTranscriptRef.current = "";
      if (!recognitionErrorRef.current && finalText) submitTurn(finalText);
      else if (!recognitionErrorRef.current) { setNotice(words.noSpeech); setMode(pending ? "confirmation" : "idle"); }
    };
    try { recognition.start(); }
    catch { recognitionRef.current = null; setNotice(words.micError); setMode(pending ? "confirmation" : "idle"); }
  }, [isOnline, language, mode, pending, speechSupported, stopAudio, submitTurn, words]);

  const recorderReady = Boolean(integrations?.groq && recordingSupported);
  const startVoiceInput = useCallback(() => {
    if (mode === "recording") return stopRecording();
    if (permissionState === "denied") { setNotice(words.permissionBlocked); return; }
    // After a browser-service failure, the big button goes straight to recording.
    if (speechSupported && !(preferRecording && recorderReady)) return startListening();
    if (recorderReady) return startRecording();
    setNotice(words.micOff);
  }, [mode, permissionState, preferRecording, recorderReady, speechSupported, startListening, startRecording, stopRecording, words.micOff, words.permissionBlocked]);

  const latestText = result ? formatAssistantResult(result, language) : "";
  const pendingActive = pending && (!pending.expiresAt || new Date(pending.expiresAt).getTime() > Date.now());
  const interactionBusy = ["listening", "recording", "transcribing", "processing", "speaking"].includes(mode);
  const stateLabel = mode === "listening" ? words.listening : mode === "recording" ? `${words.recording} ${recordingSeconds}/20s` : mode === "transcribing" ? words.transcribing : mode === "processing" ? words.processing : mode === "speaking" ? words.speaking : pendingActive ? words.confirm : words.ready;
  const supportPhone = import.meta.env.VITE_SUPPORT_PHONE;
  const whatsappNumber = import.meta.env.VITE_WHATSAPP_NUMBER;

  return (
    <div className="mitra-page">
      <header className="mitra-topbar">
        <div className="mitra-shell mitra-topbar-inner">
          <BrandMark variant="mark" className="mitra-brand" />
          <span className="mitra-topbar-name">Kabadi Mitra</span>
          <button type="button" className="mitra-sound" onClick={() => { if (soundOn) stopAudio(); setSoundOn((value) => !value); setMode(pendingActive ? "confirmation" : "idle"); }} aria-label={soundOn ? words.mute : words.unmute} title={soundOn ? words.mute : words.unmute}>
            {soundOn ? <HiOutlineSpeakerWave /> : <HiOutlineSpeakerXMark />}
          </button>
        </div>
      </header>

      <main className="mitra-shell mitra-main">
        <div className="mitra-meta-row"><span className={isOnline ? "mitra-connect" : "mitra-connect is-offline"}><i />{isOnline ? words.online : words.offline}</span><span className="mitra-meta-divider">·</span><span>{demo ? words.demo : words.real}</span></div>

        <section className="mitra-hero" aria-labelledby="mitra-title">
          <div className="mitra-hero-grid" aria-hidden="true" />
          <div className="mitra-hero-content">
            <p className="mitra-eyebrow">{words.greeting}, {user?.name?.split(" ")[0] || "Collector"}</p>
            <h1 id="mitra-title">{words.headline}</h1>
            <p className="mitra-hero-sub">{words.subhead}</p>
            <div className={`mitra-voice-zone ${mode === "listening" || mode === "recording" ? "is-listening" : ""} ${mode === "speaking" ? "is-speaking" : ""}`}>
              <div className="mitra-mic-rings" aria-hidden="true"><i /><i /></div>
              <button type="button" className="mitra-mic" onClick={startVoiceInput} disabled={["processing", "transcribing", "speaking"].includes(mode) || !isOnline} aria-label={mode === "listening" ? words.stop : mode === "recording" ? words.stopRecording : words.tap} aria-pressed={mode === "listening" || mode === "recording"}>
                {mode === "listening" || mode === "recording" ? <HiOutlineXMark /> : <HiOutlineMicrophone />}
              </button>
              <div className="mitra-wave" aria-hidden="true">{Array.from({ length: 19 }, (_, i) => <span key={i} style={{ "--i": i }} />)}</div>
              <p className="mitra-voice-label" aria-live="polite">{stateLabel}</p>
              <p className="mitra-voice-hint">{mode === "listening" ? words.stop : mode === "recording" ? words.stopRecording : words.tap}</p>
              {recorderReady && speechSupported && !preferRecording && !browserError && !["listening", "recording"].includes(mode) && (
                <button type="button" className="mitra-record-direct" onClick={startRecording} disabled={["processing", "transcribing", "speaking"].includes(mode) || !isOnline}><HiOutlineMicrophone />{words.recordDirect}</button>
              )}
            </div>
          </div>
        </section>

        <div className="mitra-language" role="group" aria-label="Language">
          {[{ id: "hi", label: "हिन्दी" }, { id: "mr", label: "मराठी" }, { id: "en", label: "English" }].map((item) => <button type="button" key={item.id} className={language === item.id ? "is-selected" : ""} disabled={interactionBusy} onClick={() => { recognitionRef.current?.abort(); recognitionRef.current = null; stopAudio(); setMode(pendingActive ? "confirmation" : "idle"); changeLanguage(item.id); }} aria-pressed={language === item.id}>{item.label}</button>)}
        </div>

        {!window.isSecureContext && <div className="mitra-notice"><HiOutlineExclamationCircle />{words.secureRequired}</div>}
        {!speechSupported && !integrations?.groq && <div className="mitra-notice"><HiOutlineExclamationCircle />{words.micOff}</div>}
        {!ttsSupported && <div className="mitra-notice"><HiOutlineExclamationCircle />{words.ttsOff}</div>}
        {permissionState === "denied" && !notice && <div className="mitra-notice"><HiOutlineExclamationCircle />{words.permissionBlocked}</div>}
        {notice && <div className="mitra-notice" role="alert"><HiOutlineExclamationCircle />{notice}</div>}

        {browserError && <section className="mitra-speech-fallback" aria-label={words.browserErrorCode}>
          <div><strong>{words.fallbackReady}</strong><small>{words.browserErrorCode}: <code>{browserError.code}</code> · {browserError.locale} · {words.permissionState}: {permissionState} · secure: {String(browserError.secureContext)}</small></div>
          {integrations?.groq && recordingSupported ? <button type="button" onClick={startRecording} disabled={["processing", "transcribing", "speaking"].includes(mode)}><HiOutlineMicrophone />{mode === "recording" ? words.stopRecording : words.recordInstead}</button> : <small>{words.transcriptionUnavailable}</small>}
          {integrations?.groq && recordingSupported && <p>{words.recordHelp}</p>}
        </section>}

        {(transcript || ["recording", "transcribing", "processing"].includes(mode)) && <section className="mitra-transcript" aria-live="polite"><span>{mode === "listening" ? words.listening : mode === "recording" ? words.recording : mode === "transcribing" ? words.transcribing : words.voice}</span><p>{transcript || stateLabel}</p></section>}

        {pendingActive && <section className="mitra-confirmation" aria-label={words.confirmation}>
          <div className="mitra-confirm-title"><HiOutlineClock />{words.confirmation}</div>
          <p>{latestText}</p>
          <div className="mitra-confirm-actions"><button type="button" onClick={() => submitTurn(language === "mr" ? "हो, कन्फर्म करा" : "haan confirm karo")} disabled={interactionBusy}><HiOutlineCheckCircle />{words.confirmAction}</button><button type="button" onClick={() => submitTurn("cancel")} disabled={interactionBusy}>{words.cancel}</button></div>
        </section>}

        <ResultCard result={result} language={language} />

        {retry && <button type="button" className="mitra-retry" onClick={() => submitTurn(retry.text, retry.requestId)} disabled={interactionBusy}>{words.retry} <HiOutlineArrowRight /></button>}

        <section className="mitra-conversation" aria-labelledby="mitra-conversation-title">
          <div className="mitra-section-heading"><h2 id="mitra-conversation-title">{words.history}</h2><span>{history.length ? `${Math.ceil(history.length / 2)}` : ""}</span></div>
          {history.length ? <div className="mitra-history" role="log" aria-live="polite">{history.slice(-12).map((item, index) => <div className={`mitra-message ${item.role === "user" ? "is-user" : "is-assistant"}`} key={`${item.at || "turn"}-${index}`}><span>{item.role === "user" ? user?.name?.split(" ")[0] || "You" : "Kabadi Mitra"}</span><p>{item.role === "assistant" ? formatAssistantResult(item, language) : item.text}</p></div>)}<div ref={historyEndRef} /></div> : <div className="mitra-empty"><div className="mitra-empty-icon"><HiOutlineMicrophone /></div><strong>{words.start}</strong><p>{words.startHint}</p></div>}
        </section>

        <form className="mitra-command" onSubmit={(event) => { event.preventDefault(); submitTurn(draft); }}>
          <label htmlFor="mitra-command-input">{words.text}</label>
          <div><input id="mitra-command-input" type="text" autoComplete="off" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={words.text} maxLength={500} disabled={interactionBusy} /><button type="submit" disabled={!draft.trim() || interactionBusy || !isOnline} aria-label={words.send}><HiOutlinePaperAirplane /></button></div>
          <p>{words.limited}</p>
        </form>

        <section className="mitra-more" aria-label={words.dashboard}>
          <div className="mitra-section-heading"><h2>{words.dashboard}</h2></div>
          <div className="mitra-link-grid">
            <Link to="/dashboard"><HiOutlineSquares2X2 /><span>{words.dashboard}</span><HiOutlineArrowRight /></Link>
            <Link to="/scan"><HiOutlineCamera /><span>{words.scanner}</span><HiOutlineArrowRight /></Link>
            <Link to="/prices"><HiOutlineTag /><span>{words.prices}</span><HiOutlineArrowRight /></Link>
            <Link to="/earnings"><HiOutlineWallet /><span>{words.earnings}</span><HiOutlineArrowRight /></Link>
            <Link to="/channels"><HiOutlineChatBubbleLeftRight /><span>{words.simulator}</span><HiOutlineArrowRight /></Link>
          </div>
          <div className="mitra-support"><span>{words.support}</span>{(supportPhone || whatsappNumber) && integrations?.twilio ? <span className="mitra-support-links">{supportPhone && <a href={`tel:${supportPhone}`}>Call</a>}{whatsappNumber && <a href={`https://wa.me/${whatsappNumber.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">WhatsApp</a>}</span> : <small>{words.supportOff}</small>}</div>
          <div className="mitra-integration"><strong>{words.status}</strong><span>Groq {integrations?.groq ? "✓" : "—"}</span><span>Gemini {integrations?.gemini ? "✓" : "—"}</span><span>Twilio {integrations?.twilio ? "✓" : "—"}</span><span>MetalMandi {integrations?.metalMandi ? "✓" : "—"}</span></div>
          <p className="mitra-integration-note">{words.integrationOff}</p>
          {demo && <p className="mitra-demo-disclaimer">{words.sample}</p>}
        </section>
      </main>
    </div>
  );
}
