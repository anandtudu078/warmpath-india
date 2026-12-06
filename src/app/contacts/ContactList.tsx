"use client";

import { useMemo, useRef, useState, type FormEvent, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Check, MapPin, Plus, Radar, School, Search, ShieldCheck, Sparkles, Upload, X } from "lucide-react";
import type { RankedContact } from "@/lib/contact-matching";
import { getContactMonogram } from "@/lib/contact-preview";
import { DISCOVERY_FOCUSES, DISCOVERY_REGIONS, matchesContactRegion, matchesContactRole, type ContactRegionFilter, type DiscoveryFocus, type DiscoveryRegion } from "@/lib/contact-region";
import { DEFAULT_EMAIL_TEMPLATE_SETTINGS, EMAIL_TEMPLATE_STORAGE_KEY, parseEmailTemplateSettings } from "@/lib/email-template";
import { ContactProfileDrawer } from "@/app/contacts/ContactProfileDrawer";

type DiscoveryCandidate = {
  email: string;
  pattern: string;
  confidence: number;
  mxValid: boolean;
  provider: string;
  signals: string[];
};

export function ContactList({ contacts, pendingReviewCount, defaultRegion }: { contacts: RankedContact[]; pendingReviewCount: number; defaultRegion: DiscoveryRegion }) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [discoveryRegion, setDiscoveryRegion] = useState<DiscoveryRegion>(defaultRegion);
  const [discoveryFocus, setDiscoveryFocus] = useState<DiscoveryFocus>("All");
  const [regionFilter, setRegionFilter] = useState<ContactRegionFilter>("All Regions");
  const [roleFilter, setRoleFilter] = useState<DiscoveryFocus>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [profileContact, setProfileContact] = useState<RankedContact | null>(null);
  const [busyAction, setBusyAction] = useState<"contact" | "csv" | "discover" | "auto-discover" | "drafts" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [discoveryCandidates, setDiscoveryCandidates] = useState<DiscoveryCandidate[]>([]);
  const [discoveryNotice, setDiscoveryNotice] = useState("");
  const addContactFormRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const isBusy = busyAction !== null;
  const strongMatches = contacts.filter((contact) => contact.score >= 40).length;
  const filteredContacts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return contacts.filter((contact) => {
      const searchableText = [
        contact.name,
        contact.company,
        contact.role,
        contact.location,
        contact.school,
        contact.industry ?? "",
        contact.email,
        ...contact.skills,
        ...contact.interests,
        ...contact.tags,
      ].join(" ").toLowerCase();
      return (!query || searchableText.includes(query))
        && matchesContactRegion(contact.location, regionFilter)
        && matchesContactRole(contact.role, roleFilter);
    });
  }, [contacts, regionFilter, roleFilter, searchQuery]);

  function toggleContact(contactId: string) {
    setSelectedIds((current) => {
      const next = new Set(current);

      if (next.has(contactId)) {
        next.delete(contactId);
      } else {
        next.add(contactId);
      }

      return next;
    });
  }

  async function saveContact(values: FormData) {
    setError("");
    setMessage("");
    setBusyAction("contact");

    try {
      const response = await fetch("/api/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.get("name"),
          email: values.get("email"),
          role: values.get("role"),
          company: values.get("company"),
          location: values.get("location"),
          school: values.get("school"),
          interests: values.get("interests"),
          tags: values.get("tags"),
          skills: values.get("skills"),
          industry: values.get("industry"),
        }),
      });
      const result = await response.json() as { error?: string };

      if (!response.ok) {
        setError(result.error ?? "The contact could not be saved.");
        return;
      }

      setIsAddOpen(false);
      setMessage("Contact added to your private connections.");
      addContactFormRef.current?.reset();
      setDiscoveryCandidates([]);
      setDiscoveryNotice("");
      router.refresh();
    } catch {
      setError("A network issue interrupted saving this contact.");
    } finally {
      setBusyAction(null);
    }
  }

  async function addContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await saveContact(new FormData(event.currentTarget));
  }

  async function discoverEmail() {
    const form = addContactFormRef.current;
    if (!form) return;

    const values = new FormData(form);
    setError("");
    setDiscoveryCandidates([]);
    setDiscoveryNotice("");
    setBusyAction("discover");

    try {
      const response = await fetch("/api/contacts/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: values.get("discoverFirstName"),
          lastName: values.get("discoverLastName"),
          domain: values.get("discoverDomain"),
          role: values.get("role"),
          company: values.get("company"),
        }),
      });
      const result = await response.json() as {
        candidates?: DiscoveryCandidate[];
        notice?: string;
        error?: string;
      };

      if (!response.ok) {
        setError(result.error ?? "Email patterns could not be discovered.");
        return;
      }

      setDiscoveryCandidates(result.candidates ?? []);
      setDiscoveryNotice(result.notice ?? "");
    } catch {
      setError("A network issue interrupted email discovery.");
    } finally {
      setBusyAction(null);
    }
  }

  async function autoDiscoverContacts() {
    setError("");
    setMessage("");
    setBusyAction("auto-discover");

    try {
      const response = await fetch("/api/contacts/auto-discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ region: discoveryRegion, focus: discoveryFocus }),
      });
      const result = await response.json() as { count?: number; message?: string; error?: string };

      if (!response.ok) {
        setError(result.error ?? "Live contact discovery could not be completed.");
        return;
      }

      setMessage(result.message ?? `Discovered ${result.count ?? 0} public contacts.`);
      setSelectedIds(new Set());
      router.refresh();
    } catch {
      setError("A network issue interrupted live contact discovery.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDiscoveredEmail(email: string) {
    const form = addContactFormRef.current;
    if (!form) return;

    const values = new FormData(form);
    const discoveredName = [values.get("discoverFirstName"), values.get("discoverLastName")]
      .filter((value): value is string => typeof value === "string" && Boolean(value.trim()))
      .join(" ");
    const name = String(values.get("name") ?? "").trim() || discoveredName;
    values.set("name", name);
    values.set("email", email);

    const nameField = form.elements.namedItem("name");
    const emailField = form.elements.namedItem("email");
    if (nameField instanceof HTMLInputElement) nameField.value = name;
    if (emailField instanceof HTMLInputElement) emailField.value = email;

    await saveContact(values);
  }

  async function importCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    setError("");
    setMessage("");
    setBusyAction("csv");
    const formData = new FormData();
    formData.set("file", file);

    try {
      const response = await fetch("/api/contacts", { method: "POST", body: formData });
      const result = await response.json() as {
        created?: number;
        duplicates?: number;
        invalidRows?: number[];
        error?: string;
      };

      if (!response.ok) {
        setError(result.error ?? "The CSV could not be imported.");
        return;
      }

      const skipped = (result.duplicates ?? 0) + (result.invalidRows?.length ?? 0);
      setMessage(`Imported ${result.created ?? 0} contact${result.created === 1 ? "" : "s"}${skipped ? `; skipped ${skipped} duplicate or invalid row${skipped === 1 ? "" : "s"}` : ""}.`);
      router.refresh();
    } catch {
      setError("A network issue interrupted the CSV import.");
    } finally {
      setBusyAction(null);
      event.target.value = "";
    }
  }

  async function generateDrafts(contactIds: string[] = [...selectedIds]) {
    setError("");
    setMessage("");
    setBusyAction("drafts");

    try {
      let emailTemplate = { ...DEFAULT_EMAIL_TEMPLATE_SETTINGS };

      try {
        const savedTemplate = window.localStorage.getItem(EMAIL_TEMPLATE_STORAGE_KEY);
        if (savedTemplate) {
          emailTemplate = parseEmailTemplateSettings(JSON.parse(savedTemplate));
        }
      } catch {
        emailTemplate = { ...DEFAULT_EMAIL_TEMPLATE_SETTINGS };
      }

      const response = await fetch("/api/drafts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contactIds, emailTemplate }),
      });
      const result = await response.json() as { error?: string };

      if (!response.ok) {
        setError(result.error ?? "Drafts could not be generated.");
        return;
      }

      router.push("/review");
    } catch {
      setError("A network issue interrupted draft generation.");
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <>
      <ContactProfileDrawer
        contact={profileContact}
        error={error}
        isGenerating={busyAction === "drafts"}
        onClose={() => setProfileContact(null)}
        onGenerateDraft={(contact) => { void generateDrafts([contact.id]); }}
      />
      <section className="mb-5 flex flex-col justify-between gap-4 rounded-3xl border border-emerald-100 bg-emerald-50/70 p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-emerald-900 shadow-sm"><Sparkles size={19} /></span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">Next best step</p>
            <h2 className="mt-1 text-lg font-semibold text-slate-950">
              {selectedIds.size > 0
                ? `${selectedIds.size} connection${selectedIds.size === 1 ? "" : "s"} selected — ready to make it personal.`
                : pendingReviewCount > 0
                  ? `${pendingReviewCount} draft${pendingReviewCount === 1 ? " is" : "s are"} ready for your review.`
                  : `${strongMatches} strong match${strongMatches === 1 ? "" : "es"} ready to explore.`}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {selectedIds.size > 0
                ? "Generate a first draft for each. You’ll be able to edit every word before sending."
                : pendingReviewCount > 0
                  ? "Review your generated drafts, then schedule or send when each one feels right."
                  : "Start with a shared thread, then choose who you’d like to reach out to."}
            </p>
          </div>
        </div>
        {selectedIds.size > 0 ? (
          <button type="button" onClick={() => { void generateDrafts(); }} disabled={isBusy} aria-busy={busyAction === "drafts"} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">
            <Sparkles size={15} />{busyAction === "drafts" ? "Writing…" : `Generate ${selectedIds.size} draft${selectedIds.size === 1 ? "" : "s"}`}
          </button>
        ) : pendingReviewCount > 0 ? (
          <Link href="/review" className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800">
            Review {pendingReviewCount} Draft{pendingReviewCount === 1 ? "" : "s"} <ArrowRight size={15} />
          </Link>
        ) : (
          <button type="button" onClick={() => document.getElementById("contact-list")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-emerald-800/20 bg-white px-5 text-sm font-semibold text-emerald-900 transition hover:border-emerald-800">
            Explore matches <ArrowRight size={15} />
          </button>
        )}
      </section>

      <div id="contact-list" className="mb-5 flex flex-wrap items-center justify-between gap-3 scroll-mt-24">
        <p className="max-w-3xl text-sm leading-6 text-slate-500">Sources include curated Indian startup discovery targets and public company/GitHub profiles; you can also add contacts or import your CSV. Your profile ranks shared signals but does not add people. Unused demo placeholders are hidden; contacts linked to existing drafts remain available.</p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600">
            Region
            <select aria-label="Discovery region" value={discoveryRegion} onChange={(event) => setDiscoveryRegion(event.target.value as DiscoveryRegion)} disabled={isBusy} className="max-w-20 bg-transparent text-xs font-semibold text-slate-800 outline-none">
              {DISCOVERY_REGIONS.map((region) => <option key={region} value={region}>{region}</option>)}
            </select>
          </label>
          <label className="flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600">
            Focus
            <select aria-label="Discovery focus" value={discoveryFocus} onChange={(event) => setDiscoveryFocus(event.target.value as DiscoveryFocus)} disabled={isBusy} className="max-w-36 bg-transparent text-xs font-semibold text-slate-800 outline-none">
              {DISCOVERY_FOCUSES.map((focus) => <option key={focus} value={focus}>{focus}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => setIsAddOpen(true)} disabled={isBusy} className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-emerald-700 hover:text-emerald-900 disabled:cursor-not-allowed disabled:opacity-50">
            <Plus size={16} /> Add contact
          </button>
          <label className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-emerald-700 hover:text-emerald-900 ${isBusy ? "pointer-events-none opacity-50" : ""}`}>
            <Upload size={15} /> {busyAction === "csv" ? "Importing…" : "Import CSV"}
            <input type="file" accept=".csv,text/csv" onChange={importCsv} disabled={isBusy} className="sr-only" aria-label="Import contacts from CSV" />
          </label>
          <button type="button" onClick={() => { void autoDiscoverContacts(); }} disabled={isBusy} aria-busy={busyAction === "auto-discover"} className="inline-flex h-10 items-center gap-2 rounded-full bg-emerald-900 px-4 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">
            <Radar size={15} /> {busyAction === "auto-discover" ? "Scanning sites & GitHub…" : "Auto-Discover Live Contacts"}
          </button>
          <p aria-live="polite" className="sr-only">{selectedIds.size} selected for outreach</p>
        </div>
      </div>

      {busyAction === "auto-discover" && (
        <p role="status" aria-live="polite" className="contact-auto-discover-status mb-4 px-4 py-3 text-sm font-medium">
          Scanning company sites &amp; GitHub for public professional contacts…
        </p>
      )}

      {(message || error) && (
        <p role={error ? "alert" : "status"} className={`mb-4 rounded-2xl px-4 py-3 text-sm ${error ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-900"}`}>
          {error || message}
        </p>
      )}

      <section className="mb-5 rounded-3xl border border-slate-200 bg-white p-4 sm:p-5" aria-label="Search and filter contacts">
        <label className="relative block">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search by name, company, startup, or skill..."
            aria-label="Search contacts by name, company, startup, or skill"
            className="h-12 w-full rounded-2xl border border-slate-200 bg-transparent pl-11 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/5"
          />
        </label>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
          <FilterPills
            label="Region"
            options={["All Regions", "India", "Global"]}
            selected={regionFilter}
            onSelect={(value) => setRegionFilter(value as ContactRegionFilter)}
          />
          <FilterPills
            label="Role"
            options={[...DISCOVERY_FOCUSES]}
            selected={roleFilter}
            onSelect={(value) => setRoleFilter(value as DiscoveryFocus)}
          />
          <p className="ml-auto text-xs text-slate-500" aria-live="polite">Showing {filteredContacts.length} of {contacts.length}</p>
        </div>
      </section>

      {isAddOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setIsAddOpen(false);
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="add-contact-title" className="add-contact-dialog my-6 w-full max-w-2xl rounded-3xl p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">Your connections</p>
                <h2 id="add-contact-title" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Add a contact</h2>
                <p className="mt-2 text-sm text-slate-500">Contacts you add are private to your account.</p>
              </div>
              <button type="button" onClick={() => setIsAddOpen(false)} aria-label="Close add contact form" className="grid h-9 w-9 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><X size={18} /></button>
            </div>
            <form ref={addContactFormRef} onSubmit={addContact} className="mt-6 grid gap-4 sm:grid-cols-2">
              <section className="contact-discovery-panel sm:col-span-2" aria-labelledby="discover-email-title">
                <div className="flex items-start gap-3">
                  <span className="contact-discovery-icon" aria-hidden="true"><Search size={17} /></span>
                  <div className="min-w-0 flex-1">
                    <h3 id="discover-email-title" className="text-sm font-semibold">Find &amp; verify email</h3>
                    <p className="mt-1 text-xs leading-relaxed">Check domain mail records, public company pages, and Gravatar profile signals. These signals do not guarantee delivery.</p>
                  </div>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <DiscoveryField label="First name" name="discoverFirstName" placeholder="Priya" />
                  <DiscoveryField label="Last name" name="discoverLastName" placeholder="Nair" />
                  <DiscoveryField label="Company domain" name="discoverDomain" placeholder="company.com" />
                </div>
                <button type="button" onClick={() => { void discoverEmail(); }} disabled={isBusy} aria-busy={busyAction === "discover"} className="mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-emerald-900 px-4 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">
                  <Search size={14} /> {busyAction === "discover" ? "Checking public signals…" : "Discover email"}
                </button>
                {discoveryCandidates.length > 0 && (
                  <div className="contact-discovery-results mt-4" aria-live="polite">
                    {discoveryCandidates.map((candidate) => (
                      <article key={candidate.email} className="contact-discovery-result">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <strong className="min-w-0 break-all text-sm">{candidate.email}</strong>
                          <span className="contact-discovery-badge">{candidate.confidence}% confidence</span>
                          <span className={`contact-discovery-badge ${candidate.mxValid ? "is-positive" : "is-muted"}`}>
                            {candidate.mxValid ? "MX valid" : "No MX"}
                          </span>
                          {candidate.provider !== "Unknown" && <span className="contact-discovery-badge">{candidate.provider}</span>}
                        </div>
                        <p className="mt-2 text-xs leading-relaxed">{candidate.signals.join(" · ")}</p>
                        <button type="button" onClick={() => { void handleDiscoveredEmail(candidate.email); }} disabled={isBusy} className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full border border-emerald-800/20 px-3 text-xs font-semibold text-emerald-900 transition hover:border-emerald-800 disabled:opacity-50">
                          <ShieldCheck size={14} /> {busyAction === "contact" ? "Saving…" : "Use this email"}
                        </button>
                      </article>
                    ))}
                    {discoveryNotice && <p className="mt-3 text-[11px] leading-relaxed">{discoveryNotice}</p>}
                  </div>
                )}
              </section>
              <ContactField label="Name" name="name" required />
              <ContactField label="Email" name="email" type="email" required />
              <ContactField label="Role" name="role" />
              <ContactField label="Company" name="company" />
              <ContactField label="Location" name="location" />
              <ContactField label="School" name="school" />
              <ContactField label="Interests" name="interests" placeholder="fintech, climate" />
              <ContactField label="Skills" name="skills" placeholder="Python, financial modeling" />
              <ContactField label="Industry" name="industry" placeholder="Fintech" />
              <ContactField label="Tags" name="tags" placeholder="alumni, founders" />
              {error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:col-span-2">{error}</p>}
              <div className="flex justify-end gap-3 sm:col-span-2">
                <button type="button" onClick={() => setIsAddOpen(false)} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700">Cancel</button>
                <button type="submit" disabled={isBusy} aria-busy={busyAction === "contact"} className="rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busyAction === "contact" ? "Saving…" : "Save contact"}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {contacts.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="font-semibold text-slate-900">No contacts are available yet.</p>
          <p className="mt-2 text-sm text-slate-500">Add a contact or import your CSV to start finding warm connections.</p>
        </section>
      ) : filteredContacts.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="font-semibold text-slate-900">No connections match these filters.</p>
          <p className="mt-2 text-sm text-slate-500">Try another region or role, or search for a different company or skill.</p>
        </section>
      ) : <div className="space-y-3">
        {filteredContacts.map((contact, index) => {
          const isSelected = selectedIds.has(contact.id);
          const isMxPattern = contact.source?.includes("MX Pattern") ?? false;
          const hasGithubSource = contact.source?.includes("GitHub") || contact.source?.includes("AUTO_GITHUB");
          const hasWebsiteSource = contact.source?.includes("Website") || contact.source?.includes("AUTO_COMPANY");
          const discoverySource = isMxPattern
            ? "MX Pattern (Verified Domain)"
            : hasGithubSource
              ? hasWebsiteSource ? "Company site + GitHub" : "GitHub public profile"
              : hasWebsiteSource ? "Company site" : null;

          return (
            <article
              key={contact.id}
              className={`rounded-3xl border bg-white p-5 transition sm:p-6 ${
                isSelected ? "border-emerald-700 ring-2 ring-emerald-900/5" : "border-slate-200"
              }`}
            >
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <div className="flex min-w-0 items-start gap-4 sm:flex-1">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleContact(contact.id)}
                    aria-label={`Select ${contact.name} for outreach`}
                    className="mt-1 h-5 w-5 shrink-0 accent-emerald-900"
                  />
                  <span className="contact-monogram" aria-hidden="true">
                    {getContactMonogram(contact.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <button
                        aria-haspopup="dialog"
                        className="text-left text-lg font-semibold tracking-tight text-slate-950 decoration-emerald-700 underline-offset-4 hover:text-emerald-900 hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-emerald-700 focus-visible:outline-offset-2"
                        onClick={() => setProfileContact(contact)}
                        type="button"
                      >
                        {contact.name}
                      </button>
                      <span className="contact-company-pill" title={contact.company}>
                        <Building2 size={12} aria-hidden="true" /><span className="truncate">{contact.company}</span>
                      </span>
                      {discoverySource && (
                        <span className="contact-origin-badge px-2.5 py-1 text-[10px] font-semibold">
                          {discoverySource}{contact.mxValid ? isMxPattern ? " · domain MX only" : " · MX valid" : " · MX unverified"}
                        </span>
                      )}
                      {index === 0 && contact.score > 0 && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-amber-950">
                          Best fit
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{contact.role}</p>
                    <p className="mt-1 truncate text-sm text-slate-400">{contact.email}</p>
                    <button
                      aria-haspopup="dialog"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 underline-offset-4 hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-emerald-700 focus-visible:outline-offset-2"
                      onClick={() => setProfileContact(contact)}
                      type="button"
                    >
                      View Profile <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3 pl-9 sm:pl-0">
                  <WarmthRing score={contact.score} />
                  <span className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${contact.email.toLowerCase().endsWith("@example.com") ? "bg-amber-100 text-amber-950" : "bg-emerald-50 text-emerald-900"}`}>
                    {contact.email.toLowerCase().endsWith("@example.com") ? "Demo Contact (@example.com)" : isMxPattern ? "Pattern guess · verify first" : "Ready to Send"}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2 pl-9 sm:pl-[3.75rem]">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
                  <MapPin size={13} /> {contact.location}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
                  <School size={13} /> {contact.school}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 pl-9 sm:pl-[3.75rem]">
                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-900">
                  <span>You</span><ArrowRight size={12} aria-hidden="true" />
                  <span className="max-w-40 truncate">{contact.badges[0]?.split(" · ")[1] ?? "A shared thread"}</span>
                  <ArrowRight size={12} aria-hidden="true" /><span>Contact</span>
                </span>
              </div>

              {contact.badges.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2 pl-9 sm:pl-[3.75rem]">
                  {contact.badges.map((badge) => (
                    <span key={badge} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900">
                      <Check size={12} /> {badge}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-3 pl-9 text-xs text-slate-400 sm:pl-[3.75rem]">No direct overlap found yet—still worth exploring.</p>
              )}
            </article>
          );
        })}
      </div>}
    </>
  );
}

function WarmthRing({ score }: { score: number }) {
  const radius = 18;
  const circumference = 2 * Math.PI * radius;

  return (
    <span className="relative grid h-12 w-12 shrink-0 place-items-center" title={`Warmth score: ${score} out of 100`}>
      <svg viewBox="0 0 44 44" className="absolute inset-0 h-full w-full -rotate-90" role="img" aria-label={`Warmth score ${score} out of 100`}>
        <circle cx="22" cy="22" r={radius} fill="none" stroke="currentColor" strokeWidth="3" className="text-emerald-100" />
        <circle cx="22" cy="22" r={radius} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - score / 100)} className="text-emerald-800 transition-all" />
      </svg>
      <span className="tabular-nums text-xs font-bold text-emerald-950" aria-hidden="true">{score}</span>
    </span>
  );
}

function DiscoveryField({ label, name, placeholder }: { label: string; name: string; placeholder: string }) {
  return (
    <label className="contact-discovery-field">
      {label}
      <input
        name={name}
        type="text"
        maxLength={name === "discoverDomain" ? 253 : 100}
        autoComplete="off"
        placeholder={placeholder}
      />
    </label>
  );
}

function ContactField({
  label,
  name,
  required = false,
  type = "text",
  placeholder,
}: {
  label: string;
  name: string;
  required?: boolean;
  type?: string;
  placeholder?: string;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}{required && <span className="text-rose-700"> *</span>}
      <input
        name={name}
        type={type}
        required={required}
        maxLength={name === "email" ? 254 : name === "name" ? 160 : 200}
        placeholder={placeholder}
        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/5"
      />
    </label>
  );
}

function FilterPills({
  label,
  options,
  selected,
  onSelect,
}: {
  label: string;
  options: string[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`${label} filters`}>
      <span className="mr-1 text-xs font-semibold text-slate-500">{label}</span>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={selected === option}
          onClick={() => onSelect(option)}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${selected === option ? "bg-emerald-900 text-white" : "border border-slate-200 bg-white text-slate-600 hover:border-emerald-700 hover:text-emerald-900"}`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}