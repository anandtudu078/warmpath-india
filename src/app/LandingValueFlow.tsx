import { ArrowRight, Check, FileText, Mail, Sparkles } from "lucide-react";

const marqueeTop = [
  { bridge: "Alumni", hook: "Saw we both studied at BIT Sindri—what has your journey into fintech been like?", outcome: "Replied" },
  { bridge: "Same City", hook: "I’m also building in Bengaluru and would value your perspective on growing an early team.", outcome: "Meeting Booked" },
  { bridge: "Matching Stack", hook: "Noticed your work with Next.js; I’m exploring similar product challenges in my own projects.", outcome: "Zero Spam Triggers" },
  { bridge: "Shared Industry", hook: "Your experience in payments stood out—I’m learning more about the fintech ecosystem too.", outcome: "Replied" },
];

const marqueeBottom = [
  { bridge: "Shared Industry", hook: "I’m interested in climate finance as well—your path into the space caught my attention.", outcome: "Meeting Booked" },
  { bridge: "Alumni", hook: "We share an alumni connection; I’d love to hear what you learned moving into product leadership.", outcome: "Zero Spam Triggers" },
  { bridge: "Same City", hook: "I’m based in Mumbai too and would appreciate a brief chat about your career in investing.", outcome: "Replied" },
  { bridge: "Matching Stack", hook: "I’ve been working with TypeScript too, and your approach to building reliable products resonated.", outcome: "Meeting Booked" },
];

export function LandingValueFlow() {
  return (
    <div className="landing-flow-wrap">
      <div className="landing-flow-glow landing-flow-glow-one" aria-hidden="true" />
      <div className="landing-flow-glow landing-flow-glow-two" aria-hidden="true" />
      <section className="landing-flow-panel" aria-label="How WarmPath turns your background into a warm introduction">
        <div className="landing-flow-heading">
          <span className="landing-flow-heading-icon"><Sparkles size={16} aria-hidden="true" /></span>
          <div>
            <p>From your story to a real conversation</p>
            <span>One thoughtful path, with you in control</span>
          </div>
          <span className="landing-flow-example">Illustrative example</span>
        </div>

        <div className="landing-flow-nodes">
          <svg className="landing-flow-connectors" viewBox="0 0 1000 220" preserveAspectRatio="none" aria-hidden="true">
            <path className="landing-flow-path-base" d="M 125 110 C 245 110, 255 110, 375 110 S 505 110, 625 110 S 755 110, 875 110" />
            <path className="landing-flow-path-glow" d="M 125 110 C 245 110, 255 110, 375 110 S 505 110, 625 110 S 755 110, 875 110" />
          </svg>

          <article className="landing-flow-node landing-flow-resume">
            <div className="landing-node-topline">
              <span className="landing-node-icon landing-node-icon-document"><FileText size={17} aria-hidden="true" /></span>
              <span className="landing-node-step">01 · YOUR STORY</span>
            </div>
            <h2>Your Resume.pdf</h2>
            <p className="landing-node-caption">A few useful threads, found</p>
            <div className="landing-trait-list">
              <span>School · BIT Sindri <Check size={11} aria-hidden="true" /></span>
              <span>City · Bengaluru <Check size={11} aria-hidden="true" /></span>
              <span>Skills · Next.js <Check size={11} aria-hidden="true" /></span>
            </div>
          </article>

          <article className="landing-flow-node landing-flow-match">
            <div className="landing-node-topline">
              <span className="landing-node-icon landing-node-icon-match"><Sparkles size={17} aria-hidden="true" /></span>
              <span className="landing-node-step">02 · MATCH</span>
              <span className="landing-match-score">92% warm match</span>
            </div>
            <h2>Priya Nair</h2>
            <p className="landing-match-role">VP Engineering <span>@</span> Razorpay</p>
            <div className="landing-shared-line"><span className="landing-shared-dot" />Shared: Fintech + Next.js</div>
          </article>

          <article className="landing-flow-node landing-flow-outcome">
            <div className="landing-node-topline">
              <span className="landing-node-icon landing-node-icon-outcome"><Mail size={17} aria-hidden="true" /></span>
              <span className="landing-node-step">03 · THE OUTCOME</span>
            </div>
            <div className="landing-outcome-title"><Check size={15} aria-hidden="true" /> Replied in 3h</div>
            <p className="landing-booked-label">Coffee chat booked</p>
            <blockquote>“Thanks for reaching out—happy to chat over coffee next week!”</blockquote>
          </article>
        </div>

        <div className="landing-flow-caption"><span>You choose the people.</span><ArrowRight size={13} aria-hidden="true" /><span>You approve every message.</span></div>
      </section>
    </div>
  );
}

export function OutreachMarquee() {
  return (
    <section className="landing-marquee-section mt-20" aria-labelledby="examples-heading">
      <div className="mb-6 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-800">Small shared threads. Better first notes.</p>
        <h2 id="examples-heading" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">Real-world ways to start warm</h2>
      </div>
      <div className="landing-marquee-rows" aria-label="Examples of personalized outreach">
        <MarqueeRow reverse={false} cards={marqueeTop} />
        <MarqueeRow reverse cards={marqueeBottom} />
      </div>
    </section>
  );
}

function MarqueeRow({ cards, reverse }: { cards: typeof marqueeTop; reverse: boolean }) {
  return (
    <div className="landing-marquee-viewport">
      <div className={`landing-marquee-track${reverse ? " landing-marquee-track-reverse" : ""}`}>
        {[0, 1].map((copy) => (
          <div className="landing-marquee-group" key={copy} aria-hidden={copy === 1}>
            {cards.map((card, index) => (
              <article className="landing-marquee-card" key={`${card.bridge}-${index}`}>
                <span className="landing-marquee-bridge">{card.bridge}</span>
                <p>{card.hook}</p>
                <span className="landing-marquee-outcome"><span aria-hidden="true">✓</span>{card.outcome}</span>
              </article>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}