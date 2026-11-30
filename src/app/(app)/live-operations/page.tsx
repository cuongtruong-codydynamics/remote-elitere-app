import type { Metadata } from "next";
import { LiveOpsView } from "@/components/live/LiveOpsView";

export const metadata: Metadata = { title: "Live Operations" };

export default function LiveOperationsPage() {
  return <LiveOpsView />;
}
