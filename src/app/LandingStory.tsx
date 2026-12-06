"use client";

import Link from "next/link";
import { animate, motion, useInView, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Heart,
  Mail,
  Network,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UsersRound,
  Zap,
} from "lucide-react";
import { LandingCta } from "@/app/LandingCta";

const signals = ["BIT Sindri", "Fintech", "Next.js", "Bengaluru", "Product", "Alumni"];

const recruiterRows = [
  [
    { name: "Maya Shah", initials: "MS", role: "Talent Partner", company: "Atlassian", email: "maya.shah@atlassian.com", match: "94%", signal: "BIT Sindri · Product", outcome: "Replied in 3h" },
    { name: "Arjun Nair", initials: "AN", role: "CTO", company: "Postman", email: "arjun.nair@postman.com", match: "91%", signal: "Next.js · Bengaluru", outcome: "Coffee chat booked" },
    { name: "Priya Menon", initials: "PM", role: "Founder", company: "Fintech builder", email: "priya.menon@founder.example", match: "89%", signal: "Fintech · Alumni", outcome: "Replied in 3h" },
    { name: "Kabir Desai", initials: "KD", role: "VP Engineering", company: "Razorpay", email: "kabir.desai@razorpay.com", match: "92%", signal: "Product · Bengaluru", outcome: "Coffee chat booked" },
  ],
  [
    { name: "Neha Iyer", initials: "NI", role: "Tech Recruiter", company: "Stripe", email: "neha.iyer@stripe.com", match: "88%", signal: "Fintech · Shared skills", outcome: "Replied in 3h" },
    { name: "Rohan Das", initials: "RD", role: "Founder", company: "Northstar Labs", email: "rohan.das@northstar.example", match: "90%", signal: "Alumni · Product", outcome: "Coffee chat booked" },
    { name: "Anika Rao", initials: "AR", role: "VP Product", company: "Freshworks", email: "anika.rao@freshworks.com", match: "93%", signal: "Bengaluru · SaaS", outcome: "Replied in 3h" },
    { name: "Dev Malhotra", initials: "DM", role: "CTO", company: "Builder network", email: "dev.malhotra@builders.example", match: "86%", signal: "Next.js · Builder", outcome: "Coffee chat booked" },
  ],
];

const exampleFeedback = [
  {
    quote: "Scenario: An alumni overlap gives someone a natural first line to personalize in the Writing Studio.",
    name: "Example persona 1",
    role: "Product Manager",
  },
  {
    quote: "Scenario: A shared skill helps someone explain why they are reaching out and make a low-pressure ask.",
    name: "Example persona 2",
    role: "Software Engineer",
  },
  {
    quote: "Scenario: A fintech interest gives a founder a specific, relevant topic for a first conversation.",
    name: "Example persona 3",
    role: "Fintech Founder",
  },
  {
    quote: "Scenario: A shared city can become a simple, genuine reason to introduce yourself.",
    name: "Example persona 4",
    role: "Data Analyst",
  },
  {
    quote: "Scenario: Seeing the match signals first helps someone choose who to contact thoughtfully.",
    name: "Example persona 5",
    role: "MBA Candidate",
  },
  {
    quote: "Scenario: A draft is a starting point; the user edits it in their own voice before sending.",
    name: "Example persona 6",
    role: "Product Designer",
  },
];

const workflow = [
  {
    number: "01",
    title: "Upload Your Story",
    description: "Share a resume and a little context. WarmPath turns your experience into an editable map of the things that make you, you.",
    badge: "Resume Parsing",
    icon: "resume",
  },
  {
    number: "02",
    title: "Match Shared Signals",
    description: "Start with curated Indian startup discovery targets and public profiles, or add contacts and import a CSV. Your profile ranks shared signals; it never supplies people.",
    badge: "Warmth Ranking",
    icon: "signals",
  },
  {
    number: "03",
    title: "Review, Send & Track",
    description: "Approve every personal note, send from your own Gmail, then keep the relationship moving from reply to coffee chat.",
    badge: "Gmail & Pipeline",
    icon: "conversation",
  },
] as const;

const faqs = [
  {
    question: "How does WarmPath find shared traits?",
    answer: "WarmPath compares the profile details you choose to save—such as schools, locations, skills, industries, and interests—with contact details. Matches are suggestions for a thoughtful introduction, not a guarantee of a relationship.",
  },
  {
    question: "Is my resume PDF private?",
    answer: "Your profile and resume are associated with your account and are used to find relevant professional overlap and ground draft suggestions. WarmPath does not sell personal data; you can edit or request deletion of your saved information.",
  },
  {
    question: "Is it safe to send through Gmail?",
    answer: "You review and approve every draft. WarmPath uses a plain-text or minimal-HTML message without tracking pixels or branding. Automated sending is optional; you can also open a draft in Gmail and send it yourself.",
  },
  {
    question: "Do I need an App Password to use Gmail?",
    answer: "No. Use Open in Gmail to review and send without extra setup. A Gmail App Password is only needed if you want WarmPath to automate sending through SMTP; it is stored encrypted and can be removed in Sending Setup.",
  },
];

