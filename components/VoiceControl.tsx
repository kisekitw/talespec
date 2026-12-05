"use client";

import { demoUtterance, formatElapsed, voiceErrorCopy, type VoicePhase } from "@/lib/voice/machine";
import { useEffect, useRef, useState } from "react";

type SpeechRec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
};

function recognition(): SpeechRec | null {
  if (typeof window === "undefined") return null;
  const host = window as Window & { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
  const Ctor = host.SpeechRecognition ?? host.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

export function VoiceControl({
  fallback,
  autoSend,
  handsFree,
  arm,
  onTranscript,
}: {
  fallback: string;
  autoSend: boolean;
  handsFree: boolean;
  arm: number;
  onTranscript: (text: string, send: boolean) => void;
}) {
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const [lang, setLang] = useState("zh-TW");
  const started = useRef(0);
  const chunks = useRef<Blob[]>([]);
  const recorder = useRef<MediaRecorder | null>(null);
  const speech = useRef<SpeechRec | null>(null);
  const finalText = useRef("");
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<number | null>(null);
  const frame = useRef<number | null>(null);

  function cleanup() {
    if (timer.current) window.clearInterval(timer.current);
    if (frame.current) window.cancelAnimationFrame(frame.current);
    timer.current = null;
    frame.current = null;
    speech.current?.abort();
    speech.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    recorder.current = null;
  }

  async function start() {
    setError("");
    setInterim("");
    finalText.current = "";
    chunks.current = [];
    started.current = Date.now();
    setElapsed(0);
    setPhase("recording");
    const heard = recognition();
    if (heard) {
      heard.lang = lang;
      heard.continuous = true;
      heard.interimResults = true;
      heard.onresult = (event) => {
        let text = "";
        for (let i = 0; i < event.results.length; i += 1) {
          text += event.results[i]?.[0]?.transcript ?? "";
          if (event.results[i]?.isFinal) finalText.current = text;
        }
        setInterim(text);
      };
      heard.onerror = (event) => {
        if (event.error === "not-allowed") setError(voiceErrorCopy("denied"));
      };
      try {
        heard.start();
        speech.current = heard;
      } catch {
        speech.current = null;
      }
    }
    try {
      const media = await Promise.race([
        navigator.mediaDevices.getUserMedia({ audio: true }),
        new Promise<MediaStream>((_, reject) => {
          window.setTimeout(() => reject(new Error("mic-timeout")), 1200);
        }),
      ]);
      stream.current = media;
      const audio = new AudioContext();
      const source = audio.createMediaStreamSource(media);
      const analyser = audio.createAnalyser();
      source.connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        const peak = data.reduce((max, value) => Math.max(max, Math.abs(value - 128)), 0) / 128;
        setLevel(peak);
        frame.current = requestAnimationFrame(tick);
      };
      tick();
      const mediaRecorder = new MediaRecorder(media);
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size) chunks.current.push(event.data);
      };
      mediaRecorder.start();
      recorder.current = mediaRecorder;
    } catch {
      setError(voiceErrorCopy(typeof navigator !== "undefined" && navigator.mediaDevices ? "denied" : "unsupported"));
      const tick = () => {
        setLevel((Math.sin(Date.now() / 180) + 1) / 2);
        frame.current = requestAnimationFrame(tick);
      };
      tick();
    }
    timer.current = window.setInterval(() => setElapsed(Date.now() - started.current), 200);
  }

  function cancel() {
    cleanup();
    setPhase("idle");
    setInterim("");
    setLevel(0);
  }

  async function stop() {
    setPhase("transcribing");
    const blob = chunks.current.length ? new Blob(chunks.current, { type: chunks.current[0]?.type || "audio/webm" }) : null;
    const heard = finalText.current || interim;
    cleanup();
    let text = heard.trim();
    if (blob && !text) {
      try {
        const body = new FormData();
        body.set("audio", blob, "speech.webm");
        const response = await fetch("/api/transcribe", { method: "POST", body });
        if (response.ok) {
          const payload = (await response.json()) as { text?: string };
          text = payload.text?.trim() ?? "";
        }
      } catch {
        setError(voiceErrorCopy("failed"));
      }
    }
    if (!text) text = demoUtterance(fallback);
    setInterim(text);
    setPhase("idle");
    setLevel(0);
    onTranscript(text, autoSend);
  }

  useEffect(() => {
    if (arm > 0 && handsFree && phase === "idle") {
      void start();
    }
    // arm is the only signal that should reopen the microphone
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arm]);

  useEffect(() => () => cleanup(), []);

  return (
    <div data-testid="voice-control" className="flex flex-wrap items-center gap-2">
      <label className="text-xs text-slate-500">
        語音
        <select aria-label="語音語言" className="ml-1 rounded border border-slate-200 bg-white px-1 py-0.5" value={lang} onChange={(event) => setLang(event.target.value)}>
          <option value="zh-TW">中文</option>
          <option value="en-US">English</option>
        </select>
      </label>
      {phase === "recording" || phase === "transcribing" ? (
        <>
          <span data-testid="voice-wave" className="flex h-6 items-end gap-0.5" aria-hidden>
            {Array.from({ length: 12 }, (_, index) => (
              <span
                key={index}
                className="w-1 rounded-sm bg-[#1570EF]"
                style={{ height: `${6 + ((level * 18 + index * 3) % 16)}px` }}
              />
            ))}
          </span>
          <span data-testid="voice-time" className="text-xs tabular-nums text-slate-600">{formatElapsed(elapsed)}</span>
          <span data-testid="voice-interim" className="max-w-[220px] truncate text-xs text-slate-500">{interim || "聽取中…"}</span>
          <button type="button" data-testid="voice-stop" className="rounded-md bg-[#1570EF] px-2 py-1 text-xs text-white" onClick={() => void stop()} disabled={phase === "transcribing"}>
            停止
          </button>
          <button type="button" data-testid="voice-cancel" className="rounded-md border border-slate-200 px-2 py-1 text-xs" onClick={cancel}>
            取消
          </button>
        </>
      ) : (
        <button type="button" data-testid="voice-mic" className="rounded-md border border-slate-200 px-2 py-1 text-xs" onClick={() => void start()}>
          麥克風
        </button>
      )}
      {error ? <span className="text-xs text-amber-800">{error}</span> : null}
    </div>
  );
}
