"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, ArrowUpRight, BriefcaseBusiness, ChevronDown, Github, Lightbulb, Linkedin, LockKeyhole, Mail, Send, MapPin, Users, UserRound, FileText, PencilLine, Globe2 } from "lucide-react";
import { PageFrame } from "@/components/PortfolioPages";
import PageHero, { HeroGhost, HeroPrimary } from "@/components/PageHero";
import { ContactScene, type DraftMessage } from "@/components/HeroScenes";

/** Example messages typed in the hero. */
const DRAFTS: DraftMessage[] = [
  { subject: "ML engineer role", body: "Hi Nardy, we're hiring for computer vision work and your hand-tracking portfolio caught our eye." },
  { subject: "Freelance project", body: "Hello! We need a RAG assistant that answers in Arabic and English. Are you available?" },
  { subject: "Let's collaborate", body: "Hey Nardy, want to build an open-source try-on demo together?" },
];
import styles from "@/components/ContactExact.module.css";

type ContactCardData = {
  icon: LucideIcon;
  title: string;
  value: string;
  note: string;
  /** Absent for the location card, which is informational only. */
  href?: string;
};

const cards: ContactCardData[] = [
  { icon: Mail, title: "Email", value: "nardy.attalla@gmail.com", note: "I usually respond within 24 hours.", href: "mailto:nardy.attalla@gmail.com" },
  { icon: Linkedin, title: "LinkedIn", value: "linkedin.com/in/nardy-attallah", note: "Let’s connect professionally.", href: "https://www.linkedin.com/in/nardy-attallah" },
  { icon: Github, title: "GitHub", value: "github.com/Nardy11", note: "Check out my projects and code.", href: "https://github.com/Nardy11" },
  { icon: MapPin, title: "Location", value: "Cairo, Egypt", note: "Open to remote opportunities worldwide." },
];

function ContactCard({ icon: Icon, title, value, note, href }: ContactCardData) {
  const body = <><div className={styles.contactCardIcon}><Icon /></div><div className={styles.contactCardBody}><strong>{title}</strong><span className={href ? styles.cardLink : ""}>{value}</span><small>{note}</small></div>{href && <span className={styles.cardArrow} aria-hidden="true">{href.startsWith("http") ? <ArrowUpRight /> : <ArrowRight />}</span>}</>;
  return href ? <a className={styles.contactCard} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel={href.startsWith("http") ? "noreferrer" : undefined}>{body}</a> : <div className={styles.contactCard}>{body}</div>;
}
function FieldIcon({ children }: { children: ReactNode }) { return <span className={styles.fieldIcon}>{children}</span>; }

function ContactForm() {
  const [values, setValues] = useState({ name: "", email: "", subject: "", message: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof values, string>>>({});
  const [sent, setSent] = useState(false);
  const set = (key: keyof typeof values) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    setErrors((er) => ({ ...er, [key]: undefined }));
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!values.name.trim()) next.name = "Enter your name";
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) next.email = "Enter a valid email address";
    if (values.message.trim().length < 10) next.message = "Write at least a sentence";
    setErrors(next);
    if (Object.keys(next).length) return;
    const subject = values.subject.trim() || `Message from ${values.name.trim()}`;
    const body = `${values.message.trim()}

${values.name.trim()}
${values.email.trim()}`;
    window.location.href = `mailto:nardy.attalla@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };
  const field = (key: keyof typeof values, label: string, el: ReactNode, wide = false) => (
    <div className={`${styles.cfField} ${wide ? styles.cfWide : ""}`}>
      <label htmlFor={`cf-${key}`}>{label}</label>
      {el}
      {errors[key] && <span className={styles.cfError} id={`cf-${key}-err`}>{errors[key]}</span>}
    </div>
  );
  const common = (key: keyof typeof values) => ({
    id: `cf-${key}`,
    value: values[key],
    onChange: set(key),
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? `cf-${key}-err` : undefined,
  });
  return (
    <form className={`${styles.messageForm} ${styles.cf}`} onSubmit={submit} noValidate>
      <h2>Send a message</h2>
      <p>Have a question, an opportunity, or just want to say hi? Write it here and it opens in your email app, ready to send.</p>
      <div className={styles.cfGrid}>
        {field("name", "Your name", <input {...common("name")} autoComplete="name" />)}
        {field("email", "Your email", <input {...common("email")} type="email" autoComplete="email" />)}
        {field("subject", "Subject (optional)", <input {...common("subject")} />, true)}
        {field("message", "Message", <textarea {...common("message")} rows={5} />, true)}
      </div>
      <button type="submit" className={styles.cfSubmit}><Send size={16} /> Send message</button>
      {sent && <p className={styles.cfSent} role="status">Your email app should now be open with the message ready. If nothing opened, write to nardy.attalla@gmail.com.</p>}
      <small className={styles.safeNote}><LockKeyhole />Your details go only to me, straight from your email app.</small>
    </form>
  );
}

export default function Contact() {
  return <PageFrame active="Contact"><main className={styles.contactPage}>
    <PageHero
      eyebrow="Let's connect"
      title={<>Let&apos;s Build<br />What&apos;s <em>Next</em></>}
      lead="I'm always open to new opportunities, interesting projects, collaborations, or just a friendly chat about technology, machine learning, or building real-world solutions."
      actions={<>
        <HeroPrimary href="mailto:nardy.attalla@gmail.com"><Mail size={15} />Email me</HeroPrimary>
        <HeroGhost href="https://www.linkedin.com/in/nardy-attallah" external><Linkedin size={15} />LinkedIn</HeroGhost>
      </>}
      marks={[
        { icon: BriefcaseBusiness, label: "Open to opportunities" },
        { icon: Users, label: "Interested in collaborations" },
        { icon: Lightbulb, label: "Happy to exchange ideas" },
      ]}
      visual={<ContactScene to="nardy.attalla@gmail.com" drafts={DRAFTS} replyNote="I usually reply within 24 hours" />}
      readout="contact · reply < 24h"
    />

    <section className={styles.messageSection}><div className={styles.infoColumn}><div className={styles.sectionHeading}><span/><h2>Contact Information</h2></div><p className={styles.sectionIntro}>Feel free to reach out through any of the following channels.</p><div className={styles.contactCards}>{cards.map(card=><ContactCard key={card.title}{...card}/>)}</div></div><ContactForm /></section>
    <section className={styles.locationSection}><div className={styles.locationHeader}><div><div className={styles.sectionHeading}><span/><h2>Where I&apos;m Based</h2></div><p>Currently in Cairo, Egypt, but open to opportunities worldwide.</p></div><div className={styles.locationNote}>Different places<br/>Same passion<i/></div></div><div className={styles.mapCard}><iframe title="Cairo, Egypt map" src="https://www.openstreetmap.org/export/embed.html?bbox=29.35%2C29.35%2C32.05%2C30.85&layer=mapnik&marker=30.0444%2C31.2357" loading="lazy"/><div className={styles.mapOverlay}><div><MapPin/><strong>Cairo, Egypt</strong></div><span><Globe2/>Open to<br/>Remote Work<br/>Worldwide</span></div><div className={styles.mapLabel}>Cairo<small>Egypt</small></div></div></section>
    <section className={styles.cta}><div><h2>Let&apos;s Create Something <span>Meaningful</span></h2><p>Whether it&apos;s a project, an opportunity, or just a conversation — I&apos;d love to hear from you.</p></div><a href="mailto:nardy.attalla@gmail.com">Get in Touch <ArrowRight/></a></section>
  </main></PageFrame>;
}