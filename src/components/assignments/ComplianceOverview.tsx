"use client";

/**
 * What this file does: Displays the manager team compliance view backed by the compliance API.
 * What calls it: src/app/dashboard/manager/page.tsx.
 * What it calls: useTeamCompliance() and formatDate().
 * What a junior engineer would likely get wrong: Reducing everything to a single percentage and hiding which learner/course rows actually need action.
 */
import { useTeamCompliance } from "@/hooks/useTeamCompliance";
import { formatDate } from "@/lib/utils";

export function ComplianceOverview() {
  const { data, isLoading, error } = useTeamCompliance();

  if (isLoading) {
    return <p className="text-sm text-ink/70">Loading team compliance...</p>;
  }

  if (error) {
    return <p className="text-sm text-danger">Unable to load compliance: {error.message}</p>;
  }

  return (
    <div className="space-y-5">
      {data?.map((row) => (
        <section key={row.userId} className="rounded-3xl border border-ink/10 bg-white/80 p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-2xl">{row.userName}</h3>
              <p className="text-sm text-ink/65">
                {row.compliantCount} compliant | {row.expiringSoonCount} expiring soon | {row.overdueCount} overdue
              </p>
            </div>
            <div className="rounded-2xl bg-signal/10 px-4 py-2 text-sm text-signal">
              {row.enrollments.length} tracked enrollments
            </div>
          </div>
          <div className="mt-4 overflow-hidden rounded-2xl border border-ink/10">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper">
                <tr>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Due Date</th>
                </tr>
              </thead>
              <tbody>
                {row.enrollments.map((enrollment) => (
                  <tr key={enrollment.id} className="border-t border-ink/10">
                    <td className="px-4 py-3">{enrollment.course.title}</td>
                    <td className="px-4 py-3">{enrollment.status}</td>
                    <td className="px-4 py-3">{formatDate(enrollment.dueDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}

// ⚠️ SENIOR NOTE: Manager dashboards should preserve row-level evidence so teams can act, not just admire aggregate numbers.
