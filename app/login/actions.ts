"use server";

import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";

export async function sendMagicLink(
  _prev: string | null,
  formData: FormData,
): Promise<string> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return "Enter your email address.";

  const supabase = await createClient();
  const origin = (await headers()).get("origin") ?? "http://localhost:3000";

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });

  if (error) return error.message;
  return `Magic link sent to ${email}. Check your inbox.`;
}
