import { LockKeyhole, MapPin, School } from "lucide-react";
import type { ContactPreviewCard } from "@/lib/contact-preview";

export function ContactPreviewMarquee({ rows }: { rows: readonly [ContactPreviewCard[], ContactPreviewCard[]] }) {
  return (
    <section className="contact-preview-section mt-8" aria-labelledby="contact-preview-title">
      <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">A glimpse of the network</p>
          <h2 id="contact-preview-title" className="mt-1 text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">
            Meet the people your story could connect with.
          </h2>
        </div>
        <p className="text-xs text-slate-500">Fictional demo contacts · example emails are masked</p>
      </div>
      <div className="contact-preview-rows" aria-label="Recruiters, founders, technology leaders, and directors in the demo network">
        <PreviewRow contacts={rows[0]} />
        <PreviewRow contacts={rows[1]} reverse />
      </div>
    </section>
  );
}

function PreviewRow({ contacts, reverse = false }: { contacts: ContactPreviewCard[]; reverse?: boolean }) {
  if (contacts.length === 0) {
    return null;
  }

  return (
    <div className="contact-preview-viewport">
      <div className={`contact-preview-track${reverse ? " contact-preview-track-reverse" : ""}`}>
        {[0, 1].map((copy) => (
          <div className="contact-preview-group" key={copy} aria-hidden={copy === 1}>
            {contacts.map((contact) => (
              <article className="contact-preview-card" key={`${copy}-${contact.name}`}>
                <div className="contact-preview-heading">
                  <span className="contact-preview-avatar" aria-hidden="true">{contact.initials}</span>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-slate-950">{contact.name}</h3>
                    <span className="contact-preview-role-pill" title={`${contact.role} at ${contact.company}`}>
                      <span className="truncate">{contact.role}</span><span aria-hidden="true">·</span><span className="truncate">{contact.company}</span>
                    </span>
                  </div>
                </div>

                <div className="contact-preview-facts">
                  <span><MapPin size={13} aria-hidden="true" />{contact.location}</span>
                  <span><School size={13} aria-hidden="true" />{contact.school}</span>
                </div>

                <div className="contact-preview-signals" aria-label="Sample shared signals">
                  {contact.signals.map((signal) => <span key={signal}>{signal}</span>)}
                </div>

                <div className="contact-preview-footer">
                  <span className="contact-preview-email"><LockKeyhole size={12} aria-hidden="true" />{contact.maskedEmail}</span>
                  <span className="contact-preview-unlock">Sign in to unlock &amp; draft</span>
                </div>
              </article>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}