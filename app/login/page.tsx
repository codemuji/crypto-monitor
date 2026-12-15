"use client";

import { Suspense, useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { sendMagicLink } from "./actions";

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4">
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </main>
  );
}

function LoginForm() {
  const [message, formAction, pending] = useActionState(sendMagicLink, null);
  const params = useSearchParams();
  const error = params.get("error");

  const feedback = message ?? error;

  return (
    <div className="w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
      <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-1 text-sm text-[var(--text-muted)]">
        We&apos;ll email you a magic link. No password needed.
      </p>

      <form action={formAction} className="mt-5 flex flex-col gap-3">
        <label htmlFor="email" className="sr-only">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          placeholder="you@example.com"
          className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none transition-colors duration-150 placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:opacity-60"
        >
          {pending ? "Sending…" : "Send magic link"}
        </button>
      </form>

      {feedback && (
        <div className="mt-3 text-sm text-[var(--text-muted)]">
          <p>{feedback}</p>
          {error && (
            <p className="mt-1 text-xs">
              Tip: open the link in the same browser you requested it from.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
