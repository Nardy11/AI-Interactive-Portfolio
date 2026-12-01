"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, ExternalLink, Github, Search, Star, X } from "lucide-react";
import { PageFrame } from "@/components/PortfolioPages";
import PageHero, { HeroGhost, HeroPrimary } from "@/components/PageHero";
import { CodeScene, type CodeFile } from "@/components/HeroScenes";

/**
 * The code typed in the hero frame. Edit freely: each entry becomes a tab,
 * and the editor types it out, then moves to the next one.
 */
const HERO_CODE: CodeFile[] = [
  {
    name: "hand_cursor.ts",
    code: `// pinch to click, measured against hand size
const pinch = dist(thumbTip, indexTip) / handSize
if (pinch < PINCH_ON && !wasPinching) {
  click(cursor.x, cursor.y)
}
cursor = smooth(cursor, target, speed)`,
  },
  {
    name: "retrieve.py",
    code: `def search(question, k=5):
    dense = index.search(embed(question), k * 2)
    words = bm25.top_n(normalise_ar(question), k * 2)
    fused = reciprocal_rank_fusion(dense, words)
    return reranker.rank(question, fused)[:k]`,
  },
  {
    name: "try_on.py",
    code: `size = estimate_size(height_cm, weight_kg)
fit = compare(size, outfit.sizes_in_stock)
mask = clothes_mask(photo, hem=fit.hem_row)
look = flux.inpaint(photo, mask, outfit, steps=4)
assert safety_check(look)`,
  },
];
import styles from "@/components/PortfolioPages.module.css";

type Project = {
  img: string;
  title: string;
  cat: string;
  badge: string;
  desc: string;
  tags: string[];
  year: number;
  repo: string;
  repoFallback?: boolean;
  live?: string;
};

