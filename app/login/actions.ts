"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AuthField = "email" | "password" | "confirm";

export type AuthState = {
  message: string;
  tone: "error" | "info";
  /** When set, the message belongs under that input instead of the form footer. */
  field?: AuthField;
} | null;

type SupabaseError = { code?: string; message: string };

const MIN_PASSWORD = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Supabase's raw messages are written for developers. These are the codes we
 * can act on; anything else falls through to the provider message.
 */
const ERROR_COPY: Record<string, { message: string; field?: AuthField }> = {
  invalid_credentials: { message: "Email or password is incorrect." },
  email_not_confirmed: {
    message: "Confirm your email first — check your inbox.",
    field: "email",
  },
  user_already_exists: {
    message: "That email is already registered. Sign in instead.",
    field: "email",
  },
  email_exists: {
    message: "That email is already registered. Sign in instead.",
    field: "email",
  },
  weak_password: { message: "Use at least 8 characters.", field: "password" },
  same_password: {
    message: "Choose a password you haven't used here before.",
    field: "password",
  },
  over_email_send_rate_limit: {
    message: "Too many emails sent. Wait an hour and try again.",
  },
  over_request_rate_limit: {
    message: "Too many attempts. Wait a few minutes and try again.",
  },
  email_address_invalid: {
    message: "That email address doesn't look valid.",
    field: "email",
  },
  validation_failed: {
    message: "Check the email address and try again.",
    field: "email",
  },
};

function friendly(error: SupabaseError): AuthState {
  const copy = error.code ? ERROR_COPY[error.code] : undefined;
  return {
    message: copy?.message ?? error.message,
    field: copy?.field,
    tone: "error",
  };
}

/** `origin` is absent behind some proxies; fall back to the forwarded host. */
async function siteOrigin(): Promise<string> {
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;

  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

function readEmail(formData: FormData): string {
  return String(formData.get("email") ?? "").trim().toLowerCase();
}

function readPassword(formData: FormData): string {
  return String(formData.get("password") ?? "");
}

export async function signIn(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = readEmail(formData);
  const password = readPassword(formData);

  if (!EMAIL_PATTERN.test(email)) {
    return { message: "Enter a valid email address.", tone: "error", field: "email" };
  }
  if (!password) {
    return { message: "Enter your password.", tone: "error", field: "password" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return friendly(error);

  // Outside any try/catch: redirect() signals by throwing NEXT_REDIRECT.
  redirect("/dashboard");
}

export async function signUp(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = readEmail(formData);
  const password = readPassword(formData);
  const confirm = String(formData.get("confirm") ?? "");

  if (!EMAIL_PATTERN.test(email)) {
    return { message: "Enter a valid email address.", tone: "error", field: "email" };
  }
  if (password.length < MIN_PASSWORD) {
    return {
      message: `Use at least ${MIN_PASSWORD} characters.`,
      tone: "error",
      field: "password",
    };
  }
  if (password !== confirm) {
    return { message: "Passwords don't match.", tone: "error", field: "confirm" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${await siteOrigin()}/auth/confirm` },
  });
  if (error) return friendly(error);

  // Confirmation is off, so a session comes straight back. If it is ever
  // turned back on, tell the user to check their inbox instead of pretending.
  if (data.session) redirect("/dashboard");

  return {
    message: "Account created. Check your email to confirm, then sign in.",
    tone: "info",
  };
}

export async function requestReset(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = readEmail(formData);
  if (!EMAIL_PATTERN.test(email)) {
    return { message: "Enter a valid email address.", tone: "error", field: "email" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    // The email template can point at /auth/confirm directly (token_hash) or
    // use the default ConfirmationURL, which returns here with a PKCE code.
    redirectTo: `${await siteOrigin()}/auth/confirm?next=/auth/set-password`,
  });

  // Rate limits are the only failure worth surfacing: reporting "no such
  // account" would leak which emails are registered.
  if (
    error?.code === "over_email_send_rate_limit" ||
    error?.code === "over_request_rate_limit"
  ) {
    return friendly(error);
  }

  return {
    message: "If that email has an account, a reset link is on its way.",
    tone: "info",
  };
}

export async function updatePassword(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const password = readPassword(formData);
  const confirm = String(formData.get("confirm") ?? "");

  if (password.length < MIN_PASSWORD) {
    return {
      message: `Use at least ${MIN_PASSWORD} characters.`,
      tone: "error",
      field: "password",
    };
  }
  if (password !== confirm) {
    return { message: "Passwords don't match.", tone: "error", field: "confirm" };
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) {
    return {
      message: "That reset link expired. Request a new one.",
      tone: "error",
    };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return friendly(error);

  redirect("/dashboard");
}

export async function sendMagicLink(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = readEmail(formData);
  if (!EMAIL_PATTERN.test(email)) {
    return { message: "Enter a valid email address.", tone: "error", field: "email" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${await siteOrigin()}/auth/confirm` },
  });

  if (error) return friendly(error);
  return { message: `Link sent to ${email}. Check your inbox.`, tone: "info" };
}
