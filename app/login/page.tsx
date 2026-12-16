"use client";

import { Suspense, useActionState, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BUTTON,
  Feedback,
  FieldError,
  INPUT,
  LABEL,
  PasswordField,
  fieldMessage,
  formMessage,
} from "@/components/auth-fields";
import {
  requestReset,
  sendMagicLink,
  signIn,
  signUp,
} from "./actions";

type Mode = "signin" | "signup" | "reset" | "link";

const COPY: Record<
  Mode,
  { title: string; subtitle: string; submit: string; pending: string }
> = {
  signin: {
    title: "Sign in",
    subtitle: "Use your email and password.",
    submit: "Sign in",
    pending: "Signing in",
  },
  signup: {
    title: "Create account",
    subtitle: "Pick an email and a password.",
    submit: "Create account",
    pending: "Creating account",
  },
  reset: {
    title: "Reset password",
    subtitle: "We'll email you a link to set a new one.",
    submit: "Send reset link",
    pending: "Sending",
  },
  link: {
    title: "Email sign-in link",
    subtitle: "No password needed — we'll email you a link.",
    submit: "Email me a link",
    pending: "Sending",
  },
};

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-10">
      <Suspense fallback={null}>
        <AuthCard />
      </Suspense>
    </main>
  );
}

function AuthCard() {
  const params = useSearchParams();
  const queryError = params.get("error");

  const [mode, setMode] = useState<Mode>(() =>
    params.get("mode") === "reset" ? "reset" : "signin",
  );
  const [email, setEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [signInState, signInAction, signInPending] = useActionState(signIn, null);
  const [signUpState, signUpAction, signUpPending] = useActionState(signUp, null);
  const [resetState, resetAction, resetPending] = useActionState(requestReset, null);
  const [linkState, linkAction, linkPending] = useActionState(sendMagicLink, null);

  const state =
    mode === "signin"
      ? signInState
      : mode === "signup"
        ? signUpState
        : mode === "reset"
          ? resetState
          : linkState;

  const pending =
    mode === "signin"
      ? signInPending
      : mode === "signup"
        ? signUpPending
        : mode === "reset"
          ? resetPending
          : linkPending;

  const copy = COPY[mode];
  const showTabs = mode === "signin" || mode === "signup";
  const togglePassword = () => setShowPassword((shown) => !shown);

  const emailField = (
    <div>
      <label htmlFor="email" className={LABEL}>
        Email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="you@example.com"
        defaultValue={email}
        onChange={(event) => setEmail(event.target.value)}
        aria-invalid={fieldMessage(state, "email") ? true : undefined}
        className={`mt-1 ${INPUT}`}
      />
      <FieldError message={fieldMessage(state, "email")} />
    </div>
  );

  return (
    <div className="w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
      <h1 className="text-xl font-semibold tracking-tight">{copy.title}</h1>
      <p className="mt-1 text-sm text-[var(--text-muted)]">{copy.subtitle}</p>

      {showTabs && (
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-1 text-sm">
          {(
            [
              ["signin", "Sign in"],
              ["signup", "Create account"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              aria-pressed={mode === value}
              className={`h-8 rounded-md transition-colors duration-150 ${
                mode === value
                  ? "bg-[var(--surface-2)] text-[var(--text)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {queryError && (
        <p className="mt-4 rounded-md border border-[var(--border)] px-3 py-2 text-sm text-[var(--down)]">
          {queryError}
        </p>
      )}

      {mode === "signin" && (
        <form action={signInAction} className="mt-5 flex flex-col gap-3">
          {emailField}
          <PasswordField
            name="password"
            label="Password"
            autoComplete="current-password"
            error={fieldMessage(state, "password")}
            show={showPassword}
            onToggle={togglePassword}
          />
          <button
            type="button"
            onClick={() => setMode("reset")}
            className="self-start text-xs text-[var(--text-muted)] underline-offset-4 transition-colors duration-150 hover:text-[var(--text)] hover:underline"
          >
            Forgot password?
          </button>
          <button type="submit" disabled={pending} className={BUTTON}>
            {pending ? `${copy.pending}…` : copy.submit}
          </button>
          <Feedback state={formMessage(state)} />
        </form>
      )}

      {mode === "signup" && (
        <form action={signUpAction} className="mt-5 flex flex-col gap-3">
          {emailField}
          <PasswordField
            name="password"
            label="Password"
            autoComplete="new-password"
            error={fieldMessage(state, "password")}
            show={showPassword}
            onToggle={togglePassword}
          />
          <PasswordField
            name="confirm"
            label="Confirm password"
            autoComplete="new-password"
            error={fieldMessage(state, "confirm")}
            show={showPassword}
            onToggle={togglePassword}
          />
          <button type="submit" disabled={pending} className={BUTTON}>
            {pending ? `${copy.pending}…` : copy.submit}
          </button>
          <Feedback state={formMessage(state)} />
        </form>
      )}

      {mode === "reset" && (
        <form action={resetAction} className="mt-5 flex flex-col gap-3">
          {emailField}
          <button type="submit" disabled={pending} className={BUTTON}>
            {pending ? `${copy.pending}…` : copy.submit}
          </button>
          <Feedback state={formMessage(state)} />
        </form>
      )}

      {mode === "link" && (
        <form action={linkAction} className="mt-5 flex flex-col gap-3">
          {emailField}
          <button type="submit" disabled={pending} className={BUTTON}>
            {pending ? `${copy.pending}…` : copy.submit}
          </button>
          <Feedback state={formMessage(state)} />
        </form>
      )}

      {mode === "signin" ? (
        <div className="mt-5 border-t border-[var(--border)] pt-4">
          <button
            type="button"
            onClick={() => setMode("link")}
            className="text-xs text-[var(--text-muted)] underline-offset-4 transition-colors duration-150 hover:text-[var(--text)] hover:underline"
          >
            Email me a sign-in link instead
          </button>
        </div>
      ) : (
        !showTabs && (
          <button
            type="button"
            onClick={() => setMode("signin")}
            className="mt-5 text-xs text-[var(--text-muted)] underline-offset-4 transition-colors duration-150 hover:text-[var(--text)] hover:underline"
          >
            Back to sign in
          </button>
        )
      )}
    </div>
  );
}
