import type { Metadata } from "next";
import { TimeTrackingView } from "@/components/time/TimeTrackingView";

export const metadata: Metadata = { title: "Time Tracking" };

export default function TimeTrackingPage() {
  return <TimeTrackingView />;
}
