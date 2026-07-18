import { ComplianceOverview } from "@/components/assignments/ComplianceOverview";
import { AppShell } from "@/components/layout/AppShell";
import { getServerSession } from "@/lib/auth/session";

export default async function ManagerDashboardPage() {
  const session = await getServerSession();

  return (
    <AppShell title="Manager Compliance View" session={session}>
      <section className="mb-6 rounded-[2rem] border border-ink/10 bg-white/75 p-6 shadow-sm">
        <h1 className="font-display text-4xl">Manager Dashboard</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-ink/72">
          This dashboard leans on `GET /api/team/compliance`, which walks through session auth,
          centralized role checks, tenant-scoped repository queries, and a derived compliance summary.
        </p>
      </section>
      <ComplianceOverview />
    </AppShell>
  );
}
