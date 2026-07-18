/**
 * What this file does: Reads tenant-scoped user and team membership data used by assignment and manager compliance flows.
 * What calls it: src/services/assignmentService.ts and src/services/complianceService.ts.
 * What it calls: Prisma user queries through the shared db client.
 * What a junior engineer would likely get wrong: Querying direct reports by managerId without also scoping the organization, which leaks people across tenants.
 */
import { prisma } from "@/lib/db/prisma";
import type { DbClient } from "@/types/database";

export async function findUsersByIds(organizationId: string, userIds: string[], db: DbClient = prisma) {
  return db.user.findMany({
    where: {
      // Tenant scope lives here so bulk assignment cannot accidentally target another organization.
      organizationId,
      id: { in: userIds },
      isActive: true
    },
    orderBy: { name: "asc" }
  });
}

export async function findManagerTeam(organizationId: string, managerUserId: string, db: DbClient = prisma) {
  return db.user.findMany({
    where: {
      // Team visibility is tenant-owned data; managerId alone is never enough isolation.
      organizationId,
      managerId: managerUserId,
      isActive: true
    },
    orderBy: { name: "asc" }
  });
}

// ⚠️ SENIOR NOTE: Org scoping bugs on identity queries are especially dangerous because every downstream query may trust the returned user list.
