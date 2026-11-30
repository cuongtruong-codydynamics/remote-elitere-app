import type { Metadata } from "next";
import { Suspense } from "react";
import { KvmDetail } from "@/components/kvm/KvmDetail";
import { DetailSkeleton } from "@/components/shared/DetailLayout";

export const metadata: Metadata = { title: "KVM endpoint" };

export default function KvmEndpointPage() {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <KvmDetail />
    </Suspense>
  );
}
