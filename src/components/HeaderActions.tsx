"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { signOut, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Bell, ChevronRight, CircleHelp, LogOut, Mail, Settings, X } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AccountSettingsDialog } from "@/components/AccountSettingsDialog";
import {
  DEFAULT_EMAIL_TEMPLATE_SETTINGS,
  EMAIL_TEMPLATE_STORAGE_KEY,
  EMAIL_TEMPLATE_STYLES,
  EMAIL_TEMPLATE_VARIABLES,
  emailWordCount,
  parseEmailTemplateSettings,
  renderEmailTemplate,
  type EmailTemplateSettings,
  type EmailTemplateKind,
  type EmailTemplateStyle,
} from "@/lib/email-template";

const actionClassName = "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-700 hover:bg-emerald-50 hover:text-emerald-950 sm:h-10 sm:px-3";

const styleNames: Record<EmailTemplateStyle, string> = {
  COFFEE_CHAT: "Coffee Chat",
  REFERRAL_ASK: "Referral Ask",
  DIRECT_INTRO: "Direct Intro",
};

type HeaderNotification = {
  id: string;
  status: "REPLIED" | "MEETING_BOOKED";
  updatedAt: string;
  contact: { name: string; role: string; company: string };
};

type HeaderPopover = "profile" | "notifications";

export type TemplatePreviewContact = {
  id: string;
  name: string;
  role: string;
  company: string;
  email: string;
  matchReason: string;
  badges: string[];
};

const samplePreviewContact: TemplatePreviewContact = {
  id: "sample",
  name: "Priya Nair",
  role: "VP Engineering",
  company: "Razorpay",
  email: "",
  matchReason: "Shared signals: Fintech; Next.js.",
  badges: ["Industry · Fintech", "Skill · Next.js"],
};

