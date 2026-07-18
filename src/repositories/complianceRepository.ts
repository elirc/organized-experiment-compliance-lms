/**
 * What this file does: Persists snapshot summaries for manager compliance dashboards and internal job runs.
 * What calls it: src/services/complianceService.ts.
 * What it calls: Prisma complianceSnapshot queries.
 * What a junior engineer would likely get wrong: Treating derived snapshots as source-of-truth and forgetting they can go stale.
 */
import { prisma } from "@/lib/db/prisma";
import type { DbClient } from "@/types/database";

type SnapshotInput = {
  organizationId: string;
  managerUserId: string;
  compliantCount: number;
  overdueCount: number;
  expiringSoonCount: number;
};

export async function createComplianceSnapshot(input: SnapshotInput, db: DbClient = prisma) {
  return db.complianceSnapshot.create({
    data: input
  });
}

export async function listLatestSnapshotsForOrganization(organizationId: string, db: DbClient = prisma) {
  return db.complianceSnapshot.findMany({
    where: {
      // Snapshots summarize tenant data and must stay tenant-isolated just like the source rows they aggregate.
      organizationId
    },
    orderBy: { capturedAt: "desc" },
    take: 10
  });
}

// ⚠️ SENIOR NOTE: Snapshot freshness should be explicit in the UI because stale derived data can hide overdue compliance risk.
