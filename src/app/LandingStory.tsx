"use client";

import Link from "next/link";
import { motion, useInView, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useId, useRef } from "react";
import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronDown,
  Heart,
  Mail,
  Network,
  Quote,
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
    { name: "Maya Shah", initials: "MS", role: "Talent Partner", company: "Atlassian", match: "94%", signal: "BIT Sindri · Product", outcome: "Replied in 3h" },
    { name: "Arjun Nair", initials: "AN", role: "CTO", company: "Postman", match: "91%", signal: "Next.js · Bengaluru", outcome: "Coffee chat booked" },
    { name: "Priya Menon", initials: "PM", role: "Founder", company: "Fintech builder", match: "89%", signal: "Fintech · Alumni", outcome: "Replied in 3h" },
    { name: "Kabir Desai", initials: "KD", role: "VP Engineering", company: "Razorpay", match: "92%", signal: "Product · Bengaluru", outcome: "Coffee chat booked" },
  ],
  [
    { name: "Neha Iyer", initials: "NI", role: "Tech Recruiter", company: "Stripe", match: "88%", signal: "Fintech · Shared skills", outcome: "Replied in 3h" },
    { name: "Rohan Das", initials: "RD", role: "Founder", company: "Northstar Labs", match: "90%", signal: "Alumni · Product", outcome: "Coffee chat booked" },
    { name: "Anika Rao", initials: "AR", role: "VP Product", company: "Freshworks", match: "93%", signal: "Bengaluru · SaaS", outcome: "Replied in 3h" },
    { name: "Dev Malhotra", initials: "DM", role: "CTO", company: "Builder network", match: "86%", signal: "Next.js · Builder", outcome: "Coffee chat booked" },
  ],
];

const exampleFeedback = [
  {
    quote: "The alumni overlap gave me a natural first line. I shaped it in the Writing Studio, and got a thoughtful reply that afternoon.",
    name: "Ananya R.",
    role: "Product Manager",
  },
  {
    quote: "The match showed me why we had something in common. I edited the draft until it sounded like me, and the conversation turned into a call.",
    name: "Kabir M.",
    role: "Software Engineer",
  },
  {
    quote: "I stopped staring at a blank email. A shared skill became my opener—and a VP replied with a time to talk.",
    name: "Sana K.",
    role: "Fintech Founder",
  },
];

