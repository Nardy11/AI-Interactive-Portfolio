"use client";

/**
 * The content drawn inside each page's hero frame. Every scene shows
 * something true about its page and follows the light/dark tokens.
 * Animations pause when the frame is off screen and are static for
 * people who prefer reduced motion.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { Check, Send } from "lucide-react";
import styles from "./HeroScenes.module.css";

/* ---------- shared helpers ---------- */

function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(mq.matches);
    const on = () => setReduce(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduce;
}

/** true while the element is on screen */
function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, inView] as const;
}

/** cycles 0..count-1 every `ms` while active */
function useCycle(count: number, ms: number, active: boolean) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!active || count < 2) return;
    const id = window.setInterval(() => setI((v) => (v + 1) % count), ms);
    return () => window.clearInterval(id);
  }, [count, ms, active]);
  return i;
}

/* ============================================================
   CODE: an editor that types real snippets (projects page)
   ============================================================ */

export type CodeFile = { name: string; code: string };

const KEYWORDS = new Set([
  "def", "return", "if", "else", "elif", "for", "in", "import", "from", "as", "assert", "with", "class", "not", "and", "or",
  "const", "let", "function", "await", "async", "new", "export", "type", "true", "false", "None", "True", "False",
]);

type Tok = { t: string; k: "kw" | "str" | "num" | "com" | "fn" | "op" | "id" | "ws" };

function tokenize(code: string): Tok[] {
  const out: Tok[] = [];
  const re = /(#[^\n]*|\/\/[^\n]*)|("[^"\n]*"|'[^'\n]*'|`[^`\n]*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|(\s+)|([^\sA-Za-z0-9_])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code))) {
    if (m[1]) out.push({ t: m[1], k: "com" });
    else if (m[2]) out.push({ t: m[2], k: "str" });
    else if (m[3]) out.push({ t: m[3], k: "num" });
    else if (m[4]) {
      const next = code[re.lastIndex];
      out.push({ t: m[4], k: KEYWORDS.has(m[4]) ? "kw" : next === "(" ? "fn" : "id" });
    } else if (m[5]) out.push({ t: m[5], k: "ws" });
    else out.push({ t: m[6], k: "op" });
  }
  return out;
}

/** Render the first `n` characters of the tokenised code, line by line. */
function renderTyped(tokens: Tok[], n: number) {
  const lines: ReactNode[][] = [[]];
  let left = n;
  let key = 0;
  for (const tok of tokens) {
    if (left <= 0) break;
    const text = tok.t.slice(0, left);
    left -= text.length;
    const parts = text.split("\n");
    parts.forEach((part, pi) => {
      if (pi > 0) lines.push([]);
      if (part) lines[lines.length - 1].push(<span key={key++} className={styles[`tk_${tok.k}`]}>{part}</span>);
    });
  }
  return lines;
}

export function CodeScene({ files }: { files: CodeFile[] }) {
  const reduce = useReducedMotion();
  const [ref, inView] = useInView<HTMLDivElement>();
  const [fileIndex, setFileIndex] = useState(0);
  const [typed, setTyped] = useState(0);
  const file = files[fileIndex];
  const tokens = useMemo(() => tokenize(file.code), [file.code]);
  const total = file.code.length;

  useEffect(() => {
    if (reduce) { setTyped(total); return; }
    if (!inView) return;
    if (typed < total) {
      // a little faster on spaces, a short pause at line ends
      const ch = file.code[typed];
      const delay = ch === "\n" ? 140 : ch === " " ? 18 : 34;
      const id = window.setTimeout(() => setTyped((v) => v + 1), delay);
      return () => window.clearTimeout(id);
    }
    const id = window.setTimeout(() => {
      setFileIndex((v) => (v + 1) % files.length);
      setTyped(0);
    }, 2600);
    return () => window.clearTimeout(id);
  }, [typed, total, inView, reduce, file.code, files.length]);

  const lines = renderTyped(tokens, typed);
  const lineCount = file.code.split("\n").length;

  return (
    <div ref={ref} className={styles.codeScene}>
      <div className={styles.editor}>
        <div className={styles.tabs} aria-hidden="true">
          {files.map((f, i) => (
            <span key={f.name} className={i === fileIndex ? styles.tabActive : ""}>{f.name}</span>
          ))}
        </div>
        <pre className={styles.code} aria-label={`${file.name} source`}>
          {Array.from({ length: lineCount }, (_, li) => (
            <div key={li} className={styles.codeLine}>
              <span className={styles.gutter}>{li + 1}</span>
              <code>
                {lines[li] ?? null}
                {!reduce && li === lines.length - 1 && <i className={styles.caret} aria-hidden="true" />}
              </code>
            </div>
          ))}
        </pre>
      </div>
    </div>
  );
}