export function LandingStory() {
  const reduceMotion = useReducedMotion() ?? false;
  const trackRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });
  const cardRotate = useTransform(scrollYProgress, [0, 0.85], [-2, 0]);
  const cardScale = useTransform(scrollYProgress, [0, 0.85], [0.92, 1.03]);
  const cardScaleY = useTransform(scrollYProgress, [0, 0.85], [1, 1.4]);
  const amberRotate = useTransform(scrollYProgress, [0, 0.85], [-3, 0]);
  const amberY = useTransform(scrollYProgress, [0, 0.85], [-16, 0]);
  const amberOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0]);
  const mintRotate = useTransform(scrollYProgress, [0, 0.85], [2, 0]);
  const mintY = useTransform(scrollYProgress, [0, 0.85], [-8, 0]);
  const mintOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0]);
  const backgroundY = useTransform(scrollYProgress, [0, 0.85], [40, -40]);
  const backgroundScale = useTransform(scrollYProgress, [0, 0.85], [0.9, 1.15]);
  const midgroundY = useTransform(scrollYProgress, [0, 0.85], [80, -60]);
  const midgroundRotate = useTransform(scrollYProgress, [0, 0.85], [-8, 6]);
  const foregroundY = useTransform(scrollYProgress, [0, 0.85], [120, -100]);
  const foregroundScale = useTransform(scrollYProgress, [0, 0.85], [0.85, 1.1]);

  return (
    <main className="landing-story">
      <section className="story-hero-composition" id="your-story" aria-labelledby="story-hero-heading">
      <div className="story-hero">
        <div className="story-hero-copy">
          <h1 id="story-hero-heading">Turn Your Resume Into <span>Warm Conversations</span></h1>
          <p className="story-hero-subtitle">Match on what you share, shape a grounded note, and keep every conversation moving.</p>
          <div className="story-hero-actions">
            <LandingCta placement="hero" />
            <a href="#how-it-works" className="story-secondary-cta">See How It Works <ArrowDown size={16} aria-hidden="true" /></a>
          </div>
          <p className="story-privacy-note"><ShieldCheck size={14} aria-hidden="true" /> Private to your account · You approve every draft</p>
        </div>
      </div>

      <div ref={trackRef} className="story-deck-track">
        <div className="story-deck-sticky">
          <div className="story-deck-wrap" role="group" aria-label="From resume to a warm introduction">
            <motion.div
              className="story-deck-card story-deck-amber"
              style={{ rotateZ: reduceMotion ? -3 : amberRotate, y: reduceMotion ? -16 : amberY, opacity: reduceMotion ? 1 : amberOpacity }}
              aria-hidden="true"
            >
              <div className="story-layer-label"><span>01</span> YOUR STORY</div>
              <div className="story-resume-art"><ResumeArt /></div>
              <div className="story-layer-lines"><i /><i /><i /></div>
              <span className="story-layer-chip">Resume.pdf</span>
            </motion.div>
            <motion.div
              className="story-deck-card story-deck-mint"
              style={{ rotateZ: reduceMotion ? 2 : mintRotate, y: reduceMotion ? -8 : mintY, opacity: reduceMotion ? 1 : mintOpacity }}
              aria-hidden="true"
            >
              <div className="story-layer-label"><span>02</span> SHARED SIGNALS</div>
              <ConnectionArt />
              <span className="story-layer-chip">A meaningful overlap</span>
            </motion.div>
            <motion.article
              className="story-deck-card story-deck-forest"
              style={{
                rotateZ: reduceMotion ? 0 : cardRotate,
                scale: reduceMotion ? 1 : cardScale,
                scaleY: reduceMotion ? 1 : cardScaleY,
              }}
              aria-label="WarmPath turns shared experience into a thoughtful introduction"
            >
              <div className="story-forest-grain" aria-hidden="true" />
              <div className="story-front-topline">
                <span className="story-wordmark"><span>W</span> WARMPATH / YOUR NEXT INTRO</span>
                <span className="story-live-label"><i /> ILLUSTRATIVE · SAMPLE PROFILE</span>
              </div>
              <div className="story-front-content">
                <div className="story-front-copy">
                  <p className="story-card-kicker"><Sparkles size={13} /> YOUR STORY · SHARED SIGNALS · OUTREACH</p>
                  <h2>Resume to a thoughtful first hello.</h2>
                  <p>See how a confirmed overlap can become an editable note.</p>
                  <div className="story-front-proof"><span><Check size={13} /> Thoughtful, not templated</span><span><Check size={13} /> Always human-approved</span></div>
                </div>
                <div className="story-parallax-scene" role="group" aria-label="Illustrative profile-to-outreach flow">
                  <motion.div className="story-scene-background" style={{ y: reduceMotion ? 0 : backgroundY, scale: reduceMotion ? 1 : backgroundScale }}>
                    <div className="story-scene-sphere"><span className="story-sphere-specular" /><span className="story-sphere-grain" /></div>
                    <svg className="story-signal-orbits" viewBox="0 0 720 560" fill="none">
                      <ellipse cx="405" cy="282" rx="292" ry="174" stroke="rgba(196,239,202,.38)" strokeWidth="1.5" strokeDasharray="2 10" />
                      <ellipse cx="405" cy="282" rx="236" ry="222" stroke="rgba(196,239,202,.24)" strokeWidth="1.5" strokeDasharray="2 12" transform="rotate(-28 405 282)" />
                      <path d="M118 283c77-90 173-136 287-136s211 46 288 136" stroke="rgba(164,224,177,.55)" strokeWidth="1.5" strokeDasharray="3 9" />
                      <circle cx="140" cy="260" r="4" fill="#d5f3d9" /><circle cx="603" cy="204" r="4" fill="#f1d99f" /><circle cx="493" cy="478" r="3" fill="#b3e8c1" />
                    </svg>
                  </motion.div>
                  <motion.div className="story-scene-midground" style={{ y: reduceMotion ? 0 : midgroundY, rotateZ: reduceMotion ? 0 : midgroundRotate }}>
                    <div className="story-scene-envelope">
                      <svg viewBox="0 0 340 220" role="presentation">
                        <defs>
                          <linearGradient id="hero-envelope-face" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#e5f4e3" /><stop offset=".52" stopColor="#8fcea0" /><stop offset="1" stopColor="#397956" /></linearGradient>
                          <linearGradient id="hero-envelope-flap" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#f5fff0" /><stop offset="1" stopColor="#77b987" /></linearGradient>
                        </defs>
                        <path d="M35 55 170 150 305 55v112a18 18 0 0 1-18 18H53a18 18 0 0 1-18-18z" fill="#0c3021" opacity=".55" transform="translate(0 13)" />
                        <rect x="27" y="42" width="286" height="142" rx="20" fill="url(#hero-envelope-face)" stroke="#e9f8e8" strokeOpacity=".75" strokeWidth="2" />
                        <path d="m30 55 140 99L310 55" fill="url(#hero-envelope-flap)" stroke="#f2fff1" strokeOpacity=".82" strokeWidth="3" strokeLinejoin="round" />
                        <path d="m37 172 91-70m175 70-91-70" fill="none" stroke="#d5f0d7" strokeOpacity=".72" strokeWidth="3" />
                        <path d="m57 55 100 70" stroke="#fff" strokeOpacity=".5" strokeWidth="5" strokeLinecap="round" />
                      </svg>
                    </div>
                    <div className="story-scene-resume-sheet">
                      <div className="story-resume-heading"><span><BriefcaseBusiness size={14} /></span><div><b>Resume.pdf</b><small>STORY EXTRACTED</small></div><BadgeCheck size={16} /></div>
                      <div className="story-resume-lines"><i /><i /><i /></div>
                      <div className="story-resume-traits"><span>BIT Sindri</span><span>Next.js</span><span>Fintech</span></div>
                    </div>
                    <div className="story-scene-plane">
                      <svg viewBox="0 0 110 86" role="presentation"><defs><linearGradient id="hero-plane-fill" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#fff1c8" /><stop offset="1" stopColor="#e3ae5c" /></linearGradient></defs><path d="M7 38 102 5 69 80 51 51 7 38Z" fill="#8e6335" opacity=".45" transform="translate(0 5)" /><path d="M7 34 102 5 69 75 51 47 7 34Z" fill="url(#hero-plane-fill)" stroke="#fff3d4" strokeWidth="2" strokeLinejoin="round" /><path d="m51 47 51-42-34 70-17-28Z" fill="#d99148" /><path d="m51 47 19 28-14-36" fill="#fff8e4" opacity=".78" /><path d="m17 34 76-23" stroke="#fff" strokeOpacity=".72" strokeWidth="3" strokeLinecap="round" /></svg>
                    </div>
                  </motion.div>
                  <motion.div className="story-scene-foreground" style={{ y: reduceMotion ? 0 : foregroundY, scale: reduceMotion ? 1 : foregroundScale }}>
                    <article className="story-scene-draft" aria-label="Three-line illustrative email draft">
                      <div className="story-draft-heading"><span><Mail size={12} aria-hidden="true" /> Draft preview</span><small>EXAMPLE · REVIEW FIRST</small></div>
                      <p className="story-draft-subject"><b>Subject</b> Shared threads: BIT Sindri &amp; fintech</p>
                      <div className="story-draft-lines">
                        <span>Hi Priya, we share BIT Sindri and fintech.</span>
                        <span>I’m exploring Next.js and value your perspective.</span>
                        <span>Open to a short conversation?</span>
                      </div>
                    </article>
                    <div className="story-scene-chat"><span className="story-chat-dots"><i /><i /><i /></span><small>EXAMPLE REPLY · PRIYA</small><strong>Happy to chat Thu at 4 PM!</strong><span className="story-chat-time">Illustrative outcome · not guaranteed</span></div>
                    <div className="story-scene-match"><span><Heart size={17} fill="currentColor" /></span><div><strong>92% Warm Match</strong><small>Fintech · shared builder mindset</small></div></div>
                    <span className="story-scene-cube story-scene-cube-one" />
                    <span className="story-scene-cube story-scene-cube-two" />
                    <span className="story-scene-node story-scene-node-one" />
                    <span className="story-scene-node story-scene-node-two" />
                  </motion.div>
                </div>
              </div>
              <div className="story-front-footer"><span><span className="story-footer-dot" /> Illustrative flow · sample traits and outcomes</span><span>WARMTH, NOT VOLUME <ArrowRight size={13} /></span></div>
            </motion.article>
            <div className="story-deck-shadow" aria-hidden="true" />
          </div>
          <span className="story-scroll-cue"><span /> Scroll to unfold the story</span>
        </div>
      </div>
      </section>

      <section className="story-insights-section" id="insights" aria-labelledby="story-insights-heading">
        <div className="story-section-heading">
          <p className="story-section-eyebrow">BETTER SIGNAL. BETTER FIRST HELLO.</p>
          <h2 id="story-insights-heading">A shared detail can change<br className="hidden sm:block" /> the whole conversation.</h2>
          <p>The right introduction doesn’t need a clever trick. It needs a genuine reason to begin.</p>
        </div>
        <div className="story-bento-grid">
          <SignalCloud reduceMotion={reduceMotion} />
          <ReplyMomentum reduceMotion={reduceMotion} />
        </div>
      </section>

      <WorkflowSection reduceMotion={reduceMotion} />

      <section className="story-impact-section" aria-labelledby="story-impact-heading">
        <div className="story-statement-banner">
          <p id="story-impact-heading">WarmPath’s matching engine analyzes your background <span className="story-statement-icon"><Network size={24} aria-hidden="true" /></span> in real time, surfacing shared threads <span className="story-statement-icon story-statement-icon-amber"><Mail size={24} aria-hidden="true" /></span> that get replies.</p>
        </div>
        <MetricRows reduceMotion={reduceMotion} />
        <RecruiterMarquee />
      </section>

      <TestimonialsSection />

      <section className="story-faq-section story-closing-section" id="faq" aria-labelledby="story-faq-heading">
        <div className="story-faq-intro">
          <p className="story-section-eyebrow">GOOD QUESTIONS, CLEAR ANSWERS</p>
          <h2 id="story-faq-heading">Before you say hello.</h2>
          <p>A few details about your story, your inbox, and what WarmPath does with both.</p>
        </div>
        <FaqAccordion reduceMotion={reduceMotion} />
        <footer className="story-footer">
          <div className="story-final-cta">
            <div className="story-final-orb story-final-orb-one" aria-hidden="true" />
            <div className="story-final-orb story-final-orb-two" aria-hidden="true" />
            <div className="story-final-copy">
              <span className="story-final-kicker"><Sparkles size={14} /> YOUR NEXT CONVERSATION STARTS HERE</span>
              <h2>Start Your Warm Outreach Today</h2>
              <p>Your story is already opening doors. Find the right one to knock on.</p>
            </div>
            <LandingCta placement="footer" />
            <span className="story-final-deco" aria-hidden="true"><Mail size={86} /></span>
          </div>
          <div className="story-footer-bottom">
            <Link href="/" className="story-footer-brand"><span>W</span> warmpath</Link>
            <p>Make the first hello feel less like a cold one.</p>
            <nav aria-label="Legal links"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav>
          </div>
        </footer>
      </section>
    </main>
  );
}

