"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { signOut, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Bell, ChevronRight, CircleHelp, LogOut, Mail, Settings } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { TemplatePreviewContact } from "@/components/EmailTemplateDialog";

export type { TemplatePreviewContact } from "@/components/EmailTemplateDialog";

const LazyAccountSettingsDialog = dynamic(() => import("@/components/AccountSettingsDialog").then((module) => module.AccountSettingsDialog));
const LazyEmailTemplateDialog = dynamic(() => import("@/components/EmailTemplateDialog"));
const LazyHelpGuideDialog = dynamic(() => import("@/components/HelpGuideDialog"));

const actionClassName = "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-700 hover:bg-emerald-50 hover:text-emerald-950 sm:h-10 sm:px-3";

type HeaderNotification = {
  id: string;
  status: "REPLIED" | "MEETING_BOOKED";
  updatedAt: string;
  contact: { name: string; role: string; company: string };
};

type HeaderPopover = "profile" | "notifications";

type NotificationPayload = { userId: string; notifications: HeaderNotification[] };
const notificationCache = new Map<string, { expiresAt: number; payload: NotificationPayload }>();
const pendingNotificationRequests = new Map<string, Promise<NotificationPayload>>();

function getCachedNotifications(cacheKey: string) {
  const cached = notificationCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.payload);

  const pending = pendingNotificationRequests.get(cacheKey);
  if (pending) return pending;

  const request = fetch("/api/notifications", { signal: AbortSignal.timeout(4_000) })
    .then(async (response) => {
      const result = await response.json() as { error?: string; userId?: string; notifications?: HeaderNotification[] };
      if (!response.ok || !result.userId || !result.notifications) {
        throw new Error(result.error ?? "Notifications could not be loaded.");
      }

      const payload = { userId: result.userId, notifications: result.notifications };
      notificationCache.set(cacheKey, { expiresAt: Date.now() + 5_000, payload });
      if (notificationCache.size > 5) {
        const oldestKey = notificationCache.keys().next().value;
        if (oldestKey) notificationCache.delete(oldestKey);
      }
      return payload;
    })
    .finally(() => pendingNotificationRequests.delete(cacheKey));

  pendingNotificationRequests.set(cacheKey, request);
  return request;
}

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
  const [saveMessage, setSaveMessage] = useState("");
  const [notifications, setNotifications] = useState<HeaderNotification[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<Set<string>>(new Set());
  const [notificationUserId, setNotificationUserId] = useState("");
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationsError, setNotificationsError] = useState("");
  const [savedAccount, setSavedAccount] = useState<{ name: string; email: string } | null>(null);
  const router = useRouter();
  const { data: session, status: sessionStatus, update } = useSession();
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const notificationButtonRef = useRef<HTMLButtonElement>(null);
  const settingsMenuRef = useRef<HTMLDivElement>(null);
  const notificationsMenuRef = useRef<HTMLDivElement>(null);

  const handleAccountUpdated = useCallback(async (account: { name: string; email: string }) => {
    setSavedAccount(account);
    await update({ name: account.name });
  }, [update]);

  useEffect(() => {
    if (sessionStatus === "loading") return;
    if (!session?.user?.email) return;

    let active = true;
    void getCachedNotifications(session.user.email.toLowerCase())
      .then((result) => {
        if (!active) return;
        const storageKey = `warmpath.read-notifications.${result.userId}`;
        let savedIds: string[] = [];
        try {
          const saved = window.localStorage.getItem(storageKey);
          const parsed: unknown = saved ? JSON.parse(saved) : [];
          if (Array.isArray(parsed)) savedIds = parsed.filter((id): id is string => typeof id === "string");
        } catch {
          savedIds = [];
        }

        setNotifications(result.notifications);
        setNotificationUserId(result.userId);
        setReadNotificationIds(new Set(savedIds));
        setNotificationsError("");
      })
      .catch((error: unknown) => {
        if (active) setNotificationsError(error instanceof Error ? error.message : "Notifications could not be loaded.");
      })
      .finally(() => {
        if (active) setNotificationsLoading(false);
      });

    return () => { active = false; };
  }, [session?.user?.email, sessionStatus]);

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

  const portalTarget = typeof document === "undefined" ? null : document.body;

  return (
    <>
      <div className="header-actions flex shrink-0 items-center gap-1 sm:gap-2" aria-label="Account actions">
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
          className={`${actionClassName} header-profile-trigger max-w-36 truncate px-3 sm:max-w-52 sm:px-4`}
          title={savedAccount?.name || displayName || "Account"}
          aria-label={`Open profile menu for ${savedAccount?.name || displayName || "your account"}`}
          aria-haspopup="menu"
          aria-expanded={popover === "profile"}
          aria-controls="header-settings-menu"
        >
          <Settings className="header-account-icon" size={16} aria-hidden="true" />
          <span className="header-account-name truncate">{savedAccount?.name || displayName || "Account"}</span>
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

      {dialog === "template" && (
        <LazyEmailTemplateDialog
          contacts={templateContacts}
          senderName={savedAccount?.name || senderName || session?.user?.name || displayName}
          senderEmail={savedAccount?.email || senderEmail || session?.user?.email || ""}
          unsentDraftCount={unsentDraftCount}
          onClose={() => setDialog(null)}
          onSaved={(message) => { setSaveMessage(message); setDialog(null); }}
        />
      )}
      {dialog === "help" && <LazyHelpGuideDialog onClose={() => setDialog(null)} />}
      {saveMessage && !dialog && portalTarget && createPortal(
        <p role="status" className="fixed bottom-5 right-5 z-[90] max-w-sm rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-sm text-emerald-950 shadow-lg">
          {saveMessage}
        </p>,
        portalTarget,
      )}
      {settingsOpen && (
        <LazyAccountSettingsDialog
          isOpen
          onClose={() => setSettingsOpen(false)}
          onAccountUpdated={handleAccountUpdated}
          onSignOut={signOutCurrentBrowser}
          initialName={savedAccount?.name || senderName || session?.user?.name || displayName}
          initialEmail={savedAccount?.email || senderEmail || session?.user?.email || ""}
          loginEmail={session?.user?.email ?? senderEmail}
        />
      )}
    </>
  );
}