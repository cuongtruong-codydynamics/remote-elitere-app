import type { Metadata } from "next";
import { Suspense } from "react";
import { SessionDetail } from "@/components/sessions/SessionDetail";
import { DetailSkeleton } from "@/components/shared/DetailLayout";

export const metadata: Metadata = { title: "Session" };

export default function SessionPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <SessionDetail />
    </Suspense>
  );
}
