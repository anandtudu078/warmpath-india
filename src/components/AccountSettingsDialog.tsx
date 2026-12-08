"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Check, Download, LoaderCircle, ShieldCheck, Trash2, X } from "lucide-react";
import { EMAIL_TEMPLATE_STORAGE_KEY, parseEmailTemplateSettings } from "@/lib/email-template";
import {
  DEFAULT_USER_PREFERENCES,
  normalizeSettingsEmail,
  parseStoredUserSettings,
  parseUserPreferences,
  userSettingsStorageKey,
  type StoredUserSettings,
} from "@/lib/user-settings";

type AccountSettings = StoredUserSettings["account"];

type SecurityStatus = {
  loginEmail: string;
  googleSignIn: boolean;
  googleTokenStored: boolean;
  tokenExpiresAt: string | null;
  smtpConfigured: boolean;
  smtpEmail: string | null;
};

type PastChat = { id: string; name: string; email: string; createdAt: string };

type Suppression = { id: string; email: string; reason: string; createdAt: string };

const emptyAccount: AccountSettings = {
  name: "",
  email: "",
  schoolName: "",
  preferences: DEFAULT_USER_PREFERENCES,
};

const surfaceInput = "mt-1 h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-900/10";
const secondaryButton = "inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--foreground)] transition hover:border-emerald-700 disabled:cursor-wait disabled:opacity-60";
const primaryButton = "inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-emerald-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60";

function readLocalSettings(loginEmail: string) {
  try {
    return parseStoredUserSettings(window.localStorage.getItem(userSettingsStorageKey(loginEmail)));
  } catch {
    return null;
  }
}

function writeLocalSettings(account: AccountSettings, loginEmail: string, pendingSync: boolean) {
  try {
    window.localStorage.setItem(userSettingsStorageKey(loginEmail), JSON.stringify({ account, pendingSync }));
    return true;
  } catch {
    return false;
  }
}

function accountPatch(account: AccountSettings) {
  return {
    name: account.name,
    email: account.email,
    schoolName: account.schoolName,
    matchingEnabled: account.preferences.matchingEnabled,
    weeklyHours: account.preferences.weeklyHours,
    weeklyCoffeeChatGoal: account.preferences.weeklyCoffeeChatGoal,
    calendarEnabled: account.preferences.calendarEnabled,
    walkthroughCompleted: account.preferences.walkthroughCompleted,
  };
}

async function responseJson<T>(response: Response): Promise<T | null> {
  try {
    return await response.json() as T;
  } catch {
    return null;
  }
}

