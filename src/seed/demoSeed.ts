/**
 * What this file does: Documents a representative demo dataset for future seeding.
 * What calls it: No runtime code yet; this is a placeholder for learning and future setup.
 * What it calls: Nothing.
 * What a junior engineer would likely get wrong: Treating seed data as throwaway and failing to keep it aligned with actual workflow assumptions.
 */
export const demoSeedPlan = {
  organizations: ["Acme Manufacturing"],
  users: [
    "Platform Admin",
    "Org Admin",
    "Compliance Manager",
    "Course Author",
    "Two direct-report learners"
  ],
  courses: ["Forklift Safety", "Chemical Handling", "Warehouse Ergonomics"],
  learningPaths: ["New Hire Safety Onboarding"],
  workflows: ["Mandatory assignment", "Learner completion", "Certificate expiry"]
};

// ⚠️ SENIOR NOTE: Representative seed data is part of architecture because unrealistic fixtures hide real permission and state-transition bugs.
