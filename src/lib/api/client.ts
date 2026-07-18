/**
 * What this file does: Provides a small fetch wrapper for client-side hooks, including the demo session header.
 * What calls it: React Query hooks in src/hooks/*.
 * What it calls: window.fetch.
 * What a junior engineer would likely get wrong: Duplicating header and JSON parsing logic in every hook until auth behavior drifts.
 */
function getDemoSessionToken() {
  if (typeof document === "undefined") {
    return "manager";
  }

  const cookie = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith("demo_session="))
    ?.split("=")[1];

  return cookie ?? "manager";
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      "x-demo-session": getDemoSessionToken(),
      ...init?.headers
    }
  });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.error?.message ?? "Request failed.");
  }

  return payload.data as T;
}

// ⚠️ SENIOR NOTE: Centralizing transport details helps keep auth-header changes from becoming a hunt across many hooks.
