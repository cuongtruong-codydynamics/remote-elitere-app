import type { Metadata } from "next";
import { TechnologistsView } from "@/components/technologists/TechnologistsView";

export const metadata: Metadata = { title: "Technologists" };

export default function TechnologistsPage() {
  return <TechnologistsView />;
}
