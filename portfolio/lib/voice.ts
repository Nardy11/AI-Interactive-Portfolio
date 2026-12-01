/**
 * Browser voice helpers for the assistant: speech-to-text (Web Speech API)
 * and text-to-speech (speechSynthesis), with the browser quirks handled here
 * so the page only deals with "heard this" / "started speaking" / "finished".
 */

type RecognitionCtor = new () => any;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;
}

export const canListen = () => recognitionCtor() !== null;
export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** Plain-language messages for the recognition errors people actually hit. */
export function listenErrorMessage(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access is blocked. Allow it from the icon in the address bar, then try again.";
    case "no-speech":
      return "I didn't hear anything. Tap the mic and speak after the tone.";
    case "audio-capture":
      return "No microphone was found. Connect one and try again.";
    case "network":
      return "Voice input needs an internet connection (it uses the browser's speech service). Try typing instead.";
    case "aborted":
      return "";
    default:
      return "Voice input stopped unexpectedly. Try again, or type your question.";
  }
}

export type ListenHandlers = {
  onInterim?: (text: string) => void;
  onFinal: (text: string) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
};

/** Starts listening once; returns a function that stops it. */
export function listen({ onInterim, onFinal, onError, onEnd }: ListenHandlers): () => void {
  const Ctor = recognitionCtor();
  if (!Ctor) {
    onError?.("Voice input isn't supported in this browser. Use Chrome, Edge or Safari, or type your question.");
    onEnd?.();
    return () => {};
  }
  const rec = new Ctor();
  rec.lang = "en-US";
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 1;

  let finalText = "";
  let delivered = false;
  const deliver = () => {
    if (delivered) return;
    delivered = true;
    const text = finalText.trim();
    if (text) onFinal(text);
  };

  rec.onresult = (event: any) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const r = event.results[i];
      if (r.isFinal) finalText += r[0].transcript;
      else interim += r[0].transcript;
    }
    onInterim?.((finalText + interim).trim());
  };
  rec.onerror = (event: any) => {
    const message = listenErrorMessage(event?.error ?? "");
    if (message) onError?.(message);
  };
  rec.onend = () => {
    deliver();
    onEnd?.();
  };

  try {
    rec.start();
  } catch {
    onError?.("Voice input is already running. Wait a second and try again.");
    onEnd?.();
  }
  return () => {
    try { rec.stop(); } catch {}
  };
}

/** Pick a natural English voice when the browser offers one. */
function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const english = voices.filter((v) => /^en(-|_|$)/i.test(v.lang));
  return (
    english.find((v) => /natural|neural|google|samantha|aria|jenny|guy/i.test(v.name)) ??
    english.find((v) => v.default) ??
    english[0]
  );
}

export type SpeakHandlers = {
  onStart?: () => void;
  /** Fires at each word, useful for lip sync. */
  onWord?: () => void;
  onEnd?: () => void;
};

/**
 * Speaks text sentence by sentence (Chrome cuts long utterances off after
 * ~15 s) and always calls onEnd, even if the browser never reports it.
 * Returns a function that stops speaking.
 */
export function speak(text: string, { onStart, onWord, onEnd }: SpeakHandlers = {}): () => void {
  if (!canSpeak() || !text.trim()) {
    onEnd?.();
    return () => {};
  }
  const synth = window.speechSynthesis;
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
  const voice = pickVoice();
  let stopped = false;
  let finished = false;
  let started = false;

  // Safety net: estimate how long this should take and finish anyway.
  const words = text.split(/\s+/).length;
  const safety = window.setTimeout(() => finish(), (words / 2.4) * 1000 + 4000);

  const finish = () => {
    if (finished) return;
    finished = true;
    window.clearTimeout(safety);
    onEnd?.();
  };

  const speakNext = (i: number) => {
    if (stopped) return finish();
    if (i >= sentences.length) return finish();
    const u = new SpeechSynthesisUtterance(sentences[i]);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? "en-US";
    u.rate = 1;
    u.pitch = 1;
    u.onstart = () => {
      if (!started) {
        started = true;
        onStart?.();
      }
    };
    u.onboundary = () => onWord?.();
    u.onend = () => speakNext(i + 1);
    u.onerror = () => speakNext(i + 1);
    synth.speak(u);
  };

  // Cancelling and speaking in the same tick makes Chrome drop the new
  // utterance, so give the queue a moment to clear.
  synth.cancel();
  window.setTimeout(() => speakNext(0), 80);

  return () => {
    stopped = true;
    synth.cancel();
    finish();
  };
}

// Voices load asynchronously in Chrome; touching the list early starts the load.
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}