function RecruiterMarquee() {
  return (
    <div className="story-recruiter-section" aria-labelledby="story-recruiter-heading">
      <div className="story-recruiter-inner">
        <div className="story-section-heading">
          <p className="story-section-eyebrow">A GLIMPSE OF YOUR NEXT CONNECTION</p>
          <h2 id="story-recruiter-heading">People worth reaching out to.</h2>
          <p>Fictional sample profiles and outcomes—not verified people, contact records, or endorsements.</p>
        </div>
        <div className="story-marquee-rows">
          {recruiterRows.map((row, rowIndex) => (
            <div className="story-marquee-row" key={rowIndex}>
              <div className="story-marquee-viewport" tabIndex={0} aria-label={`Illustrative sample contact cards in row ${rowIndex + 1}`}>
                <div className={`story-marquee-track ${rowIndex === 0 ? "animate-marquee-left" : "animate-marquee-right"}`}>
                  {[0, 1].map((copy) => (
                    <div className="story-marquee-group" key={copy} aria-hidden={copy === 1}>
                      {row.map((contact) => (
                        <article className="story-recruiter-card" key={`${copy}-${contact.name}`}>
                          <div className="story-recruiter-top">
                            <span className="story-recruiter-avatar" aria-hidden="true">{contact.initials}</span>
                            <span className="story-recruiter-identity"><strong>{contact.name}</strong><span>{contact.role}</span></span>
                            <span className="story-recruiter-match">{contact.match}</span>
                          </div>
                          <div className="story-recruiter-company"><BriefcaseBusiness size={12} aria-hidden="true" /> {contact.company}</div>
                          <div className="story-recruiter-pills"><span>{contact.signal}</span><span>{contact.outcome}</span></div>
                          <span className="story-recruiter-email">{maskEmail(contact.email)}</span>
                          <span className="story-recruiter-sample">ILLUSTRATIVE MATCH</span>
                        </article>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}***@${domain}`;
}

function TestimonialsSection() {
  return (
    <section className="story-testimonials-section" aria-labelledby="story-testimonials-heading">
      <div className="story-section-heading">
        <p className="story-section-eyebrow">SAMPLE OUTREACH SCENARIOS</p>
        <h2 id="story-testimonials-heading">What a thoughtful first note might look like.</h2>
        <p>These are editable illustrative placeholders, not tester feedback or endorsements. Replace them with real quotes only with the testers’ permission.</p>
      </div>
      <div className="story-testimonials-grid">
        {exampleFeedback.map((feedback) => (
          <article className="story-testimonial-card" key={feedback.name}>
            <span className="story-testimonial-label">ILLUSTRATIVE SCENARIO</span>
            <p className="story-testimonial-scenario">{feedback.quote}</p>
            <div className="story-testimonial-author">
              <span className="story-testimonial-avatar" aria-hidden="true">{feedback.name.split(" ").map((part) => part[0]).join("")}</span>
              <span><strong>{feedback.name}</strong><small>{feedback.role} · Hypothetical</small></span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function SignalCloud({ reduceMotion }: { reduceMotion: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.15 });
  const [activeTab, setActiveTab] = useState(0);
  const tabs = ["Shared Signals", "Match Breakdown", "Reply Speed"];

  return (
    <motion.article ref={ref} className="story-bento-card story-signal-card" initial={{ opacity: 1, y: 0 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.55 }}>
      <div className="story-card-heading"><span className="story-icon-tile"><Network size={20} /></span><span className="story-card-overline">THE SHARED THREAD</span></div>
      <h3>Smart Matching & Outreach Insights</h3>
      <p>Little points of overlap. A much more natural place to begin.</p>
      <div className="story-insight-tabs" role="tablist" aria-label="Matching insights">
        {tabs.map((tab, index) => <button type="button" role="tab" aria-selected={activeTab === index} className={activeTab === index ? "is-active" : ""} key={tab} onClick={() => setActiveTab(index)}>{tab}</button>)}
      </div>
      <motion.div className="story-insight-panel" key={activeTab} initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : .25 }}>
        {activeTab === 0 ? (
          <div className="story-signal-cloud" aria-label="Example shared signals">
            {signals.map((signal, index) => (
              <motion.span
                className={`story-signal-pill story-signal-pill-${index % 3}`}
                key={signal}
                initial={{ opacity: 1, y: 0 }}
                animate={{ opacity: 1, y: inView && !reduceMotion ? [0, -5, 0] : 0 }}
                transition={reduceMotion ? { duration: 0 } : { opacity: { delay: index * 0.08, duration: 0.35 }, y: { delay: index * 0.08, duration: 3.2 + (index % 3) * 0.5, repeat: Infinity, ease: "easeInOut" } }}
              >
                {signal === "BIT Sindri" && <span className="story-pill-hash">#</span>}{signal}
              </motion.span>
            ))}
            <span className="story-cloud-connector story-cloud-connector-one" aria-hidden="true" />
            <span className="story-cloud-connector story-cloud-connector-two" aria-hidden="true" />
          </div>
        ) : activeTab === 1 ? (
          <div className="story-match-breakdown" role="list" aria-label="Illustrative match signals">
            {([ ["Alumni", 92], ["Industry", 78], ["Same City", 64] ] as const).map(([label, score]) => (
              <div className="story-breakdown-row" key={label} role="listitem">
                <span>{label}</span><div className="story-breakdown-track"><motion.span initial={{ scaleX: score / 100 }} animate={{ scaleX: score / 100 }} style={{ width: "100%", transformOrigin: "left" }} transition={{ duration: reduceMotion ? 0 : .75, delay: reduceMotion ? 0 : .1 }} /></div><strong>{score}%</strong>
              </div>
            ))}
          </div>
        ) : (
          <div className="story-reply-speed-panel">
            <div className="story-reply-speed-label"><Clock3 size={15} /> Example reply timing</div>
            <div className="story-reply-speed-chart">
              <svg viewBox="0 0 300 130" role="img" aria-label="Illustrative reply speed wave">
                <path d="M4 98 C34 95 35 43 68 49 S98 113 128 83 S158 28 190 44 S221 102 250 62 S276 26 296 22" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" pathLength="1" />
                <circle cx="296" cy="22" r="5" fill="currentColor" />
              </svg>
              <span className="story-speed-tooltip">3.2h avg</span>
            </div>
            <p>Illustrative timing—thoughtful notes make it easier to start a conversation.</p>
          </div>
        )}
      </motion.div>
      <div className="story-signal-foot"><UsersRound size={15} /><span>Context that makes your first line feel personal.</span><ArrowRight size={15} /></div>
    </motion.article>
  );
}

function ReplyMomentum({ reduceMotion }: { reduceMotion: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.15 });
  const [timeframe, setTimeframe] = useState(0);
  const periods = ["1 week", "1 month", "3 months", "1 year"];
  const replyTargets = [34, 46, 58, 69];

  return (
    <motion.article ref={ref} className="story-bento-card story-momentum-card" initial={{ opacity: 1, y: 0 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.55, delay: reduceMotion ? 0 : 0.12 }}>
      <div className="story-card-heading"><span className="story-icon-tile story-icon-tile-lime"><TrendingUp size={20} /></span><span className="story-card-overline">MEANINGFUL OUTREACH</span></div>
      <h3>Optimizing Reply Momentum</h3>
      <p>Specific context beats another message in someone’s inbox.</p>
      <div className="story-timeframe-pills" role="group" aria-label="Choose an illustrative timeframe">
        {periods.map((period, index) => <button type="button" className={timeframe === index ? "is-active" : ""} aria-pressed={timeframe === index} key={period} onClick={() => setTimeframe(index)}>{period}</button>)}
      </div>
      <div className="story-momentum-visual">
        <div className="story-kpi-stack">
          <div className="story-kpi-tile"><span className="story-kpi-icon"><TrendingUp size={16} /></span><strong>+<CountUp target={replyTargets[timeframe]} active={inView} reduceMotion={reduceMotion} />%</strong><small>Reply Rate</small></div>
          <div className="story-kpi-tile"><span className="story-kpi-icon story-kpi-icon-safe"><BadgeCheck size={16} /></span><strong>0</strong><small>Spam Triggers</small></div>
        </div>
        <div className="story-chart-wrap" aria-label="Illustrative upward reply trend">
          <div className="story-chart-axis"><span>MORE HUMAN</span><span>MORE REPLIES</span></div>
          <svg viewBox="0 0 300 145" role="img" aria-label="A rising line representing stronger reply momentum" preserveAspectRatio="none">
            <defs><linearGradient id="story-chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#52b788" stopOpacity=".3" /><stop offset="100%" stopColor="#52b788" stopOpacity="0" /></linearGradient></defs>
            <path className="story-chart-area" d="M0 128 C32 121 39 105 70 111 S110 115 131 86 S167 94 189 69 S223 77 242 45 S276 50 300 14 L300 145 L0 145 Z" />
            <motion.path d="M0 128 C32 121 39 105 70 111 S110 115 131 86 S167 94 189 69 S223 77 242 45 S276 50 300 14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" pathLength="1" initial={{ pathLength: 1 }} animate={{ pathLength: 1 }} transition={{ duration: reduceMotion ? 0 : 1.45, delay: reduceMotion ? 0 : 0.3, ease: "easeInOut" }} />
            {[0, 70, 131, 189, 242, 300].map((x, index) => <circle key={x} cx={x} cy={[128, 111, 86, 69, 45, 14][index]} r="3" className="story-chart-dot" />)}
          </svg>
          <span className="story-chart-caption"><span /> {periods[timeframe]} · illustrative trend, not a promised result</span>
        </div>
      </div>
    </motion.article>
  );
}

function CountUp({ target, active, reduceMotion, precision = 0 }: { target: number; active: boolean; reduceMotion: boolean; precision?: number }) {
  const count = useMotionValue(0);
  const [displayValue, setDisplayValue] = useState(target);
  useMotionValueEvent(count, "change", (value) => setDisplayValue(Number(value.toFixed(precision))));

  useEffect(() => {
    if (!active) {
      count.set(0);
      return;
    }
    if (reduceMotion) {
      count.set(target);
      return;
    }
    const controls = animate(count, target, { duration: reduceMotion ? 0 : 0.9, ease: "easeOut" });
    return () => controls.stop();
  }, [active, count, precision, reduceMotion, target]);

  return <>{(!active || reduceMotion ? target : displayValue).toFixed(precision)}</>;
}

function WorkflowSection({ reduceMotion }: { reduceMotion: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const yFirst = useTransform(scrollYProgress, [0, 1], [reduceMotion ? 0 : 18, reduceMotion ? 0 : -14]);
  const ySecond = useTransform(scrollYProgress, [0, 1], [reduceMotion ? 0 : 30, reduceMotion ? 0 : -20]);
  const yThird = useTransform(scrollYProgress, [0, 1], [reduceMotion ? 0 : 42, reduceMotion ? 0 : -26]);
  const yValues = [yFirst, ySecond, yThird];

  return (
    <section ref={ref} id="how-it-works" className="story-workflow-section" aria-labelledby="story-workflow-heading">
      <div className="story-section-heading story-workflow-heading">
        <p className="story-section-eyebrow">A HUMAN WAY TO BUILD YOUR NEXT CONNECTION</p>
        <h2 id="story-workflow-heading" className="story-connections-heading"><span className="story-heading-envelope"><Mail size={21} aria-hidden="true" /></span><span id="connections">Connections</span><CyclingWord reduceMotion={reduceMotion} /></h2>
        <p>Thoughtful outreach, without the guesswork or the blast.</p>
      </div>
      <div className="story-workflow-grid">
        {workflow.map((step, index) => (
          <motion.article
            className={`story-workflow-card story-workflow-card-${index + 1}`}
            key={step.number}
            style={{ y: yValues[index] }}
            initial={{ opacity: 1 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: reduceMotion ? 0 : 0.5, delay: reduceMotion ? 0 : index * 0.13 }}
          >
            <div className="story-workflow-top"><span className="story-step-number">{step.number}</span><WorkflowArt type={step.icon} /></div>
            <span className="story-workflow-badge"><CalendarDays size={13} aria-hidden="true" />{step.badge}</span>
            <span className="story-step-line" />
            <h3>{step.title}</h3>
            <p>{step.description}</p>
            <span className="story-step-index">STEP {step.number} <ArrowRight size={13} /></span>
          </motion.article>
        ))}
      </div>
    </section>
  );
}

function CyclingWord({ reduceMotion }: { reduceMotion: boolean }) {
  const words = ["warmpath", "your story", "shared signals"];
  const [activeWord, setActiveWord] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = window.setInterval(() => setActiveWord((index) => (index + 1) % words.length), 2400);
    return () => window.clearInterval(timer);
  }, [reduceMotion, words.length]);

  return (
    <span className="story-cycling-pill" aria-label={words[activeWord]}>
      <motion.span key={words[activeWord]} initial={{ opacity: 0, y: reduceMotion ? 0 : 7 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : .25 }} aria-hidden="true">{words[activeWord]}</motion.span>
    </span>
  );
}

function MetricRows({ reduceMotion }: { reduceMotion: boolean }) {
  const metrics = [
    { icon: <BriefcaseBusiness size={24} aria-hidden="true" />, target: 20, suffix: "K", prefix: "+", tag: "Target Roles", tagClass: "story-metric-tag-tilt", description: "Explore a broad set of professional paths and people relevant to your next step." },
    { icon: <Heart size={24} aria-hidden="true" />, target: 3.4, suffix: "X", prefix: "", precision: 1, tag: "Higher Reply Rate", tagClass: "story-metric-tag-rose", description: "A sample comparison that illustrates the promise of relevance over volume." },
    { icon: <Zap size={24} fill="currentColor" aria-hidden="true" />, target: 10, suffix: "h", prefix: "+", tag: "Saved Weekly", tagClass: "story-metric-tag-tilt-reverse", description: "Spend less time finding the right words and more time building real conversations." },
  ];

  return (
    <div className="story-metrics-section" aria-label="Illustrative WarmPath benefits">
      {metrics.map((metric, index) => <MetricRow key={metric.tag} {...metric} index={index} reduceMotion={reduceMotion} />)}
      <p className="story-metric-disclaimer">Illustrative sample figures, not independently verified results or a guarantee of outcomes.</p>
    </div>
  );
}

function MetricRow({ icon, target, suffix, prefix, precision = 0, tag, tagClass, description, index, reduceMotion }: {
  icon: React.ReactNode;
  target: number;
  suffix: string;
  prefix: string;
  precision?: number;
  tag: string;
  tagClass: string;
  description: string;
  index: number;
  reduceMotion: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, amount: .15 });
  const iconClass = index === 0 ? "story-metric-icon-amber" : index === 1 ? "story-metric-icon-rose" : "story-metric-icon-green";

  return (
    <motion.article ref={ref} className="story-metric-row" initial={{ opacity: 1, x: 0 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: reduceMotion ? 0 : .55, delay: reduceMotion ? 0 : index * .1 }}>
      <span className={`story-metric-icon ${iconClass}`}>{icon}</span>
      <span className="story-metric-number">{prefix}<CountUp target={target} active={inView} reduceMotion={reduceMotion} precision={precision} />{suffix}</span>
      <span className={`story-metric-tag ${tagClass}`}>{tag}</span>
      <span className="story-metric-description">{description}</span>
    </motion.article>
  );
}

function FaqAccordion({ reduceMotion }: { reduceMotion: boolean }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="story-faq-list">
      {faqs.map((faq, index) => {
        const isOpen = openIndex === index;
        const answerId = `story-faq-answer-${index}`;
        return (
          <div className="story-faq-item" key={faq.question}>
            <button type="button" className="story-faq-question" aria-expanded={isOpen} aria-controls={answerId} onClick={() => setOpenIndex(isOpen ? null : index)}>
              <span>{faq.question}</span>
              <motion.span animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: reduceMotion ? 0 : .18 }}><ChevronDown size={18} aria-hidden="true" /></motion.span>
            </button>
            <motion.div id={answerId} className="story-faq-answer" initial={false} animate={{ height: isOpen ? "auto" : 0, opacity: isOpen ? 1 : 0 }} transition={{ duration: reduceMotion ? 0 : .22 }} aria-hidden={!isOpen}>
              <p>{faq.answer}</p>
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}

function ResumeArt() {
  return (
    <svg viewBox="0 0 160 190" role="presentation" aria-hidden="true">
      <defs>
        <linearGradient id="resume-paper" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#fffdf7" /><stop offset="1" stopColor="#f3ead8" /></linearGradient>
        <linearGradient id="resume-shadow" x1="0" x2="1"><stop stopColor="#744d27" stopOpacity=".22" /><stop offset="1" stopColor="#744d27" stopOpacity=".02" /></linearGradient>
      </defs>
      <rect x="27" y="17" width="108" height="155" rx="13" fill="url(#resume-shadow)" transform="rotate(7 80 94)" />
      <rect x="22" y="12" width="108" height="155" rx="13" fill="url(#resume-paper)" stroke="#e8dcc5" />
      <circle cx="48" cy="43" r="13" fill="#d5b77c" />
      <path d="M42 43h12M48 37v12" stroke="#fff9e9" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="70" y="33" width="42" height="5" rx="2.5" fill="#455449" />
      <rect x="70" y="43" width="31" height="4" rx="2" fill="#b4b5a6" />
      <rect x="35" y="68" width="74" height="4" rx="2" fill="#657469" />
      <rect x="35" y="79" width="81" height="3" rx="1.5" fill="#d0d0c4" />
      <rect x="35" y="88" width="69" height="3" rx="1.5" fill="#d0d0c4" />
      <rect x="35" y="108" width="38" height="5" rx="2.5" fill="#7b8b73" />
      <rect x="35" y="120" width="81" height="3" rx="1.5" fill="#d0d0c4" />
      <rect x="35" y="129" width="70" height="3" rx="1.5" fill="#d0d0c4" />
      <rect x="35" y="144" width="50" height="3" rx="1.5" fill="#d0d0c4" />
    </svg>
  );
}

function ConnectionArt() {
  const id = useId().replace(/:/g, "");

  return (
    <svg viewBox="0 0 300 170" role="presentation" aria-hidden="true">
      <defs>
        <radialGradient id={`node-glow-${id}`}><stop stopColor="#fff" stopOpacity=".8" /><stop offset="1" stopColor="#52b788" stopOpacity="0" /></radialGradient>
        <linearGradient id={`node-line-${id}`}><stop stopColor="#2d6a4f" stopOpacity=".18" /><stop offset=".5" stopColor="#2d6a4f" stopOpacity=".85" /><stop offset="1" stopColor="#2d6a4f" stopOpacity=".2" /></linearGradient>
      </defs>
      <path d="M42 118 105 62l69 60 74-82M42 118l132 4 74-82M105 62l143 36" fill="none" stroke={`url(#node-line-${id})`} strokeWidth="2" strokeDasharray="5 5" />
      <circle cx="42" cy="118" r="18" fill={`url(#node-glow-${id})`} /><circle cx="42" cy="118" r="7" fill="#1b4332" /><circle cx="42" cy="118" r="3" fill="#e6f4e9" />
      <circle cx="105" cy="62" r="18" fill={`url(#node-glow-${id})`} /><circle cx="105" cy="62" r="7" fill="#52b788" /><circle cx="105" cy="62" r="3" fill="#effff1" />
      <circle cx="174" cy="122" r="22" fill={`url(#node-glow-${id})`} /><circle cx="174" cy="122" r="10" fill="#1b4332" /><circle cx="174" cy="122" r="4" fill="#e6f4e9" />
      <circle cx="248" cy="40" r="18" fill={`url(#node-glow-${id})`} /><circle cx="248" cy="40" r="7" fill="#2d6a4f" /><circle cx="248" cy="40" r="3" fill="#effff1" />
      <circle cx="248" cy="98" r="14" fill={`url(#node-glow-${id})`} /><circle cx="248" cy="98" r="5" fill="#9c7652" />
      <circle cx="105" cy="62" r="28" fill="none" stroke="#fff" strokeOpacity=".5" />
    </svg>
  );
}

function WorkflowArt({ type }: { type: (typeof workflow)[number]["icon"] }) {
  if (type === "resume") {
    return <svg viewBox="0 0 90 90" aria-hidden="true"><defs><linearGradient id="wf-paper" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#fff" /><stop offset="1" stopColor="#e9f2e7" /></linearGradient></defs><path d="M29 15h25l16 16v43H29z" fill="#a8c9ae" transform="translate(3 4)" /><path d="M29 15h25l16 16v43H29z" fill="url(#wf-paper)" stroke="#c9d8c8" strokeWidth="2" /><path d="M54 15v17h16" fill="#d8e6d5" stroke="#c9d8c8" strokeWidth="2" /><circle cx="41" cy="47" r="7" fill="#d6b77b" /><path d="M36 58h25M36 65h21" stroke="#85a18a" strokeWidth="3" strokeLinecap="round" /></svg>;
  }
  if (type === "signals") {
    return <svg viewBox="0 0 90 90" aria-hidden="true"><path d="m18 59 22-30 20 24 13-27M18 59l42-6 13-27" fill="none" stroke="#93b99b" strokeWidth="3" strokeDasharray="4 4" /><circle cx="18" cy="59" r="8" fill="#d2ad64" stroke="#fff4d8" strokeWidth="4" /><circle cx="40" cy="29" r="9" fill="#52b788" stroke="#e6f7eb" strokeWidth="4" /><circle cx="60" cy="53" r="12" fill="#1b4332" stroke="#b6dfbd" strokeWidth="4" /><circle cx="73" cy="26" r="7" fill="#7fae88" stroke="#e6f7eb" strokeWidth="4" /></svg>;
  }
  return <svg viewBox="0 0 90 90" aria-hidden="true"><defs><linearGradient id="wf-envelope" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#b5ddbe" /><stop offset="1" stopColor="#4e956b" /></linearGradient></defs><rect x="15" y="26" width="60" height="42" rx="10" fill="#1b4332" transform="translate(0 4)" /><rect x="15" y="22" width="60" height="42" rx="10" fill="url(#wf-envelope)" stroke="#d8f1dc" strokeWidth="2" /><path d="m18 27 27 20 27-20" fill="none" stroke="#eaf7ec" strokeWidth="3" strokeLinejoin="round" /><path d="M59 20c0-7 10-7 10 0 0 5-10 11-10 11s-10-6-10-11c0-7 10-7 10 0" fill="#df9d74" stroke="#fff0e2" strokeWidth="1.5" /></svg>;
}