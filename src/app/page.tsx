import Link from "next/link";

import { AppShell } from "@/components/layout/AppShell";
import { getServerSession } from "@/lib/auth/session";

const decisionNotes = [
  {
    title: "Why multi-tenancy is first-class",
    body: "This LMS isolates every organization through explicit organizationId scoping in repositories and actor sessions, because the hardest enterprise bug here is cross-tenant leakage."
  },
  {
    title: "Why Prisma over Drizzle",
    body: "Prisma fits this learning project because the entity graph is broad and relation-heavy; schema readability, nested includes, and generated relation types help more than lower-level SQL control."
  },
  {
    title: "Why REST over tRPC",
    body: "REST keeps request boundaries visible for auth, validation, and role review, which is helpful when you are learning how requests move through a backend-oriented product."
  }
];

export default async function HomePage() {
  const session = await getServerSession();

  return (
    <AppShell title="Architecture Overview" session={session}>
      <section className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="rounded-[2rem] bg-ink px-8 py-10 text-white shadow-xl">
          <p className="text-sm uppercase tracking-[0.25em] text-white/60">Project Summary</p>
          <h1 className="mt-4 max-w-3xl font-display text-5xl leading-tight">
            Learning management with compliance tracking, assignment workflows, and explicit tenant-safe backend boundaries.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-white/72">
            The app supports course authoring, learning paths, bulk assignment, due-date enforcement,
            completion tracking, assessment submission, certification issuance, recertification windows,
            and manager views for team compliance.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              href="/dashboard/manager"
              className="rounded-full bg-signal px-5 py-3 text-sm font-semibold text-white"
            >
              Open Manager Dashboard
            </Link>
            <Link
              href="/dashboard/learner"
              className="rounded-full border border-white/30 px-5 py-3 text-sm font-semibold"
            >
              Open Learner Dashboard
            </Link>
          </div>
        </div>
        <div className="rounded-[2rem] border border-ink/10 bg-white/75 p-8 shadow-sm">
          <p className="text-sm uppercase tracking-[0.18em] text-ink/50">Major Decisions</p>
          <ul className="mt-5 space-y-4 text-sm leading-6 text-ink/75">
            <li>Multi-tenancy applies because enterprise LMS platforms are typically sold org-by-org.</li>
            <li>Prisma is the ORM because this domain has many relations and stateful workflows.</li>
            <li>REST routes keep auth, validation, and service boundaries reviewable for learning.</li>
            <li>Permissions live centrally in `src/lib/permissions`, not in React components.</li>
          </ul>
        </div>
      </section>

      <section className="mt-8 grid gap-5 md:grid-cols-3">
        {decisionNotes.map((note) => (
          <article key={note.title} className="rounded-[2rem] border border-ink/10 bg-white/70 p-6 shadow-sm">
            <h2 className="font-display text-2xl">{note.title}</h2>
            <p className="mt-3 text-sm leading-6 text-ink/72">{note.body}</p>
          </article>
        ))}
      </section>
    </AppShell>
  );
}
