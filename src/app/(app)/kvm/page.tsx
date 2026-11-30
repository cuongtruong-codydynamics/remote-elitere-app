import type { Metadata } from "next";
import { KvmView } from "@/components/kvm/KvmView";

export const metadata: Metadata = { title: "KVM Connections" };

export default function KvmPage() {
  return <KvmView />;
}
