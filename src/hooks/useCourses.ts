"use client";

/**
 * What this file does: Fetches the course catalog for the active actor through React Query.
 * What calls it: src/components/courses/CourseCatalog.tsx.
 * What it calls: apiFetch() and useQuery().
 * What a junior engineer would likely get wrong: Embedding raw fetch logic in components and making data flow harder to reuse or test.
 */
import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api/client";

type Course = {
  id: string;
  title: string;
  description: string;
  status: string;
  category: string;
  estimatedMinutes: number;
  recertificationMonths: number | null;
};

export function useCourses() {
  return useQuery({
    queryKey: ["courses"],
    queryFn: () => apiFetch<Course[]>("/api/courses")
  });
}

// ⚠️ SENIOR NOTE: Hooks are a cleaner reuse point than components for network behavior because UI can change more often than data dependencies.