export function AccountSettingsDialog({
  isOpen,
  onClose,
  onAccountUpdated,
  onSignOut,
  initialName,
  initialEmail,
  loginEmail,
}: {
  isOpen: boolean;
  onClose: () => void;
  onAccountUpdated: (account: { name: string; email: string }) => Promise<void>;
  onSignOut: () => void;
  initialName: string;
  initialEmail: string;
  loginEmail: string;
}) {
  const router = useRouter();
  const [account, setAccount] = useState<AccountSettings>(emptyAccount);
  const [security, setSecurity] = useState<SecurityStatus | null>(null);
  const [pastChats, setPastChats] = useState<PastChat[]>([]);
  const [pastChatsLoaded, setPastChatsLoaded] = useState(false);
  const [suppressions, setSuppressions] = useState<Suppression[]>([]);
  const [showSuppressions, setShowSuppressions] = useState(false);
  const [pastChatName, setPastChatName] = useState("");
  const [pastChatEmail, setPastChatEmail] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [exportedAt, setExportedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [showSecurity, setShowSecurity] = useState(false);
  const [showPastChats, setShowPastChats] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [guide, setGuide] = useState<"walkthrough" | "introduction" | null>(null);
  const [guideStep, setGuideStep] = useState(0);
  const settingsLoadIdentity = useRef("");

  useEffect(() => {
    const loadIdentity = loginEmail || "signed-in-account";
    if (!isOpen || settingsLoadIdentity.current === loadIdentity) return;
    settingsLoadIdentity.current = loadIdentity;
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 5_000);
    const cachedSettings = readLocalSettings(loginEmail);
    const initialAccount: AccountSettings = {
      name: initialName,
      email: initialEmail,
      schoolName: "",
      preferences: DEFAULT_USER_PREFERENCES,
    };
    const fallbackAccount = cachedSettings?.account ?? initialAccount;
    const localSettingsAvailable = cachedSettings !== null || writeLocalSettings(fallbackAccount, loginEmail, false);
    const offlineNotice = localSettingsAvailable
      ? "Using this browser's saved settings. Updates will be saved locally until your account database is available."
      : "The account database is unavailable. Settings can be edited in this tab, but browser storage is disabled.";

    async function loadSettings() {
      setAccount(fallbackAccount);
      setSecurity(null);
      setExportedAt(fallbackAccount.preferences.lastExportAt);
      setError("");
      setNotice("");

      let settingsResponse: Response;
      try {
        settingsResponse = await fetch("/api/settings", { signal: controller.signal });
      } catch {
        if (active) setNotice(offlineNotice);
        return;
      }
      if (!active) return;

      const settingsResult = await responseJson<{ account?: AccountSettings; security?: SecurityStatus; error?: string }>(settingsResponse);
      if (!settingsResponse.ok || !settingsResult?.account || !settingsResult.security) {
        if (settingsResponse.status >= 500) {
          setNotice(offlineNotice);
          return;
        }
        setError(settingsResult?.error ?? "Account settings could not be loaded.");
        return;
      }

      setSecurity(settingsResult.security);

      if (cachedSettings?.pendingSync) {
        setAccount(cachedSettings.account);
        void onAccountUpdated({ name: cachedSettings.account.name, email: cachedSettings.account.email }).catch(() => undefined);
        try {
          const syncResponse = await fetch("/api/settings", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(accountPatch(cachedSettings.account)),
            signal: controller.signal,
          });
          const syncResult = await responseJson<{ account?: AccountSettings }>(syncResponse);
          if (controller.signal.aborted) return;
          if (syncResponse.ok && syncResult?.account) {
            setAccount(syncResult.account);
            writeLocalSettings(syncResult.account, loginEmail, false);
            void onAccountUpdated({ name: syncResult.account.name, email: syncResult.account.email }).catch(() => undefined);
            setNotice("Your locally saved settings have synced to your account.");
          } else {
            setNotice("Your saved settings are available locally and will sync when the database is available.");
          }
        } catch {
          if (!controller.signal.aborted) {
            setNotice("Your saved settings are available locally and will sync when the database is available.");
          }
        }
        return;
      }

      setAccount(settingsResult.account);
      writeLocalSettings(settingsResult.account, loginEmail, false);
    }

    void loadSettings();
    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [isOpen, initialName, initialEmail, loginEmail, onAccountUpdated]);

  const closeSettings = useCallback(() => {
    setGuide(null);
    setError("");
    setNotice("");
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeSettings();
      }
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isOpen, closeSettings]);

  async function savePatch(patch: Record<string, unknown>, busyKey: string) {
    setBusy(busyKey);
    setError("");
    setNotice("");

    const preferencePatch = Object.fromEntries(
      ["matchingEnabled", "weeklyHours", "weeklyCoffeeChatGoal", "calendarEnabled", "walkthroughCompleted"]
        .filter((key) => Object.hasOwn(patch, key))
        .map((key) => [key, patch[key]]),
    );
    const schoolName = typeof patch.schoolName === "string" ? patch.schoolName : account.schoolName;
    const nextAccount: AccountSettings = {
      ...account,
      name: typeof patch.name === "string" ? patch.name.trim() : account.name,
      email: typeof patch.email === "string" ? normalizeSettingsEmail(patch.email) : account.email,
      schoolName,
      preferences: parseUserPreferences({ ...account.preferences, ...preferencePatch, schoolName }),
    };
    const updatesIdentity = Object.hasOwn(patch, "name") || Object.hasOwn(patch, "email");
    const saveLocally = (message: string) => {
      setAccount(nextAccount);
      const stored = writeLocalSettings(nextAccount, loginEmail, true);
      if (updatesIdentity) {
        void onAccountUpdated({ name: nextAccount.name, email: nextAccount.email }).catch(() => undefined);
      }
      setNotice(stored ? message : "Changes are active for this session, but this browser could not store them locally.");
      return true;
    };

    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
        signal: AbortSignal.timeout(5_000),
      });
      const result = await responseJson<{ account?: AccountSettings; updatedDrafts?: number; error?: string }>(response);
      if (!response.ok) {
        if (response.status >= 500) {
          return saveLocally("Saved locally in this browser. Changes will sync when your account database is available.");
        }
        setError(result?.error ?? "Settings could not be saved.");
        return false;
      }
      if (!result?.account) {
        return saveLocally("Saved locally in this browser. Changes will sync when your account database is available.");
      }
      setAccount(result.account);
      const cached = writeLocalSettings(result.account, loginEmail, false);
      if (updatesIdentity) {
        void onAccountUpdated({ name: result.account.name, email: result.account.email }).catch(() => undefined);
      }
      const savedMessage = result.updatedDrafts ? `Saved to your account and refreshed ${result.updatedDrafts} unsent default signature${result.updatedDrafts === 1 ? "" : "s"}.` : "Saved to your account.";
      setNotice(cached ? savedMessage : `${savedMessage} This browser could not keep a local backup.`);
      return true;
    } catch {
      return saveLocally("Saved locally in this browser. Changes will sync when your account database is available.");
    } finally {
      setBusy("");
    }
  }

  async function loadPastChats() {
    const shouldOpen = !showPastChats;
    setShowPastChats(shouldOpen);
    if (!shouldOpen || pastChatsLoaded) return;
    try {
      const response = await fetch("/api/settings/past-chats", { signal: AbortSignal.timeout(5_000) });
      const result = await response.json() as { chats?: PastChat[]; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Past chats could not be loaded.");
      setPastChats(result.chats ?? []);
      setPastChatsLoaded(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Past chats could not be loaded.");
    }
  }

  async function addPastChat(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("past-chat");
    setError("");
    try {
      const response = await fetch("/api/settings/past-chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: pastChatName, email: pastChatEmail }),
        signal: AbortSignal.timeout(5_000),
      });
      const result = await response.json() as { chat?: PastChat; error?: string };
      if (!response.ok || !result.chat) throw new Error(result.error ?? "Past chat could not be saved.");
      setPastChats((current) => [result.chat!, ...current.filter(({ id }) => id !== result.chat!.id)]);
      setPastChatName("");
      setPastChatEmail("");
      setNotice("This person will be excluded from future draft generation.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Past chat could not be saved.");
    } finally {
      setBusy("");
    }
  }

  async function loadSuppressions() {
    const shouldOpen = !showSuppressions;
    setShowSuppressions(shouldOpen);
    if (!shouldOpen) return;
    setError("");
    try {
      const response = await fetch("/api/settings/suppressions", { cache: "no-store", signal: AbortSignal.timeout(5_000) });
      const result = await response.json() as { suppressions?: Suppression[]; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Unsubscribed addresses could not be loaded.");
      setSuppressions(result.suppressions ?? []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unsubscribed addresses could not be loaded.");
    }
  }

  async function removePastChat(id: string) {
    setBusy(`remove-${id}`);
    try {
      const response = await fetch("/api/settings/past-chats", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
        signal: AbortSignal.timeout(5_000),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Past chat could not be removed.");
      setPastChats((current) => current.filter((chat) => chat.id !== id));
      setNotice("Past chat exclusion removed.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Past chat could not be removed.");
    } finally {
      setBusy("");
    }
  }

  async function checkExportStatus() {
    setBusy("status");
    setError("");
    try {
      const response = await fetch("/api/settings/export/status", { cache: "no-store", signal: AbortSignal.timeout(5_000) });
      const result = await response.json() as { lastExportAt?: string | null; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Export status could not be checked.");
      setExportedAt(result.lastExportAt ?? null);
      setNotice(result.lastExportAt ? "Export status refreshed from your account." : "No data export has been prepared yet.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Export status could not be checked.");
    } finally {
      setBusy("");
    }
  }

  async function prepareExport() {
    setBusy("export");
    setError("");
    try {
      const response = await fetch("/api/settings/export", { cache: "no-store", signal: AbortSignal.timeout(5_000) });
      const result = await response.json() as Record<string, unknown> & { error?: string; generatedAt?: string };
      if (!response.ok || !result.generatedAt) throw new Error(result.error ?? "Your data export could not be prepared.");
      let emailTemplate = null;
      try {
        const saved = window.localStorage.getItem(EMAIL_TEMPLATE_STORAGE_KEY);
        emailTemplate = parseEmailTemplateSettings(saved ? JSON.parse(saved) : null);
      } catch {
        emailTemplate = parseEmailTemplateSettings(null);
      }
      const blob = new Blob([JSON.stringify({ ...result, emailTemplate }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "warmpath-data-export.json";
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportedAt(result.generatedAt);
      setNotice("Your JSON export downloaded. It excludes OAuth tokens and SMTP passwords.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your data export could not be prepared.");
    } finally {
      setBusy("");
    }
  }

  async function beginGuide(mode: "walkthrough" | "introduction") {
    const saved = await savePatch({ walkthroughCompleted: false }, "guide");
    if (!saved) return;
    setGuideStep(0);
    setGuide(mode);
  }

  async function endGuide(completed: boolean) {
    setGuide(null);
    if (completed) await savePatch({ walkthroughCompleted: true }, "guide-complete");
  }

  async function deleteAccount() {
    if (!security || confirmation.trim().toLowerCase() !== security.loginEmail.toLowerCase()) return;
    setBusy("delete");
    setError("");
    try {
      const response = await fetch("/api/settings/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation }),
      });
      const result = await response.json() as { error?: string; deleted?: boolean };
      if (!response.ok || !result.deleted) throw new Error(result.error ?? "Account deletion could not be completed.");
      for (const key of Object.keys(window.localStorage)) {
        if (key === EMAIL_TEMPLATE_STORAGE_KEY || key.startsWith("warmpath.read-notifications.")) window.localStorage.removeItem(key);
      }
      setNotice("Account data was deleted. Signing out of this browser…");
      window.setTimeout(onSignOut, 500);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Account deletion could not be completed.");
      setBusy("");
    }
  }

  const portalTarget = typeof document === "undefined" ? null : document.body;
  if (!isOpen || !portalTarget) return null;

  return createPortal(
    <div className="fixed inset-0 z-[110] grid place-items-center overflow-y-auto bg-slate-950/50 p-3 sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !guide) closeSettings(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="account-settings-title" className="my-3 max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 text-[var(--foreground)] shadow-2xl sm:my-6 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">Your account</p>
            <h2 id="account-settings-title" className="mt-1 text-2xl font-semibold tracking-tight">Settings</h2>
            <p className="mt-1 text-sm leading-6 text-[var(--muted)]">Manage your profile, outreach preferences, and account data.</p>
          </div>
          <button type="button" onClick={closeSettings} aria-label="Close settings" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-muted)]"><X size={18} /></button>
        </div>

        {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}
        {notice && <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{notice}</p>}

        <div className="mt-5 space-y-4">
          <section className="rounded-2xl border border-[var(--border)] p-4 sm:p-5">
            <h3 className="font-semibold">Account / Profile</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">Name
                <input className={surfaceInput} value={account.name} maxLength={100} onChange={(event) => setAccount((current) => ({ ...current, name: event.target.value }))} autoComplete="name" />
              </label>
              <label className="text-sm font-medium">Signature email
                <input className={surfaceInput} type="email" value={account.email} maxLength={254} onChange={(event) => setAccount((current) => ({ ...current, email: event.target.value }))} autoComplete="email" />
              </label>
              <label className="text-sm font-medium sm:col-span-2">School name
                <input className={surfaceInput} value={account.schoolName} maxLength={160} placeholder="Birsa Institute of Technology, Sindri" onChange={(event) => setAccount((current) => ({ ...current, schoolName: event.target.value }))} />
              </label>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={primaryButton} disabled={Boolean(busy)} onClick={() => void savePatch({ name: account.name, email: account.email, schoolName: account.schoolName }, "profile")}>{busy === "profile" ? "Saving…" : "Save profile settings"}</button>
              <button type="button" className={secondaryButton} onClick={() => { closeSettings(); router.push("/profile"); }}>Edit resume &amp; full profile</button>
              <button type="button" className={secondaryButton} onClick={() => setShowSecurity((value) => !value)}><ShieldCheck size={16} /> Manage security</button>
              <button type="button" className={secondaryButton} onClick={onSignOut}><X size={16} /> This browser: sign out</button>
            </div>
            {showSecurity && (
              <div className="mt-4 rounded-xl bg-[var(--surface-muted)] p-4 text-sm">
                <h4 className="font-semibold">Security &amp; sign-in status</h4>
                {security ? <ul className="mt-2 space-y-1.5 text-[var(--muted)]">
                  <li>Google sign-in: <strong className="text-[var(--foreground)]">{security.googleSignIn ? "Connected" : "Not connected"}</strong> ({security.loginEmail})</li>
                  <li>Encrypted Google token stored: <strong className="text-[var(--foreground)]">{security.googleTokenStored ? "Yes" : "No"}</strong></li>
                  <li>Optional SMTP: <strong className="text-[var(--foreground)]">{security.smtpConfigured ? `Connected as ${security.smtpEmail}` : "Not configured"}</strong></li>
                  <li>Google Calendar permissions: <strong className="text-[var(--foreground)]">Not requested</strong>; WarmPath uses shareable Calendar event links.</li>
                  {security.tokenExpiresAt && <li>Stored Google token expiry: <time dateTime={security.tokenExpiresAt}>{new Date(security.tokenExpiresAt).toISOString()}</time></li>}
                </ul> : <p className="mt-2 text-[var(--muted)]">Security details are unavailable while disconnected. Your saved settings remain available in this browser.</p>}
                <p className="mt-3 text-xs leading-5 text-[var(--muted)]">Your login email remains your Google identity and the only address allowed in Test Mode. The signature email is used in newly generated drafts.</p>
              </div>
            )}

            <div className="mt-4 flex flex-col gap-3 border-t border-[var(--border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="text-sm font-semibold">Matching signals</p><p className="text-xs leading-5 text-[var(--muted)]">Turn off profile and school signals when you prefer a neutral contact list.</p></div>
              <label className="inline-flex shrink-0 items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={account.preferences.matchingEnabled} disabled={Boolean(busy)} onChange={(event) => void savePatch({ matchingEnabled: event.target.checked }, "matching")} className="h-4 w-4 accent-emerald-900" />
                {account.preferences.matchingEnabled ? "On" : "Off"}
              </label>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button type="button" className={secondaryButton} onClick={() => void beginGuide("walkthrough")} disabled={Boolean(busy)}>Start walkthrough</button>
              <button type="button" className={secondaryButton} onClick={() => void beginGuide("introduction")} disabled={Boolean(busy)}>Start introduction</button>
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--border)] p-4 sm:p-5">
            <h3 className="font-semibold">Outreach</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[var(--surface-muted)] p-4">
                <p className="text-sm font-semibold">Email sending</p>
                <p className="mt-1 text-xs text-[var(--muted)]">{security?.smtpConfigured ? `Connected · ${security.smtpEmail}` : "Not connected · Gmail compose is still available"}</p>
                <button type="button" className={`${secondaryButton} mt-3`} onClick={() => { onClose(); router.push("/review?setup=1"); }}>{security?.smtpConfigured ? "Manage email connection" : "Connect email"}</button>
              </div>
              <div className="rounded-xl bg-[var(--surface-muted)] p-4">
                <p className="text-sm font-semibold">Calendar links</p>
                <p className="mt-1 text-xs text-[var(--muted)]">No calendar permission is needed; links open Google Calendar to create an event.</p>
                <p className="mt-3 text-xs font-medium text-[var(--muted)]">Status: {account.preferences.calendarEnabled ? "Calendar links enabled" : "Calendar links disabled"}</p>
                <button type="button" className={`${secondaryButton} mt-2`} disabled={Boolean(busy)} onClick={() => void savePatch({ calendarEnabled: !account.preferences.calendarEnabled }, "calendar")}>
                  {account.preferences.calendarEnabled ? "Disable calendar links" : "Connect calendar"}
                </button>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">Weekly hours
                <input type="number" min={0} max={168} step={1} className={surfaceInput} value={account.preferences.weeklyHours} onChange={(event) => setAccount((current) => ({ ...current, preferences: { ...current.preferences, weeklyHours: Number(event.target.value) } }))} />
              </label>
              <label className="text-sm font-medium">Weekly coffee chat goal
                <input type="number" min={0} max={30} step={1} className={surfaceInput} value={account.preferences.weeklyCoffeeChatGoal} onChange={(event) => setAccount((current) => ({ ...current, preferences: { ...current.preferences, weeklyCoffeeChatGoal: Number(event.target.value) } }))} />
              </label>
            </div>
            <button type="button" className={`${secondaryButton} mt-3`} disabled={Boolean(busy)} onClick={() => void savePatch({ weeklyHours: account.preferences.weeklyHours, weeklyCoffeeChatGoal: account.preferences.weeklyCoffeeChatGoal }, "outreach")}>{busy === "outreach" ? "Saving…" : "Save outreach goals"}</button>
            <div className="mt-4 border-t border-[var(--border)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><p className="text-sm font-semibold">Add past chats</p><p className="text-xs leading-5 text-[var(--muted)]">Exclude people you have already met from future draft generation.</p></div>
                <button type="button" className={secondaryButton} onClick={() => void loadPastChats()}>{showPastChats ? "Hide past chats" : "Manage past chats"}</button>
              </div>
              {showPastChats && <div className="mt-3">
                <form onSubmit={(event) => void addPastChat(event)} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <input className={surfaceInput} aria-label="Past chat person's name" required maxLength={100} value={pastChatName} onChange={(event) => setPastChatName(event.target.value)} placeholder="Name" />
                  <input className={surfaceInput} aria-label="Past chat person's email" required type="email" value={pastChatEmail} onChange={(event) => setPastChatEmail(event.target.value)} placeholder="Email address" />
                  <button type="submit" className={primaryButton} disabled={busy === "past-chat"}>{busy === "past-chat" ? "Saving…" : "Add past chat"}</button>
                </form>
                {pastChats.length > 0 ? <ul className="mt-3 divide-y divide-[var(--border)]">
                  {pastChats.map((chat) => <li key={chat.id} className="flex items-center justify-between gap-3 py-2 text-sm"><span className="min-w-0"><strong className="block truncate">{chat.name}</strong><span className="block truncate text-xs text-[var(--muted)]">{chat.email}</span></span><button type="button" className="rounded-full p-2 text-[var(--muted)] hover:bg-rose-50 hover:text-rose-700" aria-label={`Remove ${chat.name} from past chats`} disabled={busy === `remove-${chat.id}`} onClick={() => void removePastChat(chat.id)}><X size={16} /></button></li>)}
                </ul> : <p className="mt-3 text-sm text-[var(--muted)]">No past chats recorded yet.</p>}
              </div>}
            </div>
            <div className="mt-4 border-t border-[var(--border)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><p className="text-sm font-semibold">Unsubscribed addresses</p><p className="text-xs leading-5 text-[var(--muted)]">People who opted out are blocked from live sending automatically.</p></div>
                <button type="button" className={secondaryButton} onClick={() => void loadSuppressions()}>{showSuppressions ? "Hide list" : "View opt-outs"}</button>
              </div>
              {showSuppressions && (suppressions.length > 0 ? <ul className="mt-3 divide-y divide-[var(--border)]">
                {suppressions.map((entry) => <li key={entry.id} className="flex items-center justify-between gap-3 py-2 text-sm"><span className="min-w-0"><strong className="block truncate">{entry.email}</strong><span className="block truncate text-xs text-[var(--muted)]">{entry.reason === "unsubscribed" ? "Unsubscribed" : entry.reason} · {new Date(entry.createdAt).toLocaleDateString()}</span></span></li>)}
              </ul> : <p className="mt-3 text-sm text-[var(--muted)]">No one has unsubscribed from your outreach.</p>)}
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--border)] p-4 sm:p-5">
            <h3 className="font-semibold">Data &amp; deletion</h3>
            <p className="mt-1 text-sm leading-6 text-[var(--muted)]">Prepare a copy of your profile, preferences, templates, contacts, drafts, and notes. OAuth and SMTP secrets are never included.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={primaryButton} disabled={Boolean(busy)} onClick={() => void prepareExport()}>{busy === "export" ? <><LoaderCircle size={16} className="animate-spin" />Preparing…</> : <><Download size={16} />Prepare data file</>}</button>
              <button type="button" className={secondaryButton} disabled={Boolean(busy)} onClick={() => void checkExportStatus()}>{busy === "status" ? "Checking…" : "Check status"}</button>
            </div>
            <p className="mt-2 text-xs text-[var(--muted)]">{exportedAt ? `Most recent export: ${new Date(exportedAt).toISOString()}` : "No export generated yet."}</p>
            <div className="mt-4 border-t border-[var(--border)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><p className="text-sm font-semibold text-rose-800">Delete account</p><p className="text-xs leading-5 text-[var(--muted)]">Permanently removes this account, profile, owned contacts, drafts, notes, settings, and saved connections.</p></div>
                <button type="button" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-50" onClick={() => { setShowDelete((value) => !value); setConfirmation(""); }}><Trash2 size={16} />{showDelete ? "Cancel deletion" : "Delete account"}</button>
              </div>
              {showDelete && <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50/60 p-4">
                <p className="text-sm font-semibold text-rose-900">This cannot be undone.</p>
                <p className="mt-1 text-xs leading-5 text-rose-900/80">Type your Google sign-in email, <strong>{security?.loginEmail ?? ""}</strong>, to confirm.</p>
                <input className="mt-3 h-10 w-full rounded-xl border border-rose-200 bg-white px-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-rose-900/20" type="email" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
                <button type="button" className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-full bg-rose-700 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" disabled={Boolean(busy) || !security || confirmation.trim().toLowerCase() !== security.loginEmail.toLowerCase()} onClick={() => void deleteAccount()}>{busy === "delete" ? "Deleting…" : "Permanently delete my account"}</button>
              </div>}
            </div>
          </section>
        </div>

        <div className="mt-5 flex justify-end"><button type="button" className={secondaryButton} onClick={closeSettings}>Close settings</button></div>
      </section>

      {guide && <div className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/60 p-4" role="presentation">
        <section role="dialog" aria-modal="true" aria-labelledby="settings-walkthrough-title" className="w-full max-w-lg rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--foreground)] shadow-2xl">
          <div className="flex items-start justify-between gap-4">
            <div><p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">{guide === "introduction" ? "Introduction" : "Walkthrough"} · Step {guideStep + 1} of 4</p><h3 id="settings-walkthrough-title" className="mt-2 text-2xl font-semibold tracking-tight">{["Share your story", "Find shared signals", "Review every draft", "Track conversations"][guideStep]}</h3></div>
            <button type="button" aria-label="Close guide" className="rounded-full p-2 text-[var(--muted)] hover:bg-[var(--surface-muted)]" onClick={() => void endGuide(false)}><X size={18} /></button>
          </div>
          <p className="mt-3 text-sm leading-6 text-[var(--muted)]">{[
            "Add a resume and a little context. You can edit extracted details any time.",
            "Browse contacts and use school, city, skills, or interests to find a natural reason to connect.",
            "Generate concise drafts, edit the recipient and wording, and choose a safe test or verified live mode.",
            "Record replies, keep relationship notes, and create calendar links when a conversation turns into a coffee chat.",
          ][guideStep]}</p>
          <div className="mt-6 flex justify-between gap-3">
            <button type="button" className={secondaryButton} disabled={guideStep === 0} onClick={() => setGuideStep((step) => Math.max(0, step - 1))}>Back</button>
            {guideStep < 3
              ? <button type="button" className={primaryButton} onClick={() => setGuideStep((step) => Math.min(3, step + 1))}>Next</button>
              : <button type="button" className={primaryButton} onClick={() => void endGuide(true)}><Check size={16} />Finish guide</button>}
          </div>
        </section>
      </div>}
    </div>,
    portalTarget,
  );
}