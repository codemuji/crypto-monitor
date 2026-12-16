"use client";

import type { AuthField, AuthState } from "@/app/login/actions";

export const LABEL = "text-xs font-medium text-[var(--text-muted)]";

export const INPUT =
  "w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none transition-colors duration-150 placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]";

export const BUTTON =
  "mt-1 flex h-9 w-full items-center justify-center rounded-md bg-[var(--accent)] px-4 text-sm font-medium text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.98] disabled:opacity-60";

export function FieldError({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="mt-1 text-xs text-[var(--down)]">{message}</p>;
}

export function Feedback({ state }: { state: AuthState }) {
  if (!state) return null;
  return (
    <p
      role="status"
      className={`mt-3 text-sm ${
        state.tone === "error" ? "text-[var(--down)]" : "text-[var(--text-muted)]"
      }`}
    >
      {state.message}
    </p>
  );
}

/** The message for one input, or null when the error belongs elsewhere. */
export function fieldMessage(state: AuthState, field: AuthField): string | null {
  return state?.field === field ? state.message : null;
}

/** The message that belongs to the form rather than a single input. */
export function formMessage(state: AuthState): AuthState {
  return state && !state.field ? state : null;
}

export function PasswordField({
  name,
  label,
  autoComplete,
  error,
  show,
  onToggle,
}: {
  name: "password" | "confirm";
  label: string;
  autoComplete: "current-password" | "new-password";
  error: string | null;
  show: boolean;
  onToggle: () => void;
}) {
  return (
    <div>
      <label htmlFor={name} className={LABEL}>
        {label}
      </label>
      <div className="relative mt-1">
        <input
          id={name}
          name={name}
          type={show ? "text" : "password"}
          required
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          className={`${INPUT} pr-14`}
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-1 top-1 h-8 rounded px-2 text-xs text-[var(--text-muted)] transition-colors duration-150 hover:text-[var(--text)]"
        >
          {show ? "Hide" : "Show"}
        </button>
      </div>
      <FieldError message={error} />
    </div>
  );
}
