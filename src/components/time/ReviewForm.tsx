"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useStore } from "@/lib/store";

/** Approve/reject with a mandatory note — the note is part of the audit trail. */
export function ReviewForm({ adjustmentId, techName }: { adjustmentId: string; techName: string }) {
  const { reviewCorrection } = useStore();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const decide = (decision: "approved" | "rejected") => {
    const r = reviewCorrection(adjustmentId, decision, note);
    if (r.ok) {
      toast.success(decision === "approved" ? `Approved correction for ${techName}` : `Rejected correction for ${techName}`);
      setNote("");
      setError(null);
    } else if (r.field === "note") setError(r.error);
    else toast.error(r.error);
  };

  const id = `note-${adjustmentId}`;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        Review note (required)
      </label>
      <Textarea
        id={id}
        rows={2}
        value={note}
        aria-invalid={!!error}
        onChange={(e) => {
          setNote(e.target.value);
          if (error) setError(null);
        }}
        placeholder="e.g. Verified against session logs"
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <div className="flex justify-end gap-2">
        <Button variant="destructive" size="lg" onClick={() => decide("rejected")}>
          <X /> Reject
        </Button>
        <Button size="lg" onClick={() => decide("approved")}>
          <Check /> Approve
        </Button>
      </div>
    </div>
  );
}
