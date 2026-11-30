import type { Metadata } from "next";
import { Suspense } from "react";
import { ScannerDetail } from "@/components/scanners/ScannerDetail";
import { DetailSkeleton } from "@/components/shared/DetailLayout";

export const metadata: Metadata = { title: "Scanner" };

export default function ScannerPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <ScannerDetail />
    </Suspense>
  );
}
