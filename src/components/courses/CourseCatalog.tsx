"use client";

/**
 * What this file does: Renders the learner-visible course catalog pulled from the API.
 * What calls it: src/app/dashboard/learner/page.tsx.
 * What it calls: useCourses() and formatDate() indirectly for display helpers.
 * What a junior engineer would likely get wrong: Moving publish-state filtering into the component instead of keeping visibility rules on the server.
 */
import { useCourses } from "@/hooks/useCourses";

export function CourseCatalog() {
  const { data, isLoading, error } = useCourses();

  if (isLoading) {
    return <p className="text-sm text-ink/70">Loading courses...</p>;
  }

  if (error) {
    return <p className="text-sm text-danger">Unable to load courses: {error.message}</p>;
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {data?.map((course) => (
        <article key={course.id} className="rounded-3xl border border-ink/10 bg-white/80 p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-signal">{course.category}</p>
              <h3 className="mt-2 font-display text-2xl">{course.title}</h3>
            </div>
            <span className="rounded-full bg-ink px-3 py-1 text-xs text-white">{course.status}</span>
          </div>
          <p className="mt-3 text-sm leading-6 text-ink/75">{course.description}</p>
          <div className="mt-4 flex gap-3 text-sm text-ink/70">
            <span>{course.estimatedMinutes} min</span>
            <span>
              {course.recertificationMonths ? `Renews every ${course.recertificationMonths} months` : "No expiry"}
            </span>
          </div>
        </article>
      ))}
    </div>
  );
}

// ⚠️ SENIOR NOTE: Components should render the server's access decisions, not re-implement them with client-only filtering.
