import type { Metadata } from "next";
import { Suspense } from "react";
import { DetailSkeleton } from "@/components/shared/DetailLayout";
import { TechnologistDetail } from "@/components/technologists/TechnologistDetail";

export const metadata: Metadata = { title: "Technologist" };

export default function TechnologistPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <TechnologistDetail />
    </Suspense>
  );
}
