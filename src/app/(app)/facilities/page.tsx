import type { Metadata } from "next";
import { FacilitiesView } from "@/components/facilities/FacilitiesView";

export const metadata: Metadata = { title: "Facilities" };

export default function FacilitiesPage() {
  return <FacilitiesView />;
}
