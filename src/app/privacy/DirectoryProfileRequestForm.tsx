"use client";

import { useState, type FormEvent } from "react";

export function DirectoryProfileRequestForm() {
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error: boolean } | null>(null);

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    setSubmitting(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/directory-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setFeedback({ message: result.error ?? "The request could not be recorded. Please try again.", error: true });
        return;
      }

      form.reset();
      setFeedback({ message: "Your request was recorded for manual review. Public listings are not changed automatically.", error: false });
    } catch {
      setFeedback({ message: "The request could not be sent. Check your connection and try again.", error: true });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="directory-request-form" onSubmit={submitRequest}>
      <label>
        Request
        <select name="requestType" defaultValue="REMOVE">
          <option value="REMOVE">Remove my profile</option>
          <option value="CLAIM">Claim or correct my profile</option>
        </select>
      </label>
      <div className="directory-request-fields">
        <label>
          Your name
          <input name="name" type="text" maxLength={120} autoComplete="name" required />
        </label>
        <label>
          Reply email
          <input name="email" type="email" maxLength={254} autoComplete="email" required />
        </label>
      </div>
      <label>
        Profile link (optional)
        <input name="profileUrl" type="url" maxLength={500} placeholder="https://…" />
      </label>
      <label>
        Profile details
        <textarea name="message" minLength={8} maxLength={1500} rows={3} placeholder="Share the directory name/company or the correction you’re requesting." required />
      </label>
      <div className="directory-request-honeypot" aria-hidden="true">
        <label>Leave this field empty<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <button type="submit" disabled={submitting}>{submitting ? "Submitting…" : "Submit request"}</button>
      {feedback && <p className={feedback.error ? "directory-request-feedback is-error" : "directory-request-feedback"} role={feedback.error ? "alert" : "status"}>{feedback.message}</p>}
    </form>
  );
}