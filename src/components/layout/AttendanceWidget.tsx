"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Clock } from "lucide-react";
import { toast } from "sonner";
import { StatusDot } from "@/components/status/StatusBadge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDuration } from "@/lib/dashboard";
import { ATTENDANCE_ACTION_LABEL, ATTENDANCE_STATE, allowedAttendanceActions } from "@/lib/status";
import { useStore } from "@/lib/store";
import type { AttendanceAction } from "@/lib/types";

/** Top-bar clock widget for technologists. Full timesheets land in Phase 3. */
export function AttendanceWidget() {
  const { attendance, attendanceSince, performAttendance, now } = useStore();
  const [confirmClockOut, setConfirmClockOut] = useState(false);
  const meta = ATTENDANCE_STATE[attendance];
  const elapsed = attendanceSince ? formatDuration(now - Date.parse(attendanceSince)) : null;

  const run = (action: AttendanceAction) => {
    if (action === "clock_out") {
      setConfirmClockOut(true);
      return;
    }
    const result = performAttendance(action);
    if (result.ok) toast.success(`${ATTENDANCE_ACTION_LABEL[action]} recorded`);
    else toast.error(result.error);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="glass flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <StatusDot tone={meta.tone} live={meta.live} />
            <span>{meta.label}</span>
            {elapsed && attendance !== "clocked_out" ? (
              <span className="tabular hidden text-muted-foreground sm:inline">{elapsed}</span>
            ) : null}
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="flex items-center gap-2">
            <Clock className="size-3.5" /> Attendance
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {allowedAttendanceActions(attendance).map((a) => (
            <DropdownMenuItem
              key={a}
              variant={a === "clock_out" ? "destructive" : "default"}
              onSelect={() => run(a)}
            >
              {ATTENDANCE_ACTION_LABEL[a]}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/time-tracking">Open my timesheet</Link>
          </DropdownMenuItem>
          <p className="px-2 py-1.5 text-[11px] leading-snug text-muted-foreground">
            Signing in does not clock you in. Times are recorded by the server in UTC.
          </p>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirmClockOut} onOpenChange={setConfirmClockOut}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clock out now?</AlertDialogTitle>
            <AlertDialogDescription>
              This ends your shift. Corrections afterwards require supervisor approval.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const result = performAttendance("clock_out");
                if (result.ok) toast.success("Clocked out");
                else toast.error(result.error);
              }}
            >
              Clock out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
