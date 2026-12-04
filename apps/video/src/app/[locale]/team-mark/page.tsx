import type { Metadata } from "next";
import { TeamMark } from "@/components/admin/team-mark";
import { NOINDEX_ROBOTS } from "@/lib/indexing";

export const metadata: Metadata = { title: "标记为自己人", robots: NOINDEX_ROBOTS };

/** Opened once on each teammate's phone or computer so its visits stay out of the admin numbers. */
export default function TeamMarkPage() {
  return <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
    <section className="w-full max-w-md rounded-3xl border border-border bg-card p-8 text-center shadow-2xl"><TeamMark /></section>
  </main>;
}
