"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { ArrowUpRight, BriefcaseBusiness, Code2, GraduationCap, MapPin, Sparkles } from "lucide-react";

const personas = [
  {
    id: "software-engineer",
    label: "Software Engineer",
    city: "Bengaluru",
    schools: ["BIT Sindri", "IIIT Hyderabad"],
    skills: ["Next.js", "TypeScript", "Cloud systems"],
    industries: ["Developer tools", "Fintech"],
    match: {
      initials: "PN",
      name: "Priya Nair",
      role: "VP Engineering",
      company: "Razorpay",
      score: "94%",
      hook: "I noticed our BIT Sindri connection and shared interest in building with Next.js—would you be open to a short chat?",
    },
  },
  {
    id: "fintech-builder",
    label: "Fintech Builder",
    city: "Mumbai",
    schools: ["IIT Bombay", "SPJIMR"],
    skills: ["Payments", "Product strategy", "Go-to-market"],
    industries: ["Fintech", "SaaS"],
    match: {
      initials: "KS",
      name: "Kavya Srinivasan",
      role: "Founder & CEO",
      company: "CRED",
      score: "92%",
      hook: "I saw we both studied at IIT Bombay and work around fintech; I’d love to hear how you think about product-led growth.",
    },
  },
  {
    id: "finance-mba",
    label: "Finance / MBA",
    city: "Delhi",
    schools: ["IIM Ahmedabad", "Delhi University"],
    skills: ["Valuation", "Corporate finance", "Market research"],
    industries: ["Venture capital", "Investment banking"],
    match: {
      initials: "AS",
      name: "Arjun Shah",
      role: "Investment Director",
      company: "Northstar Capital",
      score: "91%",
      hook: "Your IIM Ahmedabad background and interest in venture investing make a natural starting point to compare notes.",
    },
  },
] as const;

const traitGroups = [
  { key: "city", label: "City", icon: MapPin },
  { key: "schools", label: "Schools", icon: GraduationCap },
  { key: "skills", label: "Skills", icon: Code2 },
  { key: "industries", label: "Industries", icon: BriefcaseBusiness },
] as const;

export function OnboardingStoryPreview() {
  const [activeIndex, setActiveIndex] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const persona = personas[activeIndex];

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % personas.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + personas.length) % personas.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = personas.length - 1;
    else return;

    event.preventDefault();
    setActiveIndex(nextIndex);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <aside className="onboarding-preview-card" aria-labelledby="onboarding-preview-title">
      <div className="onboarding-preview-heading">
        <span className="onboarding-preview-icon"><Sparkles size={18} aria-hidden="true" /></span>
        <div>
          <p className="onboarding-preview-eyebrow">A sample, not your data</p>
          <h2 id="onboarding-preview-title">See what WarmPath extracts from a resume</h2>
        </div>
      </div>
      <p className="onboarding-preview-description">Choose a story to see how background signals can surface a thoughtful introduction.</p>

      <div className="onboarding-persona-tabs" role="tablist" aria-label="Sample resume personas">
        {personas.map((item, index) => (
          <button
            aria-controls="onboarding-persona-panel"
            aria-selected={activeIndex === index}
            className={`onboarding-persona-tab${activeIndex === index ? " is-active" : ""}`}
            id={`persona-tab-${item.id}`}
            key={item.id}
            onClick={() => setActiveIndex(index)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
            ref={(element) => { tabRefs.current[index] = element; }}
            role="tab"
            tabIndex={activeIndex === index ? 0 : -1}
            type="button"
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        aria-labelledby={`persona-tab-${persona.id}`}
        className="onboarding-persona-panel"
        id="onboarding-persona-panel"
        key={persona.id}
        role="tabpanel"
        tabIndex={0}
      >
        <div className="onboarding-trait-groups" aria-label="Example extracted resume traits">
          {traitGroups.map(({ key, label, icon: Icon }) => {
            const values = persona[key];
            return (
              <section className="onboarding-trait-group" key={key}>
                <h3><Icon size={14} aria-hidden="true" />{label}</h3>
                <div className="onboarding-trait-pills">
                  {Array.isArray(values)
                    ? values.map((value) => <span key={value}>{value}</span>)
                    : <span>{values}</span>}
                </div>
              </section>
            );
          })}
        </div>

        <div className="onboarding-result">
          <div className="onboarding-result-heading">
            <span>Resulting Top Match</span>
            <span className="onboarding-example-label">Illustrative</span>
          </div>
          <article className="onboarding-match-card">
            <div className="onboarding-match-topline">
              <span className="onboarding-match-avatar" aria-hidden="true">{persona.match.initials}</span>
              <div className="onboarding-match-identity">
                <h3>{persona.match.name}</h3>
                <p>{persona.match.role} <span aria-hidden="true">·</span> {persona.match.company}</p>
              </div>
              <span className="onboarding-match-score">{persona.match.score} match</span>
            </div>
            <p className="onboarding-match-hook"><ArrowUpRight size={14} aria-hidden="true" />{persona.match.hook}</p>
          </article>
          <p className="onboarding-preview-footnote">Sample profile and match for demonstration only. Your own matches are based on your saved profile.</p>
        </div>
      </div>
    </aside>
  );
}