const projects: Project[] = [
  { img: "/velvet-mirror.png", title: "Velvet Mirror", cat: "Computer Vision", badge: "Generative AI", desc: "Self-hosted virtual try-on: upload a photo or use your camera and see yourself in the outfit, in the size you'd really get. FLUX.2 Klein on your own GPU, safety-checked, nothing stored.", tags: ["PyTorch", "FLUX", "MediaPipe", "FastAPI"], year: 2026, repo: "https://github.com/Nardy11/velvet-mirror", live: "https://nardy11.github.io/velvet-mirror/" },
  { img: "/Distance_stereo.jpeg", title: "Cooperative Perception and Control (CPAC)", cat: "Computer Vision", badge: "Computer Vision", desc: "Real-time multi-sensor perception system for connected autonomous vehicles using YOLOv5/YOLOv8, ROS and sensor fusion.", tags: ["Python", "YOLOv8", "ROS", "OpenCV"], year: 2025, repo: "https://github.com/Nardy11/CPAC-Bachelor-Project" },
  { img: "/projects/heart-failure.png", title: "Heart Failure Prediction", cat: "Machine Learning", badge: "Machine Learning", desc: "Explainable heart disease classifier: PCA, clustering, tuned logistic regression, random forest and SVC, a model card, and a live in-browser demo.", tags: ["Python", "Scikit-learn", "Pandas"], year: 2025, repo: "https://github.com/Nardy11/Heart_Failure_prediction" },
  { img: "/projects/gold-price.png", title: "Gold Price Prediction", cat: "Machine Learning", badge: "Machine Learning", desc: "Time series forecasting using ML models and feature engineering to predict gold prices.", tags: ["Python", "XGBoost", "Scikit-learn"], year: 2025, repo: "https://github.com/MYoussef885/Gold_Price_Prediction" },
  { img: "/projects/climate-edge.png", title: "Environment Management App", cat: "Mobile App", badge: "Mobile App", desc: "Cross-platform mobile application using Flutter and Firebase for environmental data management and monitoring.", tags: ["Flutter", "Firebase", "Dart"], year: 2024, repo: "https://github.com/Nardy11/Climate-Edge-Company-Flutter-app-web" },
  { img: "/projects/ai-portfolio.png", title: "AI Interactive Portfolio", cat: "Web Development", badge: "Web Development", desc: "An interactive portfolio with multiple navigation modes including NLP assistant and computer vision control.", tags: ["Next.js", "TypeScript", "TailwindCSS"], year: 2026, repo: "https://github.com/Nardy11/AI-Interactive-Portfolio" },
  { img: "/Diablo.png", title: "2D/3D Interactive Games", cat: "Game Development", badge: "Game Development", desc: "Game development projects and Unity experiments exploring gameplay mechanics and interactive environments.", tags: ["Unity", "C#", "Blender"], year: 2024, repo: "https://github.com/Nardy11/DiabloCrimsonAbyss" },
  { img: "/projects/mentorness-dashboard.png", title: "Mentorness Data Analysis Internship", cat: "Other", badge: "Data Analysis", desc: "Remote data analysis internship: SQL queries on hotel booking data and a Power BI dashboard of YouTube trends.", tags: ["SQL", "Power BI", "Data Analysis"], year: 2025, repo: "https://github.com/Nardy11/Mentorness" },
  { img: "/projects/nlp-assistant.png", title: "Portfolio Assistant (NLP)", cat: "Other", badge: "NLP / AI", desc: "NLP-based assistant that answers questions about my portfolio using semantic similarity. RAG coming soon.", tags: ["Python", "NLP", "Embeddings"], year: 2025, repo: "https://github.com/Nardy11/AI-Interactive-Portfolio" },
  { img: "https://images.unsplash.com/photo-1774901128302-e2bbd154da44?auto=format&fit=crop&fm=jpg&q=80&w=1200", title: "Microservices Migration (Customer)", cat: "Other", badge: "Backend / DevOps", desc: "Transforming a monolith into microservices using NestJS, TypeScript and deploying on cloud infrastructure.", tags: ["NestJS", "Docker", "AWS", "Terraform"], year: 2026, repo: "https://github.com/Nardy11/Scalable-App-Task5-RabbitMQ-HotelBooking", repoFallback: true },
  { img: "/E-commerce App.png", title: "Shopify Development (Test)", cat: "Web Development", badge: "Full Stack", desc: "E-commerce development with modern stack, including custom themes and app integrations.", tags: ["React", "Next.js", "Shopify", "Node.js"], year: 2026, repo: "https://github.com/Nardy11/basic-e-commerce-application", repoFallback: true },
  { img: "https://images.unsplash.com/photo-1757165792338-b4e8a88ae1c7?auto=format&fit=crop&fm=jpg&q=80&w=1200", title: "Flutter Developer Intern (GUC)", cat: "Mobile App", badge: "Mobile App", desc: "Developed mobile applications using Flutter and Firebase during my internship at GUC.", tags: ["Flutter", "Firebase", "Dart"], year: 2024, repo: "https://github.com/Nardy11", repoFallback: true },
];

const filters = ["All", "Machine Learning", "Computer Vision", "Web Development", "Mobile App", "Game Development", "Other"];

function GitHubLink({ children, className = "", ariaLabel, href = "https://github.com/Nardy11" }: { children: ReactNode; className?: string; ariaLabel?: string; href?: string }) {
  return <a href={href} target="_blank" rel="noreferrer" className={className} aria-label={ariaLabel}>{children}</a>;
}

export default function ProjectsPage() {
  // useSearchParams needs a Suspense boundary for static rendering
  return <Suspense><Projects /></Suspense>;
}

