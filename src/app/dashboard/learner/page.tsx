import { CourseCatalog } from "@/components/courses/CourseCatalog";
import { AppShell } from "@/components/layout/AppShell";
import { getServerSession } from "@/lib/auth/session";

export default async function LearnerDashboardPage() {
  const session = await getServerSession();

  return (
    <AppShell title="Learner Catalog" session={session}>
      <section className="mb-6 rounded-[2rem] border border-ink/10 bg-white/75 p-6 shadow-sm">
        <h1 className="font-display text-4xl">Learner Dashboard</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-ink/72">
          The learner flow keeps business rules on the server: the UI only renders course data, while
          assessment scoring, completion state, due dates, and certificate issuance stay in the service layer.
        </p>
      </section>
      <CourseCatalog />
    </AppShell>
  );
}
