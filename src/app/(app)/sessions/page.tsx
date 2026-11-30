import type { Metadata } from "next";
import { SessionsView } from "@/components/sessions/SessionsView";

export const metadata: Metadata = { title: "Scanning Sessions" };

export default function SessionsPage() {
  return <SessionsView />;
}
