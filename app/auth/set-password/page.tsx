import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SetPasswordForm } from "./set-password-form";

/**
 * Landing page for a recovery link. /auth/confirm has already exchanged the
 * token for a session by the time we get here, so the only failure mode left
 * is an expired link — send the user back to request a fresh one.
 *
 * The session read decides whether to render or redirect, so this route is
 * intentionally blocking rather than streamed.
 */
export const instant = false;

export default async function SetPasswordPage() {
  // Reads the session cookie and decides whether to render or redirect, so it
  // must run per request rather than during prerender.
  await connection();

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims.sub) {
    redirect(
      `/login?mode=reset&error=${encodeURIComponent(
        "That reset link expired. Request a new one.",
      )}`,
    );
  }

  const email = (data.claims.email as string | undefined) ?? null;

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-10">
      <SetPasswordForm email={email} />
    </main>
  );
}
