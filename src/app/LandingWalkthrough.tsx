"use client";

import { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  Check,
  FileText,
  Mail,
  Pause,
  Play,
  Sparkles,
  UsersRound,
} from "lucide-react";

const chapters = ["Upload Story", "Warm Matches", "Review & Send", "Track & Book"];
const chapterDuration = 4000;
const sampleDraft =
  "Hi Priya, I noticed we share an interest in fintech and building with Next.js. I’m exploring how teams make payment experiences reliable as products grow, and I’d value your perspective on the trade-offs encountered at Razorpay. If you have 15 minutes next week, would you be open to a short coffee chat? I’m happy to work around your schedule, and no worries if now isn’t a good time.";
const sampleDraftWordCount = sampleDraft.trim().split(/\s+/).length;

export function LandingWalkthrough() {
  const [activeChapter, setActiveChapter] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const elapsedRef = useRef(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const frame = window.requestAnimationFrame(() => setIsPlaying(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!isPlaying) return;

    let frame = 0;
    let previousFrameTime = performance.now();
    const advance = (frameTime: number) => {
      const nextElapsed = elapsedRef.current + frameTime - previousFrameTime;
      previousFrameTime = frameTime;
      if (nextElapsed >= chapterDuration) {
        elapsedRef.current = 0;
        setElapsed(0);
        setActiveChapter((current) => (current + 1) % chapters.length);
      } else {
        elapsedRef.current = nextElapsed;
        setElapsed(nextElapsed);
      }

      frame = window.requestAnimationFrame(advance);
    };

    frame = window.requestAnimationFrame(advance);

    return () => window.cancelAnimationFrame(frame);
  }, [isPlaying]);

  function selectChapter(index: number) {
    elapsedRef.current = 0;
    setElapsed(0);
    setActiveChapter(index);
    setIsPlaying(false);
  }

  function togglePlayback() {
    setIsPlaying((current) => !current);
  }

  return (
    <div className="walkthrough-player" role="region" aria-label="Interactive WarmPath product walkthrough">
      <div className="walkthrough-frame">
        <div className="walkthrough-window-bar">
          <div className="walkthrough-window-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <p>warmpath.app <span>·</span> Product walkthrough</p>
          <button
            type="button"
            className="walkthrough-play-button"
            onClick={togglePlayback}
            aria-label={isPlaying ? "Pause walkthrough" : "Play walkthrough"}
          >
            {isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
            <span>{isPlaying ? "Pause" : "Play"}</span>
          </button>
        </div>

        <div
          className="walkthrough-progress-track"
          role="progressbar"
          aria-label="Chapter progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round((elapsed / chapterDuration) * 100)}
        >
          <span style={{ transform: `scaleX(${elapsed / chapterDuration})` }} />
        </div>

        <div className="walkthrough-chapters" role="tablist" aria-label="Walkthrough chapters">
          {chapters.map((chapter, index) => (
            <button
              key={chapter}
              id={`walkthrough-tab-${index}`}
              type="button"
              role="tab"
              aria-selected={activeChapter === index}
              aria-controls={`walkthrough-panel-${index}`}
              className={`walkthrough-chapter${activeChapter === index ? " is-active" : ""}`}
              onClick={() => selectChapter(index)}
            >
              <span>{index + 1}.</span> {chapter}
            </button>
          ))}
        </div>

        <div className="walkthrough-stage">
          <section
            id="walkthrough-panel-0"
            role="tabpanel"
            aria-labelledby="walkthrough-tab-0"
            aria-hidden={activeChapter !== 0}
            className={`walkthrough-scene walkthrough-upload-scene${activeChapter === 0 ? " is-active" : ""}`}
          >
            <div className="walkthrough-scene-copy">
              <span className="walkthrough-scene-kicker">YOUR STORY, UNDERSTOOD</span>
              <h3>Start with what makes you, you.</h3>
              <p>WarmPath turns your resume into the signals that matter.</p>
            </div>
            <div className="walkthrough-resume-card">
              <span className="walkthrough-file-icon"><FileText size={22} /></span>
              <span className="walkthrough-file-copy"><strong>resume.pdf</strong><small>PDF document · 1.8 MB</small></span>
              <span className="walkthrough-scan-status"><Check size={14} /> Scanned</span>
              <span className="walkthrough-scan-line" />
            </div>
            <div className="walkthrough-trait-pills" aria-label="Extracted traits">
              <span><b>School</b> BIT Sindri</span>
              <span><b>City</b> Bengaluru</span>
              <span><b>Skills</b> Next.js · Payments</span>
            </div>
          </section>

          <section
            id="walkthrough-panel-1"
            role="tabpanel"
            aria-labelledby="walkthrough-tab-1"
            aria-hidden={activeChapter !== 1}
            className={`walkthrough-scene walkthrough-match-scene${activeChapter === 1 ? " is-active" : ""}`}
          >
            <div className="walkthrough-scene-copy">
              <span className="walkthrough-scene-kicker">A WARMER WAY IN</span>
              <h3>Find the overlap that opens a door.</h3>
              <p>Shared context turns a list of names into a reason to connect.</p>
            </div>
            <div className="walkthrough-contact-card">
              <div className="walkthrough-monogram">PN</div>
              <div className="walkthrough-contact-copy">
                <strong>Priya Nair</strong>
                <span>VP Engineering <i>at</i> Razorpay</span>
                <small><UsersRound size={13} /> 2 shared signals</small>
              </div>
              <div className="walkthrough-warmth-ring" role="img" aria-label="92 percent warm match">
                <svg viewBox="0 0 48 48" aria-hidden="true">
                  <circle className="walkthrough-ring-track" cx="24" cy="24" r="19" />
                  <circle className="walkthrough-ring-fill" cx="24" cy="24" r="19" pathLength="100" />
                </svg>
                <span className="tabular-nums">92<small>%</small></span>
              </div>
            </div>
            <div className="walkthrough-bridge-pill"><Sparkles size={14} /> You <span>→</span> Fintech + Next.js <span>→</span> Priya</div>
          </section>

          <section
            id="walkthrough-panel-2"
            role="tabpanel"
            aria-labelledby="walkthrough-tab-2"
            aria-hidden={activeChapter !== 2}
            className={`walkthrough-scene walkthrough-draft-scene${activeChapter === 2 ? " is-active" : ""}`}
          >
            <div className="walkthrough-scene-copy">
              <span className="walkthrough-scene-kicker">YOU STAY IN CONTROL</span>
              <h3>A thoughtful note, ready for your review.</h3>
              <p>Personalized from shared context. You edit and approve every word.</p>
            </div>
            <div className="walkthrough-email-card">
              <div className="walkthrough-email-heading"><span><Mail size={15} /> New message</span><small>To: Priya Nair</small></div>
              <div className="walkthrough-email-subject"><b>Subject</b> A fellow fintech builder</div>
              {activeChapter === 2 && <TypewriterDraft />}
              <div className="walkthrough-email-footer">
                <div className="walkthrough-confidence-ring" role="img" aria-label="Outreach confidence 94 percent">
                  <svg viewBox="0 0 38 38" aria-hidden="true">
                    <circle className="walkthrough-ring-track" cx="19" cy="19" r="15" />
                    <circle className="walkthrough-confidence-fill" cx="19" cy="19" r="15" pathLength="100" />
                  </svg>
                  <span className="tabular-nums">94</span>
                </div>
                <span className="walkthrough-confidence-copy"><strong className="tabular-nums">{sampleDraftWordCount} words</strong><small className="tabular-nums">0 spam triggers</small></span>
                <span className="walkthrough-sent-badge"><Check size={13} /> Sent via Gmail</span>
              </div>
            </div>
          </section>

          <section
            id="walkthrough-panel-3"
            role="tabpanel"
            aria-labelledby="walkthrough-tab-3"
            aria-hidden={activeChapter !== 3}
            className={`walkthrough-scene walkthrough-journey-scene${activeChapter === 3 ? " is-active" : ""}`}
          >
            <div className="walkthrough-scene-copy">
              <span className="walkthrough-scene-kicker">GOOD CONVERSATIONS GO SOMEWHERE</span>
              <h3>One note can lead to a real connection.</h3>
              <p>Keep track of every next step, from the first send to coffee.</p>
            </div>
            <div className="walkthrough-journey-track" aria-label="Sent, replied, and coffee chat booked">
              <span className="walkthrough-journey-line" />
              {[
                { title: "Sent", detail: "Gmail", icon: Mail },
                { title: "Replied", detail: "3 hours later", icon: Check },
                { title: "Coffee chat", detail: "Thursday · 10:30", icon: CalendarDays },
                { title: "Booked", detail: "Calendar invite", icon: CalendarDays },
              ].map(({ title, detail, icon: Icon }, index) => (
                <div className="walkthrough-journey-node" key={title}>
                  <span className="walkthrough-journey-icon"><Icon size={16} /></span>
                  <strong>{title}</strong>
                  <small>{detail}</small>
                  {index === 3 && <span className="walkthrough-calendar-badge"><Check size={12} /> Invite added</span>}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
      <p className="walkthrough-caption">A four-step look at turning your story into a warm conversation.</p>
    </div>
  );
}

function TypewriterDraft() {
  const [typedCharacters, setTypedCharacters] = useState(0);

  useEffect(() => {
    let typed = 0;
    const timer = window.setInterval(() => {
      typed = Math.min(typed + 3, sampleDraft.length);
      setTypedCharacters(typed);
      if (typed === sampleDraft.length) window.clearInterval(timer);
    }, 18);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <p className="walkthrough-email-body" aria-label="Personalized email draft preview">
      {sampleDraft.slice(0, typedCharacters)}<span className="walkthrough-caret" aria-hidden="true" />
    </p>
  );
}