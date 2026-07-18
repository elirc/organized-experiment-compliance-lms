"use client";

/**
 * What this file does: Creates the React Query client used by interactive dashboard components.
 * What calls it: src/app/layout.tsx.
 * What it calls: QueryClientProvider from React Query.
 * What a junior engineer would likely get wrong: Recreating the QueryClient on every render and accidentally blowing away cache state.
 */
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000
          }
        }
      })
  );

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

// ⚠️ SENIOR NOTE: Query client lifetime matters because recreating it quietly invalidates the performance and consistency benefits you expected from React Query.
