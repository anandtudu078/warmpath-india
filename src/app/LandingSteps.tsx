"use client";

import { useEffect, useRef } from "react";
import { FileText, MessagesSquare, UsersRound } from "lucide-react";

const steps = [
  {
    number: "1.",
    title: "Share Your Story",
    description: "Add your resume and a little context about the people and opportunities you hope to reach.",
    icon: FileText,
  },
  {
    number: "2.",
    title: "Ranked Warm Matches",
    description: "See decision-makers ranked by the schools, skills, places, and interests you have in common.",
    icon: UsersRound,
  },
  {
    number: "3.",
    title: "Review, Send & Track Replies",
    description: "Edit every grounded draft, send it from your own Gmail, then follow replies through to a meeting.",
    icon: MessagesSquare,
  },
];

export function LandingSteps() {
  const stepsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = stepsRef.current;
    if (!container) return;

    const cards = Array.from(container.querySelectorAll<HTMLElement>("[data-step-reveal]"));
    const revealAll = () => cards.forEach((card) => card.classList.add("is-visible"));

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      revealAll();
      return;
    }

    container.dataset.revealReady = "true";
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.18, rootMargin: "0px 0px -24px 0px" },
    );

    cards.forEach((card) => observer.observe(card));

    return () => {
      observer.disconnect();
      delete container.dataset.revealReady;
    };
  }, []);

  return (
    <div ref={stepsRef} className="landing-steps-grid">
      {steps.map(({ number, title, description, icon: Icon }) => (
        <article className="landing-step-card rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm" data-step-reveal key={number}>
          <div className="flex items-center justify-between">
            <span className="landing-step-number">{number}</span>
            <span className="landing-step-icon"><Icon size={20} aria-hidden="true" /></span>
          </div>
          <h3 className="mt-7 text-xl font-semibold text-slate-900">{title}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
        </article>
      ))}
    </div>
  );
}