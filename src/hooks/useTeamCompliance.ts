"use client";

/**
 * What this file does: Fetches the manager compliance summary for direct reports.
 * What calls it: src/components/assignments/ComplianceOverview.tsx.
 * What it calls: apiFetch() and useQuery().
 * What a junior engineer would likely get wrong: Fetching org-wide compliance from the client and trying to filter it locally.
 */
import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api/client";

type TeamComplianceRow = {
  userId: string;
  userName: string;
  compliantCount: number;
  overdueCount: number;
  expiringSoonCount: number;
  enrollments: Array<{
    id: string;
    status: string;
    dueDate: string | null;
    course: { title: string };
  }>;
};

export function useTeamCompliance() {
  return useQuery({
    queryKey: ["team-compliance"],
    queryFn: () => apiFetch<TeamComplianceRow[]>("/api/team/compliance")
  });
}

// ⚠️ SENIOR NOTE: Query keys are part of the data contract; weak keys make later invalidation and cache debugging much harder.
