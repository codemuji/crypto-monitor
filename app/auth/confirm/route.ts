import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Email link handler for magic links, signup confirmations and password
 * recovery. Two shapes arrive here:
 *
 * - `token_hash` + `type`: our own templates link straight to this route, and
 *   verifying the hash server-side works even when the email is opened in a
 *   different browser than the one that requested it (no PKCE verifier cookie).
 * - `code`: the default Supabase templates go through /auth/v1/verify, which
 *   redirects back here with a PKCE code. Handled so the flow still works if a
 *   template is left untouched.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const code = searchParams.get("code");
  const type = searchParams.get("type") as EmailOtpType | null;

  const nextParam = searchParams.get("next");
  const next =
    nextParam?.startsWith("/") === true
      ? nextParam
      : type === "recovery"
        ? "/auth/set-password"
        : "/dashboard";

  // An expired recovery link should land on the reset form, not on sign in.
  const errorUrl = (message: string) =>
    type === "recovery"
      ? `${origin}/login?mode=reset&error=${encodeURIComponent(message)}`
      : `${origin}/login?error=${encodeURIComponent(message)}`;

  const supabase = await createClient();

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    return NextResponse.redirect(errorUrl(error.message));
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    return NextResponse.redirect(errorUrl(error.message));
  }

  return NextResponse.redirect(errorUrl("Invalid or expired link."));
}
