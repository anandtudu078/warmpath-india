"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { BriefcaseBusiness, Check, Code2, ExternalLink, Heart, MapPin, School, Sparkles, X } from "lucide-react";
import type { RankedContact } from "@/lib/contact-matching";
import { getContactMonogram } from "@/lib/contact-preview";

type ContactProfileDrawerProps = {
  contact: RankedContact | null;
  isGenerating: boolean;
  canGenerateDraft: boolean;
  error: string;
  onClose: () => void;
  onGenerateDraft: (contact: RankedContact) => void;
};

export function ContactProfileDrawer({
  contact,
  isGenerating,
  canGenerateDraft,
  error,
  onClose,
  onGenerateDraft,
}: ContactProfileDrawerProps) {
  const drawerRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!contact) return;

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab" || !drawerRef.current) return;

      const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (!first || !last) {
        event.preventDefault();
        drawerRef.current.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus();
    };
  }, [contact]);

  if (!contact) return null;

  const expertise = [
    { label: "Skills", values: contact.skills, icon: Code2 },
    { label: "Interests", values: contact.interests, icon: Heart },
    { label: "Tags & communities", values: contact.tags, icon: Check },
  ].filter((group) => group.values.length > 0);

  const background = [
    contact.role || contact.company
      ? `Role and organization: ${[contact.role, contact.company].filter(Boolean).join(" at ")}.`
      : null,
    contact.school ? `Education listed: ${contact.school}.` : null,
    contact.industry ? `Industry: ${contact.industry}.` : null,
    contact.bio?.trim() ? contact.bio.trim() : null,
    expertise.length > 0
      ? `Profile tags include ${[...contact.skills, ...contact.interests, ...contact.tags].join(", ")}.`
      : null,
  ].filter((item): item is string => Boolean(item));

  return createPortal(
    <div
      className="contact-profile-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-describedby="contact-profile-summary"
        aria-labelledby="contact-profile-title"
        aria-modal="true"
        className="contact-profile-drawer"
        ref={drawerRef}
        role="dialog"
        tabIndex={-1}
      >
        <header className="contact-profile-header">
          <div>
            <p className="contact-profile-eyebrow">Connection profile</p>
            <p className="contact-profile-heading-hint">A closer look at the person behind the match</p>
          </div>
          <button
            aria-label="Close contact profile"
            className="contact-profile-close"
            onClick={onClose}
            ref={closeButtonRef}
            type="button"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        <div className="contact-profile-content">
          <div className="contact-profile-identity">
            <span className="contact-profile-avatar" aria-hidden="true">{getContactMonogram(contact.name)}</span>
            <div className="contact-profile-identity-copy">
              <h2 id="contact-profile-title">{contact.name}</h2>
              <p>{[contact.role, contact.company].filter(Boolean).join(" · ") || "Role and company not provided"}</p>
              <span className="contact-profile-score tabular-nums">{contact.score}% warmth match</span>
            </div>
          </div>

          <section aria-labelledby="contact-profile-details-title" className="contact-profile-section">
            <h3 id="contact-profile-details-title">Background at a glance</h3>
            <div className="contact-profile-details">
              {contact.location && <ProfileDetail icon={MapPin} label="Location" value={contact.location} />}
              {contact.school && <ProfileDetail icon={School} label="Education" value={contact.school} />}
              {contact.industry && <ProfileDetail icon={BriefcaseBusiness} label="Industry" value={contact.industry} />}
              <ProfileDetail icon={BriefcaseBusiness} label="Email" value={contact.email || "Not included in this local directory profile"} />
            </div>
          </section>

          <section aria-labelledby="contact-profile-experience-title" className="contact-profile-section">
            <h3 id="contact-profile-experience-title">Experience &amp; Background</h3>
            <p id="contact-profile-summary" className="contact-profile-summary">
              {background.length > 0
                ? `Based on the details provided: ${background.join(" ")}`
                : "No detailed experience or background has been added for this contact yet."}
            </p>
            {expertise.length > 0 && (
              <div className="contact-profile-expertise">
                {expertise.map(({ label, values, icon: Icon }) => (
                  <div className="contact-profile-tag-group" key={label}>
                    <h4><Icon size={14} aria-hidden="true" />{label}</h4>
                    <div className="contact-profile-tags">
                      {values.map((value) => <span key={value}>{value}</span>)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="contact-profile-match-title" className="contact-profile-section">
            <div className="contact-profile-match-heading">
              <h3 id="contact-profile-match-title">Why You Match</h3>
              <span>{contact.badges.length} shared signal{contact.badges.length === 1 ? "" : "s"}</span>
            </div>
            {contact.badges.length > 0 ? (
              <ul className="contact-profile-signals">
                {contact.badges.map((badge) => (
                  <li key={badge}><Check size={15} aria-hidden="true" />{badge}</li>
                ))}
              </ul>
            ) : (
              <p className="contact-profile-summary">No direct overlap has been confirmed from the profiles yet. You can still introduce yourself without claiming a shared connection.</p>
            )}
          </section>

          {contact.proofMatches.length > 0 && (
            <section aria-labelledby="contact-profile-proof-title" className="contact-profile-section">
              <h3 id="contact-profile-proof-title">Proof-of-Work fit</h3>
              <p className="contact-profile-summary">These public repositories share signals with the company, role, tags, or profile notes shown above.</p>
              <ul className="mt-3 space-y-3">
                {contact.proofMatches.map(({ artifact, signals }) => (
                  <li key={artifact.url} className="proof-artifact-card rounded-2xl p-4">
                    <a href={artifact.url} target="_blank" rel="noreferrer" className="proof-artifact-link inline-flex min-w-0 max-w-full break-all items-center gap-2 font-semibold underline-offset-2 hover:underline">
                      {artifact.name}<ExternalLink size={14} aria-hidden="true" />
                    </a>
                    <p className="mt-1 text-sm leading-6 text-slate-700">{artifact.description || "Public GitHub repository"}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {artifact.language && <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-700">{artifact.language}</span>}
                      <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-700">{artifact.stars.toLocaleString("en-US")} stars</span>
                      {artifact.topics.map((topic) => <span key={topic} className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-700">{topic}</span>)}
                    </div>
                    <p className="mt-3 text-xs leading-5 text-violet-900"><span className="font-semibold">Shared proof signals:</span> {signals.join(", ")}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {error && <p className="contact-profile-error" role="alert">{error}</p>}
        </div>

        <footer className="contact-profile-footer">
          <button
            className="contact-profile-generate"
            disabled={isGenerating || !canGenerateDraft}
            onClick={() => onGenerateDraft(contact)}
            type="button"
          >
            <Sparkles size={16} aria-hidden="true" />
            {isGenerating ? "Generating draft…" : canGenerateDraft ? `Generate Draft for ${contact.name}` : "Drafting unavailable for this profile"}
          </button>
          <p>{canGenerateDraft ? "You’ll be able to review and edit the draft before sending." : "A saved profile and a database-backed contact with an email are required to create a draft."}</p>
        </footer>
      </section>
    </div>,
    document.body,
  );
}

function ProfileDetail({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof MapPin;
  label: string;
  value: string;
}) {
  return (
    <div className="contact-profile-detail">
      <Icon size={15} aria-hidden="true" />
      <div><span>{label}</span><p>{value}</p></div>
    </div>
  );
}