export function HeaderActions({ templateContacts = [], senderName = "", senderEmail = "", displayName = "", unsentDraftCount = 0 }: {
  templateContacts?: TemplatePreviewContact[];
  senderName?: string;
  senderEmail?: string;
  displayName?: string;
  unsentDraftCount?: number;
} = {}) {
  const [popover, setPopover] = useState<HeaderPopover | null>(null);
  const [popoverPosition, setPopoverPosition] = useState<{ top: number; right: number } | null>(null);
  const [dialog, setDialog] = useState<"template" | "help" | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<EmailTemplateSettings>(DEFAULT_EMAIL_TEMPLATE_SETTINGS);
  const [activeTemplateKind, setActiveTemplateKind] = useState<EmailTemplateKind>(DEFAULT_EMAIL_TEMPLATE_SETTINGS.style);
  const [previewContactId, setPreviewContactId] = useState("");
  const [previewFollowUpStep, setPreviewFollowUpStep] = useState<2 | 3>(2);
  const [applyToExisting, setApplyToExisting] = useState(false);
  const [templateBusy, setTemplateBusy] = useState(false);
  const [templateError, setTemplateError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [notifications, setNotifications] = useState<HeaderNotification[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<Set<string>>(new Set());
  const [notificationUserId, setNotificationUserId] = useState("");
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationsError, setNotificationsError] = useState("");
  const [savedAccount, setSavedAccount] = useState<{ name: string; email: string } | null>(null);
  const router = useRouter();
  const { data: session, update } = useSession();
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const notificationButtonRef = useRef<HTMLButtonElement>(null);
  const settingsMenuRef = useRef<HTMLDivElement>(null);
  const notificationsMenuRef = useRef<HTMLDivElement>(null);
  const subjectEditorRef = useRef<HTMLInputElement>(null);
  const bodyEditorRef = useRef<HTMLTextAreaElement>(null);
  const activeEditorRef = useRef<"subject" | "body">("body");

  const handleAccountUpdated = useCallback(async (account: { name: string; email: string }) => {
    setSavedAccount(account);
    await update({ name: account.name });
  }, [update]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadNotifications() {
      try {
        const response = await fetch("/api/notifications", { signal: controller.signal });
        const result = await response.json() as {
          error?: string;
          userId?: string;
          notifications?: HeaderNotification[];
        };

        if (!response.ok || !result.userId || !result.notifications) {
          throw new Error(result.error ?? "Notifications could not be loaded.");
        }

        const storageKey = `warmpath.read-notifications.${result.userId}`;
        let savedIds: string[] = [];
        try {
          const saved = window.localStorage.getItem(storageKey);
          const parsed: unknown = saved ? JSON.parse(saved) : [];
          if (Array.isArray(parsed)) {
            savedIds = parsed.filter((id): id is string => typeof id === "string");
          }
        } catch {
          savedIds = [];
        }

        setNotifications(result.notifications);
        setNotificationUserId(result.userId);
        setReadNotificationIds(new Set(savedIds));
        setNotificationsError("");
      } catch (error) {
        if (!controller.signal.aborted) {
          setNotificationsError(error instanceof Error ? error.message : "Notifications could not be loaded.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setNotificationsLoading(false);
        }
      }
    }

    void loadNotifications();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/settings", { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json() as { account?: { name?: string; email?: string } };
        if (response.ok && result.account) {
          setSavedAccount({ name: result.account.name ?? "", email: result.account.email ?? "" });
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!popover && !dialog && !settingsOpen) {
      return;
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (dialog) {
          setDialog(null);
        } else if (settingsOpen) {
          setSettingsOpen(false);
        } else {
          setPopover(null);
        }
      }
    }

    function closeOnOutsideClick(event: PointerEvent) {
      const target = event.target as Node;
      const inSettings = settingsButtonRef.current?.contains(target) || settingsMenuRef.current?.contains(target);
      const inNotifications = notificationButtonRef.current?.contains(target) || notificationsMenuRef.current?.contains(target);

      if ((popover === "profile" && !inSettings) || (popover === "notifications" && !inNotifications)) {
        setPopover(null);
      }
    }

    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOnOutsideClick);

    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOnOutsideClick);
    };
  }, [dialog, popover, settingsOpen]);

  useEffect(() => {
    if (!popover) {
      return;
    }

    function updatePosition() {
      const anchor = popover === "profile" ? settingsButtonRef.current : notificationButtonRef.current;
      if (!anchor) {
        return;
      }

      const rect = anchor.getBoundingClientRect();
      setPopoverPosition({ top: rect.bottom + 8, right: Math.max(8, window.innerWidth - rect.right) });
    }

    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [popover]);

  useEffect(() => {
    if (!saveMessage) {
      return;
    }

    const timeout = window.setTimeout(() => setSaveMessage(""), 4000);
    return () => window.clearTimeout(timeout);
  }, [saveMessage]);

  function openTemplate() {
    try {
      const saved = window.localStorage.getItem(EMAIL_TEMPLATE_STORAGE_KEY);
      const parsed = saved ? parseEmailTemplateSettings(JSON.parse(saved)) : parseEmailTemplateSettings(null);
      setSettings(parsed);
      setActiveTemplateKind(parsed.style);
    } catch {
      setSettings(parseEmailTemplateSettings(null));
      setActiveTemplateKind(DEFAULT_EMAIL_TEMPLATE_SETTINGS.style);
    }

    setPreviewContactId(templateContacts[0]?.id ?? "");
    setPreviewFollowUpStep(2);
    setApplyToExisting(false);
    setTemplateError("");
    setSaveMessage("");
    setPopover(null);
    setDialog("template");
  }

  function openHelp() {
    setPopover(null);
    setSaveMessage("");
    setDialog("help");
  }

  function signOutCurrentBrowser() {
    setPopover(null);
    setSettingsOpen(false);
    setSaveMessage("Signing out of this browser…");
    window.setTimeout(() => void signOut({ callbackUrl: "/" }), 250);
  }

  function togglePopover(nextPopover: HeaderPopover) {
    if (popover === nextPopover) {
      setPopover(null);
      return;
    }

    const anchor = nextPopover === "profile" ? settingsButtonRef.current : notificationButtonRef.current;
    if (anchor) {
      const rect = anchor.getBoundingClientRect();
      setPopoverPosition({ top: rect.bottom + 8, right: Math.max(8, window.innerWidth - rect.right) });
    }
    setPopover(nextPopover);
  }

  function markAllNotificationsRead() {
    const ids = notifications.map(({ id }) => id);
    setReadNotificationIds(new Set(ids));
    if (notificationUserId) {
      try {
        window.localStorage.setItem(`warmpath.read-notifications.${notificationUserId}`, JSON.stringify(ids));
      } catch {
        setNotificationsError("Read status could not be saved in this browser.");
      }
    }
  }

  function openNotification(notification: HeaderNotification) {
    const nextReadIds = new Set(readNotificationIds).add(notification.id);
    setReadNotificationIds(nextReadIds);
    if (notificationUserId) {
      try {
        window.localStorage.setItem(`warmpath.read-notifications.${notificationUserId}`, JSON.stringify([...nextReadIds]));
      } catch {
        // Navigation remains available when browser storage is disabled.
      }
    }
    setPopover(null);
    router.push("/pipeline");
  }

  const unreadCount = notifications.filter(({ id }) => !readNotificationIds.has(id)).length;

  async function saveTemplate() {
    const cleanSettings = parseEmailTemplateSettings(settings);

    try {
      window.localStorage.setItem(EMAIL_TEMPLATE_STORAGE_KEY, JSON.stringify(cleanSettings));
      setSettings(cleanSettings);
    } catch {
      setTemplateError("Could not save your template preferences in this browser.");
      return;
    }

    setTemplateBusy(true);
    setTemplateError("");
    let updatedCount = 0;
    if (applyToExisting) {
      try {
        const response = await fetch("/api/drafts/templates/apply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ emailTemplate: cleanSettings }),
        });
        const result = await response.json() as { error?: string; updated?: number };
        if (!response.ok || typeof result.updated !== "number") {
          setTemplateError(result.error ?? "Existing unsent drafts could not be updated. Your template was saved for future drafts.");
          return;
        }
        updatedCount = result.updated;
      } catch {
        setTemplateError("A network issue interrupted the update. Your template was saved for future drafts; existing drafts were not changed.");
        return;
      } finally {
        setTemplateBusy(false);
      }
    } else {
      setTemplateBusy(false);
    }

    setSaveMessage(applyToExisting
      ? `Saved for future drafts and updated ${updatedCount} unsent draft${updatedCount === 1 ? "" : "s"}. Sent messages were left unchanged.`
      : "Saved on this device. Future drafts will use these templates.");
    setDialog(null);
  }

  function updateActiveTemplate(field: "subject" | "body", value: string) {
    setSettings((current) => ({
      ...current,
      templates: {
        ...current.templates,
        [activeTemplateKind]: { ...current.templates[activeTemplateKind], [field]: value },
      },
    }));
  }

  function insertTemplateVariable(variable: string) {
    const field = activeEditorRef.current;
    const editor = field === "subject" ? subjectEditorRef.current : bodyEditorRef.current;
    const content = settings.templates[activeTemplateKind][field];
    const start = editor?.selectionStart ?? content.length;
    const end = editor?.selectionEnd ?? content.length;
    const next = `${content.slice(0, start)}${variable}${content.slice(end)}`;
    updateActiveTemplate(field, next);
    window.requestAnimationFrame(() => {
      const updatedEditor = field === "subject" ? subjectEditorRef.current : bodyEditorRef.current;
      updatedEditor?.focus();
      updatedEditor?.setSelectionRange(start + variable.length, start + variable.length);
    });
  }

  const previewContact = templateContacts.find(({ id }) => id === previewContactId) ?? templateContacts[0] ?? samplePreviewContact;
  const preview = renderEmailTemplate({
    settings,
    contactName: previewContact.name,
    company: previewContact.company,
    sharedSignals: previewContact.badges,
    matchReason: previewContact.matchReason,
    senderName: savedAccount?.name || senderName,
    senderEmail: savedAccount?.email || senderEmail,
    kind: activeTemplateKind,
    followUpStep: previewFollowUpStep,
  });
  const previewWordCount = emailWordCount(`${preview.subject} ${preview.body}`);

  function closeOnBackdrop(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) {
      setDialog(null);
    }
  }

  const portalTarget = typeof document === "undefined" ? null : document.body;

  return (
    <>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2" aria-label="Account actions">
        <button
          ref={notificationButtonRef}
          type="button"
          onClick={() => togglePopover("notifications")}
          className={`${actionClassName} relative`}
          title="Notifications"
          aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
          aria-haspopup="dialog"
          aria-expanded={popover === "notifications"}
        >
          <Bell size={16} aria-hidden="true" />
          {unreadCount > 0 && <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white">{unreadCount > 9 ? "9+" : unreadCount}</span>}
          <span className="hidden xl:inline">Notifications</span>
        </button>
        <button
          ref={settingsButtonRef}
          type="button"
          onClick={() => togglePopover("profile")}
          className={`${actionClassName} max-w-36 truncate px-3 sm:max-w-52 sm:px-4`}
          title={savedAccount?.name || displayName || "Account"}
          aria-label={`Open profile menu for ${savedAccount?.name || displayName || "your account"}`}
          aria-haspopup="menu"
          aria-expanded={popover === "profile"}
          aria-controls="header-settings-menu"
        >
          <span className="truncate">{savedAccount?.name || displayName || "Account"}</span>
        </button>
        <ThemeToggle />
      </div>

      {popover && popoverPosition && portalTarget && createPortal(
        popover === "profile" ? (
          <div
            ref={settingsMenuRef}
            id="header-settings-menu"
            role="menu"
            aria-label="Settings"
            style={{ top: popoverPosition.top, right: popoverPosition.right }}
            className="fixed z-[90] w-64 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--foreground)] shadow-xl"
          >
            <button type="button" role="menuitem" onClick={() => { setPopover(null); setSettingsOpen(true); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]">
              <Settings size={17} aria-hidden="true" />
              <span className="flex-1">Settings</span>
              <ChevronRight size={15} aria-hidden="true" />
            </button>
            <button type="button" role="menuitem" onClick={openTemplate} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]">
              <Mail size={17} aria-hidden="true" />
              <span className="flex-1">Email Template</span>
              <ChevronRight size={15} aria-hidden="true" />
            </button>
            <Link href="/review?setup=1" role="menuitem" onClick={() => setPopover(null)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]">
              <Settings size={17} aria-hidden="true" />
              <span className="flex-1">Sending Setup</span>
              <ChevronRight size={15} aria-hidden="true" />
            </Link>
            <button type="button" role="menuitem" onClick={openHelp} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]">
              <CircleHelp size={17} aria-hidden="true" />
              <span className="flex-1">Help</span>
              <ChevronRight size={15} aria-hidden="true" />
            </button>
            <button type="button" role="menuitem" onClick={signOutCurrentBrowser} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-rose-50 hover:text-rose-900">
              <LogOut size={17} aria-hidden="true" />
              <span className="flex-1">Sign out</span>
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <section
            ref={notificationsMenuRef}
            role="dialog"
            aria-label="Notifications"
            style={{ top: popoverPosition.top, right: popoverPosition.right }}
            className="fixed z-[90] max-h-[min(70vh,32rem)] w-[min(20rem,calc(100vw-1rem))] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xl"
          >
            <div className="flex items-center justify-between gap-3 px-1 py-1.5">
              <h2 className="text-sm font-semibold text-slate-950">Notifications</h2>
              <button type="button" onClick={markAllNotificationsRead} disabled={unreadCount === 0} className="text-xs font-semibold text-emerald-900 transition hover:text-emerald-700 disabled:cursor-default disabled:text-slate-400">Mark all as read</button>
            </div>
            {notificationsLoading ? (
              <p className="px-2 py-5 text-sm text-slate-500">Loading notifications…</p>
            ) : notificationsError ? (
              <p role="alert" className="px-2 py-4 text-sm text-rose-700">{notificationsError}</p>
            ) : notifications.length === 0 ? (
              <p className="px-2 py-5 text-sm text-slate-500">No replies or meetings yet.</p>
            ) : (
              <ul className="mt-1 space-y-1">
                {notifications.map((notification) => {
                  const unread = !readNotificationIds.has(notification.id);
                  return (
                    <li key={notification.id}>
                      <button type="button" onClick={() => openNotification(notification)} className="flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-emerald-50">
                        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${unread ? "bg-emerald-700" : "bg-transparent"}`} aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-slate-800">{notification.status === "MEETING_BOOKED" ? "Meeting booked" : "New reply"}</span>
                          <span className="mt-0.5 block text-xs leading-5 text-slate-500">{notification.contact.name} · {notification.contact.role} at {notification.contact.company}</span>
                          <time className="mt-1 block text-[11px] text-slate-400" dateTime={notification.updatedAt}>{new Date(notification.updatedAt).toLocaleDateString()}</time>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ),
        portalTarget,
      )}

      {dialog && portalTarget && createPortal(
        <div
          className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={closeOnBackdrop}
        >
          {dialog === "template" ? (
            <section role="dialog" aria-modal="true" aria-labelledby="email-template-title" className="my-6 max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">Draft preferences</p>
                  <h2 id="email-template-title" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Email Template</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">Edit each style, then preview the result before using it. Switching styles preserves your edits to the other templates.</p>
                </div>
                <button type="button" onClick={() => setDialog(null)} aria-label="Close email template" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><X size={18} /></button>
              </div>
              <fieldset className="mt-6">
                <legend className="text-sm font-semibold text-slate-800">Template style</legend>
                <div className="mt-3 grid gap-2 sm:grid-cols-4">
                  {EMAIL_TEMPLATE_STYLES.map((style) => (
                    <button
                      key={style}
                      type="button"
                      aria-pressed={activeTemplateKind === style}
                      onClick={() => {
                        setSettings((current) => ({ ...current, style }));
                        setActiveTemplateKind(style);
                        setTemplateError("");
                      }}
                      className={`rounded-2xl border px-3 py-3 text-sm font-semibold transition ${activeTemplateKind === style ? "border-emerald-800 bg-emerald-50 text-emerald-950" : "border-slate-200 text-slate-700 hover:border-slate-300"}`}
                    >
                      {styleNames[style]}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={activeTemplateKind === "FOLLOW_UP"}
                    onClick={() => { setActiveTemplateKind("FOLLOW_UP"); setTemplateError(""); }}
                    className={`rounded-2xl border px-3 py-3 text-sm font-semibold transition ${activeTemplateKind === "FOLLOW_UP" ? "border-emerald-800 bg-emerald-50 text-emerald-950" : "border-slate-200 text-slate-700 hover:border-slate-300"}`}
                  >
                    Follow-Up
                  </button>
                </div>
              </fieldset>

              {activeTemplateKind === "FOLLOW_UP" && (
                <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Follow-up preview timing">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Preview step</span>
                  {([2, 3] as const).map((step) => (
                    <button key={step} type="button" aria-pressed={previewFollowUpStep === step} onClick={() => setPreviewFollowUpStep(step)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${previewFollowUpStep === step ? "border-emerald-800 bg-emerald-50 text-emerald-950" : "border-slate-200 text-slate-600"}`}>
                      Day +{step === 2 ? 4 : 9}
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_0.9fr]">
                <div className="min-w-0 space-y-4">
                  <label className="block text-sm font-semibold text-slate-800" htmlFor="email-template-subject">Subject template
                    <input
                      ref={subjectEditorRef}
                      id="email-template-subject"
                      value={settings.templates[activeTemplateKind].subject}
                      maxLength={200}
                      onFocus={() => { activeEditorRef.current = "subject"; }}
                      onSelect={() => { activeEditorRef.current = "subject"; }}
                      onChange={(event) => updateActiveTemplate("subject", event.target.value)}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-900/10"
                    />
                  </label>
                  <label className="block text-sm font-semibold text-slate-800" htmlFor="email-template-body">Body template
                    <textarea
                      ref={bodyEditorRef}
                      id="email-template-body"
                      value={settings.templates[activeTemplateKind].body}
                      maxLength={4_000}
                      rows={9}
                      onFocus={() => { activeEditorRef.current = "body"; }}
                      onSelect={() => { activeEditorRef.current = "body"; }}
                      onChange={(event) => updateActiveTemplate("body", event.target.value)}
                      className="mt-2 w-full resize-y rounded-xl border border-slate-200 px-3 py-3 font-normal leading-6 outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-900/10"
                    />
                  </label>
                  <div>
                    <p className="text-xs font-semibold text-slate-600">Insert merge variable into the active field</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {EMAIL_TEMPLATE_VARIABLES.map((variable) => (
                        <button key={variable} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => insertTemplateVariable(variable)} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-700 hover:text-emerald-900">
                          {variable}
                        </button>
                      ))}
                    </div>
                    {activeTemplateKind === "FOLLOW_UP" && <p className="mt-2 text-xs text-slate-500">Use <code>{"{{followUpContext}}"}</code> to adapt copy for Day +4 and Day +9.</p>}
                  </div>
                </div>

                <div className="min-w-0 space-y-4">
                  <label className="block text-sm font-semibold text-slate-800" htmlFor="template-preview-contact">Live contact preview
                    <select id="template-preview-contact" value={templateContacts.length ? previewContact.id : "sample"} onChange={(event) => setPreviewContactId(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 font-normal outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-900/10">
                      {templateContacts.length > 0
                        ? templateContacts.map((contact) => <option key={contact.id} value={contact.id}>{contact.name} · {contact.company}</option>)
                        : <option value="sample">Sample contact · Priya Nair</option>}
                    </select>
                  </label>
                  <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4" aria-live="polite" aria-label="Rendered email preview">
                    <p className="text-xs text-slate-500">{previewContact.name} · {previewContact.role} at {previewContact.company}</p>
                    <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Subject</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{preview.subject || "Your subject preview"}</p>
                    <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Message</p>
                    <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-700">{preview.body || "Your message preview"}</p>
                    <p className={`mt-4 text-xs font-semibold ${previewWordCount >= (activeTemplateKind === "FOLLOW_UP" ? 60 : 100) ? "text-amber-700" : "text-emerald-800"}`}>
                      {previewWordCount} words · {activeTemplateKind === "FOLLOW_UP" ? "keep follow-ups under 60" : "keep the email under 100"}
                    </p>
                  </section>
                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 p-4 text-sm text-slate-700">
                    <input type="checkbox" checked={applyToExisting} onChange={(event) => setApplyToExisting(event.target.checked)} className="mt-1 h-4 w-4 accent-emerald-900" />
                    <span><span className="font-semibold text-slate-900">Also update existing unsent drafts</span><span className="mt-1 block text-xs leading-5 text-slate-500">Applies to drafts awaiting review or scheduled, including Day +4 / Day +9 follow-ups. Sent messages are never changed{unsentDraftCount > 0 ? ` (${unsentDraftCount} in this review queue)` : ""}.</span></span>
                  </label>
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-semibold text-slate-800" htmlFor="email-sign-off">Custom sign-off <span className="font-normal text-slate-500">(optional)</span>
                  <textarea id="email-sign-off" value={settings.signOff} maxLength={160} rows={2} onChange={(event) => setSettings((current) => ({ ...current, signOff: event.target.value }))} placeholder="Best,\n{{senderName}}" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 font-normal outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-900/10" />
                </label>
                <label className="block text-sm font-semibold text-slate-800" htmlFor="email-cta">Custom call to action <span className="font-normal text-slate-500">(optional)</span>
                  <input id="email-cta" value={settings.cta} maxLength={160} onChange={(event) => setSettings((current) => ({ ...current, cta: event.target.value }))} placeholder="Would you be open to a short chat?" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-900/10" />
                </label>
              </div>
              {templateError && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{templateError}</p>}
              <div className="mt-6 flex flex-wrap justify-end gap-3">
                <button type="button" onClick={() => setDialog(null)} disabled={templateBusy} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50">Cancel</button>
                <button type="button" onClick={() => void saveTemplate()} disabled={templateBusy} className="rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60">{templateBusy ? "Saving…" : applyToExisting ? "Save & update unsent drafts" : "Save templates"}</button>
              </div>
            </section>
          ) : (
            <section role="dialog" aria-modal="true" aria-labelledby="help-title" className="my-6 w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">WarmPath guide</p>
                  <h2 id="help-title" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">A thoughtful introduction, in four steps</h2>
                </div>
                <button type="button" onClick={() => setDialog(null)} aria-label="Close help" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><X size={18} /></button>
              </div>
              <ol className="mt-6 space-y-4 text-sm leading-6 text-slate-600">
                <li><strong className="text-slate-900">1. Build your profile.</strong> Add a resume and bio so WarmPath can find relevant shared signals.</li>
                <li><strong className="text-slate-900">2. Find connections.</strong> Add contacts or import a CSV, then select people with a meaningful match.</li>
                <li><strong className="text-slate-900">3. Generate and review.</strong> Create drafts, edit every message, and approve or send when you are ready.</li>
                <li><strong className="text-slate-900">4. Track follow-ups.</strong> Use the pipeline to record replies, meeting notes, and coffee chats.</li>
              </ol>
              <div className="mt-6 rounded-2xl bg-emerald-50 p-5">
                <h3 className="font-semibold text-emerald-950">Create a Gmail App Password for automated sending</h3>
                <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-6 text-emerald-950/80">
                  <li>Turn on 2-Step Verification for your Google Account.</li>
                  <li><a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer" className="font-semibold text-emerald-950 underline">Open Google App Passwords</a> and create one for WarmPath.</li>
                  <li>Copy the generated 16-character password (Google may display it with spaces).</li>
                  <li>In Review drafts, open Sending Setup and save your Gmail address and App Password.</li>
                </ol>
                <p className="mt-3 text-xs leading-5 text-emerald-950/70">App passwords are available only for eligible accounts with 2-Step Verification. Keep this password private; do not use your regular Google password.</p>
              </div>
              <div className="mt-6 flex justify-end">
                <button type="button" onClick={() => setDialog(null)} className="rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800">Got it</button>
              </div>
            </section>
          )}
        </div>,
        portalTarget,
      )}
      {saveMessage && !dialog && portalTarget && createPortal(
        <p role="status" className="fixed bottom-5 right-5 z-[90] max-w-sm rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-sm text-emerald-950 shadow-lg">
          {saveMessage}
        </p>,
        portalTarget,
      )}
      <AccountSettingsDialog
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onAccountUpdated={handleAccountUpdated}
        onSignOut={signOutCurrentBrowser}
        initialName={savedAccount?.name ?? senderName ?? session?.user?.name ?? displayName}
        initialEmail={savedAccount?.email ?? senderEmail ?? session?.user?.email ?? ""}
        loginEmail={session?.user?.email ?? senderEmail}
      />
    </>
  );
}