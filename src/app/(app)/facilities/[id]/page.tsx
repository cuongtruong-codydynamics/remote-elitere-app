import type { Metadata } from "next";
import { Suspense } from "react";
import { FacilityDetail } from "@/components/facilities/FacilityDetail";
import { DetailSkeleton } from "@/components/shared/DetailLayout";

export const metadata: Metadata = { title: "Facility" };

export default function FacilityPage() {
  // useParams suspends for request-time params under cacheComponents.
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <FacilityDetail />
    </Suspense>
  );
}
