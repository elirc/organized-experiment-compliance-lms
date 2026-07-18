import "./globals.css";

import type { Metadata } from "next";

import { QueryProvider } from "@/components/layout/QueryProvider";

export const metadata: Metadata = {
  title: "Compliance LMS",
  description: "Learning management with compliance tracking, assignments, certifications, and manager reporting."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
