"use client";

import { useStore } from "@/lib/store";
import { MyTimeView } from "./MyTimeView";
import { TeamTimeView } from "./TeamTimeView";

/** Technologists record their own time; supervisors/admins review the team's. */
export function TimeTrackingView() {
  const { user } = useStore();
  if (!user) return null;
  return user.role === "technologist" ? <MyTimeView /> : <TeamTimeView />;
}