/* ============================================================
   JOURNEY: a route through real milestones (experience page)
   ============================================================ */

export type Milestone = { year: string; title: string; org: string; now?: boolean };

// stop positions along the route, in % of the scene (left, top)
const ROUTE = [
  [8, 78], [26, 64], [42, 70], [58, 48], [74, 40], [90, 20],
];

export function JourneyScene({ milestones }: { milestones: Milestone[] }) {
  const reduce = useReducedMotion();
  const [ref, inView] = useInView<HTMLDivElement>();
  const stops = milestones.slice(0, ROUTE.length);
  const active = useCycle(stops.length, 2400, inView && !reduce);
  const shown = reduce ? stops.length - 1 : active;
  const pts = stops.map((_, i) => ROUTE[i]);
  const d = pts.map(([x, y], i) => {
    if (i === 0) return `M ${x} ${y}`;
    const [px, py] = pts[i - 1];
    const cx = (px + x) / 2;
    return `C ${cx} ${py}, ${cx} ${y}, ${x} ${y}`;
  }).join(" ");
  const m = stops[shown];
  const [ax, ay] = pts[shown];

  return (
    <div ref={ref} className={styles.journey}>
      <svg className={styles.route} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={d} className={styles.routeBase} vectorEffect="non-scaling-stroke" />
        <path d={d} className={styles.routeDraw} vectorEffect="non-scaling-stroke" pathLength={1} />
      </svg>

      {stops.map((s, i) => (
        <span
          key={s.org + s.year}
          className={`${styles.stop} ${i <= shown ? styles.stopDone : ""} ${i === shown ? styles.stopActive : ""} ${s.now ? styles.stopNow : ""}`}
          style={{ left: `${pts[i][0]}%`, top: `${pts[i][1]}%` }}
        >
          <i aria-hidden="true" />
          <small>{s.year}</small>
        </span>
      ))}

      <div
        key={shown}
        className={`${styles.stopCard} ${ax < 35 ? styles.stopCardRight : ax > 65 ? styles.stopCardLeft : ""} ${ay < 40 ? styles.stopCardBelow : ""}`}
        style={{ left: `${ax}%`, top: `${ay}%` }}
      >
        <b>{m.title}</b>
        <span>{m.org}</span>
        {m.now && <em>Now</em>}
      </div>
    </div>
  );
}

/* ============================================================
   SKILLS: six areas around one engineer (skills page)
   ============================================================ */

export type SkillArea = { name: string; icon: LucideIcon; tools: string[] };

// ring positions in % (left, top) for up to 6 areas
const RING = [[50, 12], [86, 32], [86, 70], [50, 88], [14, 70], [14, 32]];

