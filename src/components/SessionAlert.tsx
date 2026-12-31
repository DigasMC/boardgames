"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CircleAlert, X } from "lucide-react";
import type { SessionIssue, SessionIssueField } from "@/lib/sessions/validation";

const AUTO_DISMISS_MS = 8000;

type AlertState = { id: number; title: string; issues: SessionIssue[] };

export function useSessionAlert() {
  const [alert, setAlert] = useState<AlertState | null>(null);
  const showAlert = useCallback(
    (issues: SessionIssue[], title = "Finish these before saving") => {
      setAlert({ id: Date.now(), title, issues });
    },
    []
  );
  const dismissAlert = useCallback(() => setAlert(null), []);
  return { alert, showAlert, dismissAlert };
}

function focusField(field: SessionIssueField) {
  const section = document.querySelector<HTMLElement>(
    `[data-session-field="${field}"]`
  );
  if (!section) return;
  section.scrollIntoView({ behavior: "smooth", block: "center" });
  const controls = Array.from(
    section.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement>(
      "input:not([type=checkbox]), select, button[aria-haspopup]"
    )
  );
  const target =
    controls.find(
      (c) =>
        c instanceof HTMLInputElement &&
        (c.validity.badInput || c.value.trim() === "")
    ) ?? controls[0];
  target?.focus({ preventScroll: true });
}

/** Short floating alert listing what a session form is missing. */
export function SessionAlert({
  alert,
  onDismiss,
}: {
  alert: AlertState | null;
  onDismiss: () => void;
}) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!alert || paused) return;
    const timer = window.setTimeout(onDismiss, AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [alert, paused, onDismiss]);

  useEffect(() => {
    if (!alert) setPaused(false);
  }, [alert]);

  if (!alert) return null;

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(6.25rem+env(safe-area-inset-bottom,0px))] z-[60] flex justify-center px-4 md:bottom-6 md:left-64">
      <div
        key={alert.id}
        role="alert"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-xl border border-error/20 bg-error-container p-4 text-on-error-container shadow-lg"
      >
        <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-bold">{alert.title}</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {alert.issues.map((issue) => (
              <li key={issue.message}>{issue.message}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => {
              const first = alert.issues[0];
              onDismiss();
              if (first) focusField(first.field);
            }}
            className="mt-2 font-bold underline underline-offset-2"
          >
            Take me there
          </button>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss alert"
          className="-m-1 rounded-md p-1 transition-colors hover:bg-error/10"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>,
    document.body
  );
}
