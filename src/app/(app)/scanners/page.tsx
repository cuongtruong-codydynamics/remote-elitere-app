import type { Metadata } from "next";
import { ScannersView } from "@/components/scanners/ScannersView";

export const metadata: Metadata = { title: "Scanners" };

export default function ScannersPage() {
  return <ScannersView />;
}