const workflow = [
  {
    number: "01",
    title: "Upload Your Story",
    description: "Share a resume and a little context. WarmPath turns your experience into an editable map of the things that make you, you.",
    icon: "resume",
  },
  {
    number: "02",
    title: "Match Shared Signals",
    description: "Find people connected by real overlap—schools, cities, skills, communities, and the industries you care about.",
    icon: "signals",
  },
  {
    number: "03",
    title: "Review, Send & Track",
    description: "Approve every personal note, send from your own Gmail, then keep the relationship moving from reply to coffee chat.",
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
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start center", "end start"],
  });
  const cardRotateX = useTransform(scrollYProgress, [0, 0.72], [8, 0]);
  const cardRotateY = useTransform(scrollYProgress, [0, 0.72], [-6, 0]);
  const cardRotateZ = useTransform(scrollYProgress, [0, 0.72], [-1.4, 0]);
  const cardScale = useTransform(scrollYProgress, [0, 0.72], [0.91, 1.04]);
  const cardY = useTransform(scrollYProgress, [0, 0.72], [22, -15]);
  const amberRotate = useTransform(scrollYProgress, [0, 1], [-2, 0]);
  const amberY = useTransform(scrollYProgress, [0, 1], [12, 0]);
  const amberScale = useTransform(scrollYProgress, [0, 1], [0.98, 1]);
  const mintRotate = useTransform(scrollYProgress, [0, 1], [2, 0]);
  const mintY = useTransform(scrollYProgress, [0, 1], [24, 0]);
  const mintScale = useTransform(scrollYProgress, [0, 1], [0.96, 1]);

  return (
    <main className="landing-story">
      <section ref={heroRef} className="story-hero" aria-labelledby="story-hero-heading">
        <div className="story-hero-sticky">
          <div className="story-hero-copy">
            <p className="story-eyebrow"><span /> A little less cold. A lot more human.</p>
            <h1 id="story-hero-heading">Turn your resume into <span>warm conversations.</span></h1>
            <p className="story-hero-subtitle">Find the people who share your world, write a note that sounds like you, and turn a first hello into a real conversation.</p>
            <div className="story-hero-actions">
              <LandingCta placement="hero" />
              <a href="#how-it-works" className="story-secondary-cta">See how it works <ArrowDown size={16} aria-hidden="true" /></a>
            </div>
            <p className="story-privacy-note"><ShieldCheck size={14} aria-hidden="true" /> Private to your account · You approve every draft</p>
          </div>

          <div className="story-deck-wrap" role="group" aria-label="From resume to a warm introduction">
            <motion.div
              className="story-deck-card story-deck-amber"
              style={{ rotateZ: reduceMotion ? -2 : amberRotate, y: reduceMotion ? 12 : amberY, scale: reduceMotion ? 0.98 : amberScale }}
              aria-hidden="true"
            >
              <div className="story-layer-label"><span>01</span> YOUR STORY</div>
              <div className="story-resume-art"><ResumeArt /></div>
              <div className="story-layer-lines"><i /><i /><i /></div>
              <span className="story-layer-chip">Resume.pdf</span>
            </motion.div>
            <motion.div
              className="story-deck-card story-deck-mint"
              style={{ rotateZ: reduceMotion ? 2 : mintRotate, y: reduceMotion ? 24 : mintY, scale: reduceMotion ? 0.96 : mintScale }}
              aria-hidden="true"
            >
              <div className="story-layer-label"><span>02</span> SHARED SIGNALS</div>
              <ConnectionArt />
              <span className="story-layer-chip">A meaningful overlap</span>
            </motion.div>
            <motion.article
              className="story-deck-card story-deck-forest"
              style={{
                rotateX: reduceMotion ? 0 : cardRotateX,
                rotateY: reduceMotion ? 0 : cardRotateY,
                rotateZ: reduceMotion ? 0 : cardRotateZ,
                scale: reduceMotion ? 1 : cardScale,
                y: reduceMotion ? 0 : cardY,
              }}
              aria-label="WarmPath turns shared experience into a thoughtful introduction"
            >
              <div className="story-forest-grain" aria-hidden="true" />
              <div className="story-front-topline">
                <span className="story-wordmark"><span>W</span> WARMPATH / YOUR NEXT INTRO</span>
                <span className="story-live-label"><i /> A better kind of outreach</span>
              </div>
              <div className="story-front-content">
                <div className="story-front-copy">
                  <p className="story-card-kicker"><Sparkles size={13} /> THE POWER OF SHARED CONTEXT</p>
                  <h2>Start with the overlap.<br />Let connection do the rest.</h2>
                  <p>Turn the details in your story into a natural reason to reach out—and a note worth replying to.</p>
                  <div className="story-front-proof"><span><Check size={13} /> Thoughtful, not templated</span><span><Check size={13} /> Always human-approved</span></div>
                </div>
                <div className="story-front-art" aria-hidden="true">
                  <div className="story-match-orbit"><ConnectionArt /></div>
                  <div className="story-match-card">
                    <div className="story-match-avatar">PN</div>
                    <div><strong>Priya Nair</strong><span>VP Engineering · Razorpay</span></div>
                    <span className="story-match-score">92%</span>
                    <div className="story-match-signals"><span>Fintech</span><span>Builder mindset</span></div>
                  </div>
                  <div className="story-letter-card">
                    <span className="story-letter-icon"><Mail size={15} /></span>
                    <span><b>A note with a reason</b><small>“I noticed we both started in fintech…”</small></span>
                    <Heart size={15} className="story-letter-heart" />
                  </div>
                </div>
              </div>
              <div className="story-front-footer"><span><span className="story-footer-dot" /> A warm introduction, from your story</span><span>WARMTH, NOT VOLUME <ArrowRight size={13} /></span></div>
            </motion.article>
            <div className="story-deck-shadow" aria-hidden="true" />
          </div>
          <span className="story-scroll-cue"><span /> Scroll to unfold the story</span>
        </div>
      </section>

      <section className="story-insights-section" aria-labelledby="story-insights-heading">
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

      <RecruiterMarquee />

      <WorkflowSection reduceMotion={reduceMotion} />

      <MetricRows reduceMotion={reduceMotion} />

      <TestimonialsSection />

      <section className="story-faq-section" aria-labelledby="story-faq-heading">
        <div className="story-faq-intro">
          <p className="story-section-eyebrow">GOOD QUESTIONS, CLEAR ANSWERS</p>
          <h2 id="story-faq-heading">Before you say hello.</h2>
          <p>A few details about your story, your inbox, and what WarmPath does with both.</p>
        </div>
        <div className="story-faq-list">
          {faqs.map((faq, index) => (
            <details className="story-faq-item" key={faq.question} open={index === 0}>
              <summary>{faq.question}<ChevronDown size={18} aria-hidden="true" /></summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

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
    </main>
  );
}

function RecruiterMarquee() {
  return (
    <section className="story-recruiter-section" aria-labelledby="story-recruiter-heading">
      <div className="story-recruiter-inner">
        <div className="story-section-heading">
          <p className="story-section-eyebrow">A GLIMPSE OF YOUR NEXT CONNECTION</p>
          <h2 id="story-recruiter-heading">People worth reaching out to.</h2>
          <p>Illustrative match cards show how shared signals can make a first hello feel more natural.</p>
        </div>
        <div className="story-marquee-rows">
          {recruiterRows.map((row, rowIndex) => (
            <div className="story-marquee-viewport" key={rowIndex}>
              <div className={`story-marquee-track ${rowIndex === 0 ? "animate-marquee-left" : "animate-marquee-right"}`}>
                {[false, true].map((duplicate) => (
                  <div className="story-marquee-group" aria-hidden={duplicate || undefined} key={duplicate ? "duplicate" : "original"}>
                    {row.map((contact) => (
                      <article className="story-recruiter-card" key={contact.name}>
                        <div className="story-recruiter-top">
                          <span className="story-recruiter-avatar" aria-hidden="true">{contact.initials}</span>
                          <span className="story-recruiter-identity"><strong>{contact.name}</strong><span>{contact.role} · {contact.company}</span></span>
                          <span className="story-recruiter-match">{contact.match}</span>
                        </div>
                        <div className="story-recruiter-pills"><span>{contact.signal}</span><span>{contact.outcome}</span></div>
                        <span className="story-recruiter-sample">SAMPLE MATCH</span>
                      </article>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function TestimonialsSection() {
  return (
    <section className="story-testimonials-section" aria-labelledby="story-testimonials-heading">
      <div className="story-section-heading">
        <p className="story-section-eyebrow">ILLUSTRATIVE USER STORIES</p>
        <h2 id="story-testimonials-heading">A better first note can open a door.</h2>
        <p>Example scenarios—not verified testimonials—show how shared signals and thoughtful editing can lead to real replies.</p>
      </div>
      <div className="story-testimonials-grid">
        {exampleFeedback.map((feedback) => (
          <article className="story-testimonial-card" key={feedback.name}>
            <Quote className="story-testimonial-quote-icon" size={22} aria-hidden="true" />
            <blockquote>{feedback.quote}</blockquote>
            <div className="story-testimonial-author">
              <span className="story-testimonial-avatar" aria-hidden="true">{feedback.name.split(" ").map((part) => part[0]).join("")}</span>
              <span><strong>{feedback.name}</strong><small>{feedback.role} · Example persona</small></span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function SignalCloud({ reduceMotion }: { reduceMotion: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.35 });

  return (
    <motion.article ref={ref} className="story-bento-card story-signal-card" initial={{ opacity: 0, y: reduceMotion ? 0 : 24 }} animate={inView ? { opacity: 1, y: 0 } : undefined} transition={{ duration: reduceMotion ? 0 : 0.55 }}>
      <div className="story-card-heading"><span className="story-icon-tile"><Network size={20} /></span><span className="story-card-overline">THE SHARED THREAD</span></div>
      <h3>Shared Signal Matching</h3>
      <p>Little points of overlap. A much more natural place to begin.</p>
      <div className="story-signal-cloud" aria-label="Example shared signals">
        {signals.map((signal, index) => (
          <motion.span
            className={`story-signal-pill story-signal-pill-${index % 3}`}
            key={signal}
            initial={{ opacity: 0, y: reduceMotion ? 0 : 16 }}
            animate={inView ? { opacity: 1, y: reduceMotion ? 0 : [0, -5, 0] } : undefined}
            transition={reduceMotion ? { duration: 0 } : { opacity: { delay: index * 0.08, duration: 0.35 }, y: { delay: index * 0.08, duration: 3.2 + (index % 3) * 0.5, repeat: Infinity, ease: "easeInOut" } }}
          >
            {signal === "BIT Sindri" && <span className="story-pill-hash">#</span>}{signal}
          </motion.span>
        ))}
        <span className="story-cloud-connector story-cloud-connector-one" aria-hidden="true" />
        <span className="story-cloud-connector story-cloud-connector-two" aria-hidden="true" />
      </div>
      <div className="story-signal-foot"><UsersRound size={15} /><span>Context that makes your first line feel personal.</span><ArrowRight size={15} /></div>
    </motion.article>
  );
}

function ReplyMomentum({ reduceMotion }: { reduceMotion: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.45 });

  return (
    <motion.article ref={ref} className="story-bento-card story-momentum-card" initial={{ opacity: 0, y: reduceMotion ? 0 : 24 }} animate={inView ? { opacity: 1, y: 0 } : undefined} transition={{ duration: reduceMotion ? 0 : 0.55, delay: reduceMotion ? 0 : 0.12 }}>
      <div className="story-card-heading"><span className="story-icon-tile story-icon-tile-lime"><TrendingUp size={20} /></span><span className="story-card-overline">MEANINGFUL OUTREACH</span></div>
      <h3>Higher Reply Momentum</h3>
      <p>Specific context beats another message in someone’s inbox.</p>
      <div className="story-momentum-visual">
        <div className="story-kpi-stack">
          <div className="story-kpi-tile"><span className="story-kpi-icon"><TrendingUp size={16} /></span><strong>+3.4x</strong><small>Reply Rate</small></div>
          <div className="story-kpi-tile"><span className="story-kpi-icon story-kpi-icon-safe"><BadgeCheck size={16} /></span><strong>0</strong><small>Spam Triggers</small></div>
        </div>
        <div className="story-chart-wrap" aria-label="Illustrative upward reply trend">
          <div className="story-chart-axis"><span>MORE HUMAN</span><span>MORE REPLIES</span></div>
          <svg viewBox="0 0 300 145" role="img" aria-label="A rising line representing stronger reply momentum" preserveAspectRatio="none">
            <defs><linearGradient id="story-chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#52b788" stopOpacity=".3" /><stop offset="100%" stopColor="#52b788" stopOpacity="0" /></linearGradient></defs>
            <path className="story-chart-area" d="M0 128 C32 121 39 105 70 111 S110 115 131 86 S167 94 189 69 S223 77 242 45 S276 50 300 14 L300 145 L0 145 Z" />
            <motion.path d="M0 128 C32 121 39 105 70 111 S110 115 131 86 S167 94 189 69 S223 77 242 45 S276 50 300 14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" pathLength="1" initial={{ pathLength: 0 }} animate={{ pathLength: inView ? 1 : 0 }} transition={{ duration: reduceMotion ? 0 : 1.45, delay: reduceMotion ? 0 : 0.3, ease: "easeInOut" }} />
            {[0, 70, 131, 189, 242, 300].map((x, index) => <circle key={x} cx={x} cy={[128, 111, 86, 69, 45, 14][index]} r="3" className="story-chart-dot" />)}
          </svg>
          <span className="story-chart-caption"><span /> With shared context, the conversation has somewhere to start.</span>
        </div>
      </div>
    </motion.article>
  );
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
        <p className="story-section-eyebrow">THE WARM PATH, IN THREE STEPS</p>
        <h2 id="story-workflow-heading">From your story to a<br className="hidden sm:block" /> conversation worth having.</h2>
        <p>Thoughtful outreach, without the guesswork or the blast.</p>
      </div>
      <div className="story-workflow-grid">
        {workflow.map((step, index) => (
          <motion.article
            className={`story-workflow-card story-workflow-card-${index + 1}`}
            key={step.number}
            style={{ y: yValues[index] }}
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: reduceMotion ? 0 : 0.5, delay: reduceMotion ? 0 : index * 0.13 }}
          >
            <div className="story-workflow-top"><span className="story-step-number">{step.number}</span><WorkflowArt type={step.icon} /></div>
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

function MetricRows({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <section className="story-metrics-section" aria-label="WarmPath benefits">
      <motion.article className="story-metric-row" initial={{ opacity: 0, x: reduceMotion ? 0 : -22 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.45 }} transition={{ duration: reduceMotion ? 0 : 0.55 }}>
        <span className="story-metric-icon story-metric-icon-amber"><Zap size={24} fill="currentColor" /></span>
        <span className="story-metric-number">+10h</span>
        <span className="story-metric-tag story-metric-tag-tilt">Saved Weekly</span>
        <span className="story-metric-description">More time for real conversations, less time finding the right words and people.</span>
      </motion.article>
      <motion.article className="story-metric-row" initial={{ opacity: 0, x: reduceMotion ? 0 : 22 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.45 }} transition={{ duration: reduceMotion ? 0 : 0.55, delay: reduceMotion ? 0 : 0.1 }}>
        <span className="story-metric-icon story-metric-icon-green"><Network size={24} /></span>
        <span className="story-metric-number">92%</span>
        <span className="story-metric-tag story-metric-tag-tilt-reverse">Signal Match</span>
        <span className="story-metric-description">A clearer reason to reach out, grounded in the things you genuinely share.</span>
      </motion.article>
      <p className="story-metric-disclaimer">Illustrative product metrics, not a guarantee of outcomes.</p>
    </section>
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