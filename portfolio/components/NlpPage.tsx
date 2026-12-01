"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Mic, MicOff, SendHorizontal, Square, Volume2, VolumeX } from "lucide-react";
import { PageFrame } from "./PortfolioPages";
import { askAssistant } from "@/lib/assistant";
import { canListen, listen, speak } from "@/lib/voice";
import type { AvatarState } from "./avatar";
import styles from "./NlpPage.module.css";

// three.js only runs in the browser
const AvatarStage = dynamic(() => import("./avatar"), { ssr: false });

type Message = { role: "user" | "assistant"; text: string; voice?: boolean };

// Questions the assistant answers well today.
const SUGGESTIONS = [
  "What did you study?",
  "What computer vision projects have you done?",
  "What is your tech stack?",
];

const STATUS: Record<AvatarState, string> = {
  idle: "Ready",
  listening: "Listening",
  thinking: "Thinking",
  talking: "Answering",
};

export default function NlpPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [state, setState] = useState<AvatarState>("idle");
  const [notice, setNotice] = useState("");
  const [voiceOut, setVoiceOut] = useState(true);
  const [micSupported, setMicSupported] = useState(true);

  const mouth = useRef(0);
  const stopListening = useRef<(() => void) | null>(null);
  const stopSpeaking = useRef<(() => void) | null>(null);
  const talkTimer = useRef<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMicSupported(canListen());
    try {
      if (window.localStorage.getItem("assistant-voice-replies") === "off") setVoiceOut(false);
    } catch {}
    return () => {
      stopListening.current?.();
      stopSpeaking.current?.();
      if (talkTimer.current) window.clearTimeout(talkTimer.current);
    };
  }, []);

  // keep the newest message in view (scrolls the list, not the page)
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, state]);

  const toggleVoiceOut = () => {
    setVoiceOut((v) => {
      const next = !v;
      try { window.localStorage.setItem("assistant-voice-replies", next ? "on" : "off"); } catch {}
      if (!next) stopSpeaking.current?.();
      return next;
    });
  };

  const finishTalking = useCallback(() => {
    stopSpeaking.current = null;
    if (talkTimer.current) window.clearTimeout(talkTimer.current);
    talkTimer.current = null;
    setState("idle");
  }, []);

  /** The avatar answers: aloud when voice replies are on, otherwise it still animates while the text lands. */
  const respond = useCallback((text: string) => {
    setState("talking");
    if (voiceOut) {
      stopSpeaking.current = speak(text, {
        onWord: () => { mouth.current = 1; },
        onEnd: finishTalking,
      });
    } else {
      const words = text.split(/\s+/).length;
      const ms = Math.min(7000, Math.max(1600, words * 260));
      const pulse = window.setInterval(() => { mouth.current = 1; }, 260);
      talkTimer.current = window.setTimeout(() => {
        window.clearInterval(pulse);
        finishTalking();
      }, ms);
    }
  }, [voiceOut, finishTalking]);

  const send = useCallback(async (raw: string, fromVoice = false) => {
    const question = raw.trim();
    if (!question || state === "thinking") return;
    stopSpeaking.current?.();
    setNotice("");
    setInput("");
    setMessages((m) => [...m, { role: "user", text: question, voice: fromVoice }]);
    setState("thinking");
    const reply = await askAssistant(question);
    setMessages((m) => [...m, { role: "assistant", text: reply.text }]);
    respond(reply.text);
  }, [state, respond]);

  const toggleMic = () => {
    if (state === "listening") {
      stopListening.current?.();
      return;
    }
    stopSpeaking.current?.();
    setNotice("");
    setInput("");
    setState("listening");
    stopListening.current = listen({
      onInterim: (text) => setInput(text),
      onFinal: (text) => { void send(text, true); },
      onError: (message) => setNotice(message),
      onEnd: () => {
        stopListening.current = null;
        setState((s) => (s === "listening" ? "idle" : s));
      },
    });
  };

  const busy = state === "thinking";

  return (
    <PageFrame active="">
      <main className={styles.page}>
        <div className={styles.layout}>
          <section className={styles.stage} aria-label="3D assistant">
            <div className={styles.stageCopy}>
              <h1>Ask about my <span>work</span></h1>
              <p>Type a question or use your voice. The assistant answers from my CV, projects and experience.</p>
            </div>

            <div className={styles.avatar}>
              <AvatarStage state={state} mouth={mouth} />
            </div>

            <div className={styles.stageBar}>
              <span className={`${styles.status} ${styles[`status_${state}`]}`} aria-live="polite">
                <i aria-hidden="true" />{STATUS[state]}
              </span>
              {state === "talking" && voiceOut && (
                <button type="button" className={styles.stopButton} onClick={() => stopSpeaking.current?.()}>
                  <Square size={14} /> Stop speaking
                </button>
              )}
              {micSupported && state !== "talking" && (
                <button
                  type="button"
                  className={`${styles.micBig} ${state === "listening" ? styles.micLive : ""}`}
                  onClick={toggleMic}
                  disabled={busy}
                  aria-pressed={state === "listening"}
                >
                  {state === "listening" ? <MicOff size={17} /> : <Mic size={17} />}
                  {state === "listening" ? "Stop listening" : "Ask by voice"}
                </button>
              )}
            </div>
          </section>

          <section className={styles.chat} aria-label="Conversation">
            <header className={styles.chatHead}>
              <h2>Conversation</h2>
              <button
                type="button"
                className={styles.iconButton}
                onClick={toggleVoiceOut}
                aria-pressed={voiceOut}
                aria-label={voiceOut ? "Turn spoken replies off" : "Turn spoken replies on"}
                title={voiceOut ? "Spoken replies on" : "Spoken replies off"}
              >
                {voiceOut ? <Volume2 size={17} /> : <VolumeX size={17} />}
              </button>
            </header>

            <div className={styles.messages} ref={listRef} aria-live="polite">
              {messages.length === 0 && (
                <div className={styles.empty}>
                  <b>What would you like to know?</b>
                  <span>Try one of these, or ask your own question.</span>
                  <div className={styles.suggestions}>
                    {SUGGESTIONS.map((q) => (
                      <button key={q} type="button" onClick={() => void send(q)}>{q}</button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={m.role === "user" ? styles.user : styles.assistant}>
                  {m.voice && <Mic size={12} aria-label="Asked by voice" />}
                  {m.text}
                </div>
              ))}
              {busy && <div className={`${styles.assistant} ${styles.typing}`} aria-label="Thinking"><i /><i /><i /></div>}
            </div>

            {notice && <p className={styles.notice} role="alert">{notice}</p>}

            <form
              className={styles.composer}
              onSubmit={(e) => { e.preventDefault(); void send(input); }}
            >
              <label htmlFor="assistant-question" className={styles.srOnly}>Your question</label>
              <input
                id="assistant-question"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={state === "listening" ? "Listening…" : "Ask about my projects, skills or experience"}
                autoComplete="off"
                readOnly={state === "listening"}
              />
              {micSupported && (
                <button
                  type="button"
                  className={`${styles.composerIcon} ${state === "listening" ? styles.micLive : ""}`}
                  onClick={toggleMic}
                  disabled={busy || state === "talking"}
                  aria-label={state === "listening" ? "Stop listening" : "Ask by voice"}
                >
                  {state === "listening" ? <MicOff size={17} /> : <Mic size={17} />}
                </button>
              )}
              <button type="submit" className={styles.sendButton} disabled={busy || !input.trim() || state === "listening"} aria-label="Send question">
                <SendHorizontal size={17} />
              </button>
            </form>
          </section>
        </div>
      </main>
    </PageFrame>
  );
}
