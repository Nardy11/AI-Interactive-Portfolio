"use client";
import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import { BrainCircuit, Download, Github, Hand, Linkedin, Mail, Menu, Moon, Search, Sun, X } from "lucide-react";
import type { InteractiveMode } from "./InteractiveModes";
import { useInteractiveMode } from "./CVModeProvider";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import styles from "./PortfolioPages.module.css";
import chrome from "./SiteChrome.module.css";

const links = [["Home","/home"],["Projects","/projects"],["Experience","/experience"],["Skills","/skills"],["About","/about"],["Contact","/contact"]] as const;

function ProjectSearch({ autoFocus = false }: { autoFocus?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const term = q.trim();
    router.push(term ? `/projects?q=${encodeURIComponent(term)}` : "/projects");
  };
  return (
    <form className={chrome.search} role="search" onSubmit={submit}>
      <Search aria-hidden="true" />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search projects"
        aria-label="Search projects"
        autoFocus={autoFocus}
      />
    </form>
  );
}

export default function SiteHeader({
  active,
  interactive = true,
  mode = "none",
  onModeChange,
}: {
  active?: string;
  interactive?: boolean;
  mode?: InteractiveMode;
  onModeChange?: (mode: InteractiveMode) => void;
}) {
  const pathname = usePathname();
  const [dark, setDark] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("portfolio-theme");
    if (saved === "light" || saved === "dark") setDark(saved === "dark");
  }, []);

  useEffect(() => {
    const theme = dark ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    window.localStorage.setItem("portfolio-theme", theme);
  }, [dark]);

  // close the menu after navigating or when the window gets wide again
  useEffect(() => { setMenuOpen(false); }, [pathname]);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1001px)");
    const close = () => mq.matches && setMenuOpen(false);
    mq.addEventListener("change", close);
    return () => mq.removeEventListener("change", close);
  }, []);

  const isActive = (label: string, href: string) => active === label || pathname === href;
  const cvOn = mode === "cv";
  const toggleCv = () => onModeChange?.(cvOn ? "none" : "cv");

  const modeButtons = interactive && onModeChange ? (
    <>
      <button type="button" className={`${chrome.actionButton} ${cvOn ? chrome.on : ""}`} onClick={toggleCv} aria-pressed={cvOn} title="Control the site with your hand">
        <Hand aria-hidden="true" /><span>{cvOn ? "CV Mode on" : "CV Mode"}</span>
      </button>
      <Link href="/nlp" className={`${chrome.actionButton} ${pathname === "/nlp" ? chrome.on : ""}`} title="Ask the assistant">
        <BrainCircuit aria-hidden="true" /><span>Assistant</span>
      </Link>
    </>
  ) : null;

  return (
    <header className={chrome.header}>
      <Link href="/home" className={chrome.brand} aria-label="Nardy Attalla, home">
        <span className={chrome.mark}>NA</span>
        <span className={chrome.brandText}>
          <b>Nardy Attalla</b>
          <small>ML Engineer · CV, NLP, GenAI</small>
        </span>
      </Link>

      <nav className={chrome.nav} aria-label="Main">
        {links.map(([label, href]) => (
          <Link key={label} className={isActive(label, href) ? chrome.active : ""} href={href} aria-current={isActive(label, href) ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>

      <div className={chrome.actions}>
        <ProjectSearch />
        <button
          type="button"
          className={chrome.iconButton}
          aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
          onClick={() => setDark((value) => !value)}
        >
          {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
        </button>
        <div className={chrome.hideOnMenu}>
          {modeButtons}
          <a href="/full_stack_cv_edited.pdf" target="_blank" rel="noreferrer" className={chrome.actionButton} title="Download my CV (PDF)">
            <Download aria-hidden="true" /><span>CV</span>
          </a>
        </div>
        <button
          type="button"
          className={chrome.menuButton}
          aria-expanded={menuOpen}
          aria-controls="site-menu"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          onClick={() => setMenuOpen((v) => !v)}
        >
          {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>

      {menuOpen && (
        <div className={chrome.panel} id="site-menu">
          <nav className={chrome.panelNav} aria-label="Main">
            {links.map(([label, href]) => (
              <Link key={label} className={isActive(label, href) ? chrome.active : ""} href={href}>{label}</Link>
            ))}
          </nav>
          <ProjectSearch />
          <div className={chrome.panelActions}>
            {modeButtons}
            <a href="/full_stack_cv_edited.pdf" target="_blank" rel="noreferrer" className={chrome.actionButton}>
              <Download aria-hidden="true" /><span>Download CV</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer({ variant = "default" }: { variant?: "default" | "dashboard" }) {
  return (
    <footer className={chrome.footer}>
      <div className={chrome.footerBrand}>
        <span className={chrome.mark}>NA</span>
        <div>
          <b>Nardy Attalla</b>
          <small>ML Engineer · CV, NLP, GenAI</small>
        </div>
      </div>
      <p className={chrome.footerQuote}>
        &ldquo;The important thing is to never stop questioning.&rdquo; <span>Albert Einstein</span>
      </p>
      <div className={chrome.socials}>
        <a href="https://github.com/Nardy11" target="_blank" rel="noreferrer" aria-label="GitHub"><Github /></a>
        <a href="https://www.linkedin.com/in/nardy-attallah" target="_blank" rel="noreferrer" aria-label="LinkedIn"><Linkedin /></a>
        <a href="mailto:nardy.attalla@gmail.com" aria-label="Email"><Mail /></a>
      </div>
      {variant === "dashboard" && (
        <div className={chrome.footerMeta}>
          <span>Cairo, Egypt. Open to opportunities worldwide</span>
          <span>Build, learn, improve, repeat</span>
        </div>
      )}
    </footer>
  );
}

export function PageFrame({
  active,
  children,
  interactive = true,
  variant = "default",
}: {
  active: string;
  children: ReactNode;
  interactive?: boolean;
  variant?: "default" | "dashboard";
}) {
  // CV Mode state is shared by every page (see CVModeProvider in the root layout)
  const { mode, setMode } = useInteractiveMode();

  return (
    <div className={styles.page}>
      <SiteHeader active={active} interactive={interactive} mode={mode} onModeChange={setMode} />
      {children}
      <Footer variant={variant} />
    </div>
  );
}