function Projects() {
  const router = useRouter();
  const params = useSearchParams();
  const [filter, setFilter] = useState("All");
  const [sort, setSort] = useState("latest");
  const [query, setQuery] = useState(params.get("q") ?? "");

  // follow searches made from the header
  useEffect(() => { setQuery(params.get("q") ?? ""); }, [params]);

  const updateQuery = (value: string) => {
    setQuery(value);
    const term = value.trim();
    router.replace(term ? `/projects?q=${encodeURIComponent(term)}` : "/projects", { scroll: false });
  };

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    const byCategory = filter === "All" ? projects : projects.filter((project) => project.cat === filter);
    const filtered = term
      ? byCategory.filter((p) => [p.title, p.desc, p.cat, p.badge, ...p.tags].join(" ").toLowerCase().includes(term))
      : byCategory;
    return [...filtered].sort((a, b) => sort === "latest" ? b.year - a.year : a.year - b.year);
  }, [filter, sort, query]);

  return (
    <PageFrame active="Projects">
      <main className={styles.projectsPage}>
        <PageHero
          eyebrow="Projects"
          title={<>Ideas to Real-World<br /><em>Applications</em></>}
          lead="Full-stack apps, mobile builds, machine learning and computer vision. Each one is a step in the learning journey — and every repository is open."
          actions={<>
            <HeroPrimary href="https://github.com/Nardy11" external><Github size={15} /> View GitHub</HeroPrimary>
            <HeroGhost href="/contact">Let&apos;s collaborate <ArrowRight size={15} /></HeroGhost>
          </>}
          stats={[
            { value: String(projects.length), label: "Shipped projects" },
            { value: String(filters.length - 1), label: "Disciplines" },
            { value: "2024–26", label: "Active years" },
          ]}
          visual={<CodeScene files={HERO_CODE} />}
          readout={`projects · ${projects.length} detected`}
        />

        <section className={styles.projectsBrowser} aria-label="Project collection">
          <div className={styles.projectToolbarExact}>
            <div className={styles.projectFilters}>
              {filters.map((item) => (
                <button key={item} type="button" className={item === filter ? styles.projectFilterActive : styles.projectFilter} onClick={() => setFilter(item)}>{item}</button>
              ))}
            </div>
            <div className={styles.projectSearchBox}>
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => updateQuery(e.target.value)}
                placeholder="Search by name or tool"
                aria-label="Search projects"
              />
              {query && <button type="button" onClick={() => updateQuery("")} aria-label="Clear search"><X size={14} /></button>}
            </div>
            <label className={styles.projectSort}>
              <span>Sort by:</span>
              <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort projects">
                <option value="latest">Latest</option>
                <option value="oldest">Oldest</option>
              </select>
              <ChevronDown size={14} className={styles.sortChevron} aria-hidden="true" />
            </label>
          </div>

          {visible.length === 0 && (
            <div className={styles.projectEmpty}>
              <b>No projects match &ldquo;{query}&rdquo;</b>
              <span>Try a tool like Python, Flutter or YOLOv8, or clear the search.</span>
              <button type="button" onClick={() => { updateQuery(""); setFilter("All"); }}>Show all projects</button>
            </div>
          )}

          <div className={styles.projectGridExact}>
            {visible.map((project) => (
              <article className={styles.projectCardExact} key={project.title}>
                <div className={styles.projectCardMedia}>
                  <img src={project.img} alt="" />
                  <span className={styles.projectCategoryBadge}>{project.badge}</span>
                  {project.title.includes("CPAC") && <span className={styles.projectFeaturedBadge}><Star size={9} fill="currentColor" /> Featured</span>}
                </div>
                <div className={styles.projectCardBody}>
                  <h2>{project.title}</h2>
                  <p>{project.desc}</p>
                  <div className={styles.projectTagRow}>{project.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
                  <div className={styles.projectCardFooter}>
                    <GitHubLink href={project.repo} className={styles.projectDetails}>View Details <ArrowRight size={12} /></GitHubLink>
                    <div className={styles.projectIconLinks}>
                      <GitHubLink href={project.repo} ariaLabel={project.title + " GitHub repository"}><Github size={14} /></GitHubLink>
                      <GitHubLink href={project.live ?? project.repo} ariaLabel={project.title + (project.live ? " live demo" : " repository")}><ExternalLink size={14} /></GitHubLink>
                    </div>
                  </div>
                </div>
              </article>
            ))}
            {filter === "All" && (
              <article className={styles.moreProjectsCard}>
                <div className={styles.moreProjectsPlus}>+</div>
                <h2>More Projects<br />Coming Soon</h2>
                <p>I&apos;m always working on new ideas.<br />Stay tuned!</p>
                <GitHubLink href="https://github.com/Nardy11" className={styles.moreProjectsButton}>Check GitHub <ArrowRight size={13} /></GitHubLink>
              </article>
            )}
          </div>
        </section>

        <section className={styles.projectsCta}>
          <div>
            <span>HAVE AN IDEA?</span>
            <h2>Let&apos;s Build Something <strong>Meaningful Together</strong></h2>
            <p>I&apos;m open to internships, full-time opportunities, and collaborative projects.</p>
          </div>
          <Link href="/contact" className={styles.projectsCtaButton}><span>✉</span> Get in Touch <ArrowRight size={14} /></Link>
        </section>
      </main>
    </PageFrame>
  );
}
