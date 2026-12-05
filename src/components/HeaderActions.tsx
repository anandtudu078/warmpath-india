"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Bell, ChevronRight, CircleHelp, LogOut, Mail, Settings, UserRound, X } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  DEFAULT_EMAIL_TEMPLATE_SETTINGS,
  EMAIL_TEMPLATE_STORAGE_KEY,
  EMAIL_TEMPLATE_STYLES,
  parseEmailTemplateSettings,
  type EmailTemplateSettings,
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

type HeaderPopover = "settings" | "notifications";

export function HeaderActions() {
  const [popover, setPopover] = useState<HeaderPopover | null>(null);
  const [popoverPosition, setPopoverPosition] = useState<{ top: number; right: number } | null>(null);
  const [dialog, setDialog] = useState<"template" | "help" | null>(null);
  const [settings, setSettings] = useState<EmailTemplateSettings>(DEFAULT_EMAIL_TEMPLATE_SETTINGS);
  const [saveMessage, setSaveMessage] = useState("");
  const [notifications, setNotifications] = useState<HeaderNotification[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<Set<string>>(new Set());
  const [notificationUserId, setNotificationUserId] = useState("");
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationsError, setNotificationsError] = useState("");
  const router = useRouter();
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const notificationButtonRef = useRef<HTMLButtonElement>(null);
  const settingsMenuRef = useRef<HTMLDivElement>(null);
  const notificationsMenuRef = useRef<HTMLDivElement>(null);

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
    if (!popover && !dialog) {
      return;
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (dialog) {
          setDialog(null);
        } else {
          setPopover(null);
        }
      }
    }

    function closeOnOutsideClick(event: PointerEvent) {
      const target = event.target as Node;
      const inSettings = settingsButtonRef.current?.contains(target) || settingsMenuRef.current?.contains(target);
      const inNotifications = notificationButtonRef.current?.contains(target) || notificationsMenuRef.current?.contains(target);

      if ((popover === "settings" && !inSettings) || (popover === "notifications" && !inNotifications)) {
        setPopover(null);
      }
    }

    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOnOutsideClick);

    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOnOutsideClick);
    };
  }, [dialog, popover]);

  useEffect(() => {
    if (!popover) {
      return;
    }

    function updatePosition() {
      const anchor = popover === "settings" ? settingsButtonRef.current : notificationButtonRef.current;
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
      setSettings(saved ? parseEmailTemplateSettings(JSON.parse(saved)) : DEFAULT_EMAIL_TEMPLATE_SETTINGS);
    } catch {
      setSettings(DEFAULT_EMAIL_TEMPLATE_SETTINGS);
    }

    setSaveMessage("");
    setPopover(null);
    setDialog("template");
  }

  function openHelp() {
    setPopover(null);
    setSaveMessage("");
    setDialog("help");
  }

  function togglePopover(nextPopover: HeaderPopover) {
    if (popover === nextPopover) {
      setPopover(null);
      return;
    }

    const anchor = nextPopover === "settings" ? settingsButtonRef.current : notificationButtonRef.current;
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

  function saveTemplate() {
    const cleanSettings = parseEmailTemplateSettings(settings);

    try {
      window.localStorage.setItem(EMAIL_TEMPLATE_STORAGE_KEY, JSON.stringify(cleanSettings));
      setSettings(cleanSettings);
      setSaveMessage("Saved on this device. New drafts will use these preferences.");
      setDialog(null);
    } catch {
      setSaveMessage("Could not save your template preferences in this browser.");
    }
  }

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
          onClick={() => togglePopover("settings")}
          className={actionClassName}
          title="Settings"
          aria-label="Settings"
          aria-haspopup="menu"
          aria-expanded={popover === "settings"}
          aria-controls="header-settings-menu"
        >
          <Settings size={16} aria-hidden="true" />
          <span className="hidden xl:inline">Settings</span>
        </button>
        <ThemeToggle />
        <button type="button" onClick={() => void signOut({ callbackUrl: "/" })} className={actionClassName} title="Sign out" aria-label="Sign out">
          <LogOut size={16} aria-hidden="true" />
          <span className="hidden xl:inline">Sign out</span>
        </button>
      </div>

      {popover && popoverPosition && portalTarget && createPortal(
        popover === "settings" ? (
          <div
            ref={settingsMenuRef}
            id="header-settings-menu"
            role="menu"
            aria-label="Settings"
            style={{ top: popoverPosition.top, right: popoverPosition.right }}
            className="fixed z-[90] w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
          >
            <Link href="/profile" role="menuitem" onClick={() => setPopover(null)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-950">
              <UserRound size={17} aria-hidden="true" />
              <span className="flex-1">Edit Profile &amp; Resume</span>
              <ChevronRight size={15} aria-hidden="true" />
            </Link>
            <button type="button" role="menuitem" onClick={openTemplate} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-950">
              <Mail size={17} aria-hidden="true" />
              <span className="flex-1">Email Template</span>
              <ChevronRight size={15} aria-hidden="true" />
            </button>
            <Link href="/review?setup=1" role="menuitem" onClick={() => setPopover(null)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-950">
              <Settings size={17} aria-hidden="true" />
              <span className="flex-1">Sending Setup</span>
              <ChevronRight size={15} aria-hidden="true" />
            </Link>
            <button type="button" role="menuitem" onClick={openHelp} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-950">
              <CircleHelp size={17} aria-hidden="true" />
              <span className="flex-1">Help &amp; Guide</span>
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
            <section role="dialog" aria-modal="true" aria-labelledby="email-template-title" className="my-6 w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">Draft preferences</p>
                  <h2 id="email-template-title" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Email Template</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">Choose a tone and optional closing details for future AI drafts.</p>
                </div>
                <button type="button" onClick={() => setDialog(null)} aria-label="Close email template" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><X size={18} /></button>
              </div>
              <fieldset className="mt-6">
                <legend className="text-sm font-semibold text-slate-800">Style</legend>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {EMAIL_TEMPLATE_STYLES.map((style) => (
                    <button
                      key={style}
                      type="button"
                      aria-pressed={settings.style === style}
                      onClick={() => setSettings((current) => ({ ...current, style }))}
                      className={`rounded-2xl border px-3 py-3 text-sm font-semibold transition ${settings.style === style ? "border-emerald-800 bg-emerald-50 text-emerald-950" : "border-slate-200 text-slate-700 hover:border-slate-300"}`}
                    >
                      {styleNames[style]}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label className="mt-5 block text-sm font-semibold text-slate-800" htmlFor="email-sign-off">
                Custom sign-off <span className="font-normal text-slate-500">(optional)</span>
                <input
                  id="email-sign-off"
                  value={settings.signOff}
                  maxLength={160}
                  onChange={(event) => setSettings((current) => ({ ...current, signOff: event.target.value }))}
                  placeholder="Best, [Your name]"
                  className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-900/10"
                />
              </label>
              <label className="mt-4 block text-sm font-semibold text-slate-800" htmlFor="email-cta">
                Custom call to action <span className="font-normal text-slate-500">(optional)</span>
                <input
                  id="email-cta"
                  value={settings.cta}
                  maxLength={160}
                  onChange={(event) => setSettings((current) => ({ ...current, cta: event.target.value }))}
                  placeholder="Would you be open to a short chat?"
                  className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 font-normal outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-900/10"
                />
              </label>
              {saveMessage && <p role="status" className="mt-4 text-sm text-slate-600">{saveMessage}</p>}
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setDialog(null)} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700">Cancel</button>
                <button type="button" onClick={saveTemplate} className="rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800">Save template</button>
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
    </>
  );
}