export function SkillsScene({ areas, center }: { areas: SkillArea[]; center: string }) {
  const reduce = useReducedMotion();
  const [ref, inView] = useInView<HTMLDivElement>();
  const list = areas.slice(0, RING.length);
  const active = useCycle(list.length, 2200, inView && !reduce);
  const a = list[active];

  return (
    <div ref={ref} className={styles.skills}>
      <svg className={styles.spokes} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {list.map((_, i) => (
          <line
            key={i}
            x1={50} y1={50} x2={RING[i][0]} y2={RING[i][1]}
            className={i === active ? styles.spokeActive : styles.spoke}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>

      <div className={styles.hub}>{center}</div>

      {list.map((area, i) => {
        const Icon = area.icon;
        return (
          <span
            key={area.name}
            className={`${styles.area} ${i === active ? styles.areaActive : ""}`}
            style={{ left: `${RING[i][0]}%`, top: `${RING[i][1]}%` }}
          >
            <Icon aria-hidden="true" />
            {area.name}
          </span>
        );
      })}

      <div key={a.name} className={styles.tools} aria-live="polite">
        <b className={styles.toolsTitle}>{a.name}</b>
        {a.tools.map((t) => <span key={t}>{t}</span>)}
      </div>
    </div>
  );
}

/* ============================================================
   ABOUT: portrait with a short profile (about page)
   ============================================================ */

export type ProfileFact = { icon: LucideIcon; label: string; value: string };

export function AboutScene({ photo, name, facts }: { photo: string; name: string; facts: ProfileFact[] }) {
  return (
    <div className={styles.about}>
      <div className={styles.aboutPhoto}>
        <Image src={photo} alt={name} width={360} height={346} priority />
      </div>
      <dl className={styles.profile}>
        {facts.map(({ icon: Icon, label, value }) => (
          <div key={label}>
            <Icon aria-hidden="true" />
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* ============================================================
   CONTACT: a message being written to me (contact page)
   ============================================================ */

export type DraftMessage = { subject: string; body: string };

export function ContactScene({ to, drafts, replyNote }: { to: string; drafts: DraftMessage[]; replyNote: string }) {
  const reduce = useReducedMotion();
  const [ref, inView] = useInView<HTMLDivElement>();
  const [di, setDi] = useState(0);
  const [n, setN] = useState(0);
  const [phase, setPhase] = useState<"typing" | "sent">("typing");
  const draft = drafts[di];
  const full = draft.subject.length + draft.body.length;

  useEffect(() => {
    if (reduce) { setN(full); setPhase("typing"); return; }
    if (!inView) return;
    if (phase === "typing") {
      if (n < full) {
        const id = window.setTimeout(() => setN((v) => v + 1), n === draft.subject.length ? 380 : 30);
        return () => window.clearTimeout(id);
      }
      const id = window.setTimeout(() => setPhase("sent"), 900);
      return () => window.clearTimeout(id);
    }
    const id = window.setTimeout(() => {
      setDi((v) => (v + 1) % drafts.length);
      setN(0);
      setPhase("typing");
    }, 2600);
    return () => window.clearTimeout(id);
  }, [n, full, phase, inView, reduce, draft.subject.length, drafts.length]);

  const subject = draft.subject.slice(0, Math.min(n, draft.subject.length));
  const body = draft.body.slice(0, Math.max(0, n - draft.subject.length));
  const typingSubject = n < draft.subject.length;

  return (
    <div ref={ref} className={styles.contact}>
      <div className={`${styles.mail} ${phase === "sent" ? styles.mailSent : ""}`}>
        <div className={styles.mailHead}>New message</div>
        <div className={styles.mailRow}><span>To</span><b>{to}</b></div>
        <div className={styles.mailRow}>
          <span>Subject</span>
          <b>{subject}{!reduce && phase === "typing" && typingSubject && <i className={styles.caret} aria-hidden="true" />}</b>
        </div>
        <p className={styles.mailBody}>
          {body}
          {!reduce && phase === "typing" && !typingSubject && <i className={styles.caret} aria-hidden="true" />}
        </p>
        <div className={styles.mailFoot}>
          <span className={styles.sendButton}>
            {phase === "sent" ? <><Check size={14} /> Sent</> : <><Send size={14} /> Send</>}
          </span>
        </div>
      </div>
      <div className={`${styles.replyNote} ${phase === "sent" ? styles.replyNoteOn : ""}`}>
        <Check size={14} aria-hidden="true" /> {replyNote}
      </div>
    </div>
  );
}
