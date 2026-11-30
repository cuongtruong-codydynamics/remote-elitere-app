"use client";

import { useState, type ReactNode } from "react";
import { CheckCircle2, MonitorPlay, Play, PlugZap, UserCheck, UserPlus, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Textarea } from "@/components/ui/textarea";
import type { MutationResult } from "@/lib/master-data";
import { scannerBlocker, technologistBlocker } from "@/lib/sessions";
import { useStore } from "@/lib/store";
import type { ScanSession } from "@/lib/types";
import { cn } from "@/lib/utils";

type Dialog = null | "launch" | "complete" | "cancel" | "fail" | "assign";

/**
 * The actions a viewer may take on a session right now, based on role and
 * status (§11). Disabled actions always say why.
 */
export function SessionActions({ session, size = "lg", compact }: { session: ScanSession; size?: "sm" | "lg"; compact?: boolean }) {
  const { user, catalog, sessionActions, now } = useStore();
  const [dialog, setDialog] = useState<Dialog>(null);
  if (!user) return null;

  const isManager = user.role === "administrator" || user.role === "supervisor";
  const me = user.technologistId;
  const mine = !!me && session.technologistId === me;
  const scanner = catalog.scanners.find((s) => s.id === session.scannerId);
  const myTech = catalog.technologists.find((t) => t.id === me);
  const done = (r: MutationResult, msg: string) => {
    if (r.ok) {
      toast.success(msg);
      setDialog(null);
    } else toast.error(r.error);
  };

  const items: ReactNode[] = [];
  const blockedNote = (why: string | null) =>
    why ? (
      <span key={`why-${items.length}`} className="text-xs text-muted-foreground">
        {why}
      </span>
    ) : null;

  if (session.status === "requested" && me && scanner && myTech) {
    const why = technologistBlocker(catalog, myTech, scanner, now, session.id);
    items.push(
      <Button key="accept" size={size} disabled={!!why} onClick={() => done(sessionActions.accept(session.id), `You accepted ${session.id}`)}>
        <UserCheck /> Accept request
      </Button>,
      blockedNote(why)
    );
  }
  if (mine && session.status === "assigned" && scanner) {
    const why = scannerBlocker(catalog, scanner, session.id);
    items.push(
      <Button key="launch" size={size} disabled={!!why} onClick={() => setDialog("launch")}>
        <MonitorPlay /> Launch vendor session
      </Button>,
      blockedNote(why)
    );
  }
  if (mine && session.status === "disconnected" && scanner) {
    const why = scannerBlocker(catalog, scanner, session.id);
    items.push(
      <Button key="reconnect" size={size} disabled={!!why} onClick={() => setDialog("launch")}>
        <PlugZap /> Reconnect
      </Button>,
      blockedNote(why ? `${why} — wait for it to recover` : null)
    );
  }
  if (mine && session.status === "connected") {
    items.push(
      <Button key="start" size={size} onClick={() => done(sessionActions.start(session.id), "Scan in progress")}>
        <Play /> Start scan
      </Button>
    );
  }
  if (mine && (session.status === "connected" || session.status === "in_progress")) {
    items.push(
      <Button key="complete" size={size} variant={session.status === "connected" ? "outline" : "default"} onClick={() => setDialog("complete")}>
        <CheckCircle2 /> Complete
      </Button>
    );
  }
  if (isManager && (session.status === "requested" || session.status === "assigned")) {
    items.push(
      <Button key="assign" size={size} variant={session.status === "requested" ? "default" : "outline"} onClick={() => setDialog("assign")}>
        <UserPlus /> {session.status === "requested" ? "Assign" : "Reassign"}
      </Button>
    );
  }
  if ((isManager || mine) && (session.status === "requested" || session.status === "assigned")) {
    items.push(
      <Button key="cancel" size={size} variant="ghost" onClick={() => setDialog("cancel")}>
        Cancel
      </Button>
    );
  }
  if ((isManager || mine) && session.status === "disconnected") {
    items.push(
      <Button key="fail" size={size} variant="destructive" onClick={() => setDialog("fail")}>
        <XCircle /> Close as failed
      </Button>
    );
  }

  if (items.filter(Boolean).length === 0) return compact ? null : <p className="text-sm text-muted-foreground">No actions available.</p>;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">{items}</div>
      <LaunchDialog open={dialog === "launch"} onOpenChange={(o) => !o && setDialog(null)} session={session}
        onConfirm={() => {
          const r = sessionActions.launch(session.id);
          if (r.ok) {
            toast.success("Vendor session opened (simulated)", {
              description: "The vendor's remote client would open in its own window.",
            });
            setDialog(null);
          } else toast.error(r.error);
        }}
      />
      <NotesDialog
        open={dialog === "complete"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Complete ${session.id}?`}
        description="Closes the vendor session and frees the scanner. Notes are operational only — never patient details."
        label="Completion notes (optional)"
        actionLabel="Complete session"
        required={false}
        onSubmit={(notes) => sessionActions.complete(session.id, notes)}
        success="Session completed"
      />
      <NotesDialog
        open={dialog === "cancel"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Cancel ${session.id}?`}
        description="The scanner is released. This can't be undone."
        label="Reason"
        actionLabel="Cancel session"
        destructive
        onSubmit={(reason) => sessionActions.cancel(session.id, reason)}
        success="Session cancelled"
      />
      <NotesDialog
        open={dialog === "fail"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Close ${session.id} as failed?`}
        description="Use this when the connection can't be recovered. The interruption stays in the connection log."
        label="What happened?"
        actionLabel="Close as failed"
        destructive
        onSubmit={(reason) => sessionActions.fail(session.id, reason)}
        success="Session closed as failed"
      />
      <AssignDialog open={dialog === "assign"} onOpenChange={(o) => !o && setDialog(null)} session={session} />
    </>
  );
}

function LaunchDialog({
  open,
  onOpenChange,
  session,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  session: ScanSession;
  onConfirm: () => void;
}) {
  const { catalog } = useStore();
  const [onsite, setOnsite] = useState(false);
  const [emergency, setEmergency] = useState(false);
  const scanner = catalog.scanners.find((s) => s.id === session.scannerId);
  const facility = catalog.facilities.find((f) => f.id === session.facilityId);
  const endpoint = catalog.kvmEndpoints.find((k) => k.id === session.kvmEndpointId);
  const reconnect = session.status === "disconnected";
  return (
    <AlertDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          setOnsite(false);
          setEmergency(false);
        }
        onOpenChange(o);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{reconnect ? "Reconnect to vendor session" : "Launch vendor-approved remote session"}</AlertDialogTitle>
          <AlertDialogDescription>
            {scanner?.name} at {facility?.name} via {endpoint?.label} ({endpoint?.provider} provider).
          </AlertDialogDescription>
        </AlertDialogHeader>
        <p className="rounded-xl bg-muted/70 p-3 text-xs text-muted-foreground">
          This opens the vendor&apos;s approved remote client. RemoteScan only brokers the session — it never sends commands to the
          scanner. You can be in one active exam at a time.
        </p>
        <div className="flex flex-col gap-2.5 text-sm">
          <label className="flex items-start gap-2.5">
            <Checkbox checked={onsite} onCheckedChange={(c) => setOnsite(c === true)} className="mt-0.5" />
            Onsite personnel at {facility?.name ?? "the facility"} are present and aware of this session.
          </label>
          <label className="flex items-start gap-2.5">
            <Checkbox checked={emergency} onCheckedChange={(c) => setEmergency(c === true)} className="mt-0.5" />
            I know this facility&apos;s emergency procedure for {scanner?.name ?? "this scanner"}.
          </label>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Not now</AlertDialogCancel>
          <AlertDialogAction disabled={!onsite || !emergency} onClick={(e) => { e.preventDefault(); onConfirm(); }}>
            {reconnect ? "Reconnect" : "Launch session"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function NotesDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  actionLabel,
  destructive,
  required = true,
  onSubmit,
  success,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description: string;
  label: string;
  actionLabel: string;
  destructive?: boolean;
  required?: boolean;
  onSubmit: (text: string) => MutationResult;
  success: string;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const close = (o: boolean) => {
    if (!o) {
      setText("");
      setError(null);
    }
    onOpenChange(o);
  };
  return (
    <AlertDialog open={open} onOpenChange={close}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">{label}</span>
          <Textarea
            rows={3}
            value={text}
            aria-invalid={!!error}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
          />
          {error ? <span className="text-xs text-destructive">{error}</span> : null}
        </label>
        <AlertDialogFooter>
          <AlertDialogCancel>Back</AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? "destructive" : "default"}
            disabled={required && text.trim().length === 0}
            onClick={(e) => {
              e.preventDefault();
              const r = onSubmit(text);
              if (r.ok) {
                toast.success(success);
                close(false);
              } else if (r.field) setError(r.error);
              else toast.error(r.error);
            }}
          >
            {actionLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function AssignDialog({ open, onOpenChange, session }: { open: boolean; onOpenChange: (o: boolean) => void; session: ScanSession }) {
  const { catalog, sessionActions, now } = useStore();
  const [choice, setChoice] = useState("");
  const scanner = catalog.scanners.find((s) => s.id === session.scannerId);
  if (!scanner) return null;
  const candidates = catalog.technologists
    .filter((t) => t.facilityIds.includes(session.facilityId) && t.employmentStatus === "active")
    .map((t) => ({ t, why: technologistBlocker(catalog, t, scanner, now, session.id) }))
    .sort((a, b) => Number(!!a.why) - Number(!!b.why));
  return (
    <AlertDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setChoice("");
        onOpenChange(o);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Assign {session.id}</AlertDialogTitle>
          <AlertDialogDescription>
            {scanner.name} · {scanner.modality}. Only clocked-in technologists with no other active exam can be assigned.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div role="radiogroup" aria-label="Technologist" className="flex max-h-72 flex-col gap-1 overflow-y-auto">
          {candidates.length === 0 ? <p className="text-sm text-muted-foreground">No technologists at this facility.</p> : null}
          {candidates.map(({ t, why }) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={choice === t.id}
              disabled={!!why}
              onClick={() => setChoice(t.id)}
              className={cn(
                "flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-sm transition-colors",
                choice === t.id ? "border-brand-secondary/60 bg-accent" : "border-border hover:bg-muted",
                why && "cursor-not-allowed opacity-55 hover:bg-transparent"
              )}
            >
              <span className="font-medium">
                {t.firstName} {t.lastName}
              </span>
              <span className={cn("text-xs", why ? "text-muted-foreground" : "text-status-success")}>{why ?? "Eligible"}</span>
            </button>
          ))}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Back</AlertDialogCancel>
          <AlertDialogAction
            disabled={!choice}
            onClick={(e) => {
              e.preventDefault();
              const r = sessionActions.assign(session.id, choice);
              if (r.ok) {
                toast.success(`${session.id} assigned`);
                setChoice("");
                onOpenChange(false);
              } else toast.error(r.error);
            }}
          >
            Assign
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
