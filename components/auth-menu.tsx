"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { signOut } from "@/app/actions";
import { createClient } from "@/lib/supabase/client";

export function AuthMenu() {
  const [email, setEmail] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let ignore = false;

    void supabase.auth.getClaims().then(({ data }) => {
      if (ignore) return;
      setEmail((data?.claims.email as string | undefined) ?? null);
      setLoaded(true);
    });

    return () => {
      ignore = true;
    };
  }, []);

  // Same height as the real menu, so the header doesn't shift.
  if (!loaded) return <div className="h-8 w-20" aria-hidden="true" />;

  if (!email) {
    return (
      <Link
        href="/login"
        className="rounded-md px-3 py-1.5 text-sm text-[var(--text-muted)] transition-colors duration-150 hover:text-[var(--text)]"
      >
        Sign in
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <span className="hidden max-w-[180px] truncate text-sm text-[var(--text-muted)] sm:block">
        {email}
      </span>
      <form action={signOut}>
        <button
          type="submit"
          className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
        >
          Sign out
        </button>
      </form>
    </div>
  );
}
