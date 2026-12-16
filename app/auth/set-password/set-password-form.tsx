"use client";

import { useActionState, useState } from "react";
import {
  BUTTON,
  Feedback,
  PasswordField,
  fieldMessage,
  formMessage,
} from "@/components/auth-fields";
import { updatePassword } from "@/app/login/actions";

export function SetPasswordForm({ email }: { email: string | null }) {
  const [state, action, pending] = useActionState(updatePassword, null);
  const [showPassword, setShowPassword] = useState(false);
  const togglePassword = () => setShowPassword((shown) => !shown);

  return (
    <div className="w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
      <h1 className="text-xl font-semibold tracking-tight">Set a new password</h1>
      <p className="mt-1 text-sm text-[var(--text-muted)]">
        {email ? `Signed in as ${email}.` : "Choose a new password for your account."}
      </p>

      <form action={action} className="mt-5 flex flex-col gap-3">
        <PasswordField
          name="password"
          label="New password"
          autoComplete="new-password"
          error={fieldMessage(state, "password")}
          show={showPassword}
          onToggle={togglePassword}
        />
        <PasswordField
          name="confirm"
          label="Confirm new password"
          autoComplete="new-password"
          error={fieldMessage(state, "confirm")}
          show={showPassword}
          onToggle={togglePassword}
        />
        <button type="submit" disabled={pending} className={BUTTON}>
          {pending ? "Saving…" : "Set password"}
        </button>
        <Feedback state={formMessage(state)} />
      </form>
    </div>
  );
}
