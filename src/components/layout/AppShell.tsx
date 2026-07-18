/**
 * What this file does: Provides the shared dashboard chrome and active-user context banner.
 * What calls it: Top-level pages under src/app/*.
 * What it calls: formatDate only indirectly through child components.
 * What a junior engineer would likely get wrong: Letting layout code pull business data directly instead of receiving it as props.
 */
import Link from "next/link";

import type { ActorSession } from "@/types/auth";

export function AppShell({
  title,
  session,
  children
}: {
  title: string;
  session: ActorSession | null;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-ink/10 bg-paper/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div>
            <p className="font-display text-2xl font-semibold tracking-tight">Compliance LMS</p>
            <p className="text-sm text-ink/70">{title}</p>
          </div>
          <nav className="flex items-center gap-4 text-sm font-medium">
            <Link href="/">Overview</Link>
            <Link href="/dashboard/manager">Manager</Link>
            <Link href="/dashboard/learner">Learner</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-6 rounded-2xl border border-ink/10 bg-white/70 p-4 shadow-sm">
          <p className="text-sm uppercase tracking-[0.18em] text-ink/50">Active Session</p>
          <p className="mt-1 text-lg font-semibold">
            {session?.name ?? "Guest"} {session ? `(${session.role})` : ""}
          </p>
          <p className="text-sm text-ink/70">
            Organization: {session?.organizationId ?? "platform"} | Email: {session?.email ?? "none"}
          </p>
        </div>
        {children}
      </main>
    </div>
  );
}

// ⚠️ SENIOR NOTE: Keeping session context visible in the UI is a practical way to catch role/tenant bugs early during manual testing.
