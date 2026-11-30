"use client";

import { useState } from "react";
import { MoreHorizontal, Pencil, Plus, Power, PowerOff, ShieldAlert, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { RelativeTime } from "@/components/layout/RelativeTime";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { ANY, FilterSelect } from "@/components/shared/FilterSelect";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/status/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ROLE_LABEL } from "@/lib/navigation";
import { recordStatus } from "@/lib/status";
import { useStore } from "@/lib/store";
import type { ManagedUser } from "@/lib/types";
import { UserFormSheet } from "./UserFormSheet";

export function UsersView() {
  const { catalog, actions, user, now } = useStore();
  const [role, setRole] = useState<string>(ANY);
  const [status, setStatus] = useState<string>("active");
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [creating, setCreating] = useState(false);
  const [toggling, setToggling] = useState<ManagedUser | null>(null);

  if (!user) return null;
  const facilityName = (id: string) => catalog.facilities.find((f) => f.id === id)?.name ?? id;

  const rows = catalog.users.filter(
    (u) => (role === ANY || u.role === role) && (status === ANY || (status === "active") === u.active)
  );
  const mfaPending = catalog.users.filter((u) => u.active && !u.mfaEnrolled).length;

  const columns: Column<ManagedUser>[] = [
    {
      key: "name",
      header: "User",
      sortValue: (u) => u.name,
      cell: (u) => (
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-xs font-semibold text-primary">
            {u.name
              .split(" ")
              .map((p) => p[0])
              .join("")
              .slice(0, 2)}
          </span>
          <div className="min-w-0">
            <p className="font-medium">
              {u.name}
              {u.id === user.id ? <span className="ml-1.5 text-xs font-normal text-muted-foreground">(you)</span> : null}
            </p>
            <p className="truncate text-xs text-muted-foreground">{u.email}</p>
          </div>
        </div>
      ),
    },
    { key: "role", header: "Role", sortValue: (u) => ROLE_LABEL[u.role], cell: (u) => ROLE_LABEL[u.role] },
    {
      key: "facilities",
      header: "Facility access",
      sortValue: (u) => (u.role === "administrator" ? 999 : u.facilityIds.length),
      cell: (u) =>
        u.role === "administrator" ? (
          <span className="text-muted-foreground">All facilities</span>
        ) : (
          <span className="block max-w-56 truncate text-muted-foreground" title={u.facilityIds.map(facilityName).join(", ")}>
            {u.facilityIds.map(facilityName).join(", ")}
          </span>
        ),
      className: "hidden lg:table-cell",
    },
    {
      key: "mfa",
      header: "MFA",
      sortValue: (u) => (u.mfaEnrolled ? 0 : 1),
      cell: (u) =>
        u.mfaEnrolled ? (
          <span className="inline-flex items-center gap-1 text-xs text-status-success">
            <ShieldCheck className="size-3.5" /> Enrolled
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-status-warning">
            <ShieldAlert className="size-3.5" /> Pending
          </span>
        ),
      className: "hidden sm:table-cell",
    },
    {
      key: "login",
      header: "Last sign-in",
      sortValue: (u) => (u.lastLoginAt ? -Date.parse(u.lastLoginAt) : 0),
      cell: (u) => (
        <span className="text-xs text-muted-foreground">
          {u.lastLoginAt ? <RelativeTime iso={u.lastLoginAt} now={now} /> : "Never"}
        </span>
      ),
      className: "hidden md:table-cell",
    },
    { key: "status", header: "Status", sortValue: (u) => (u.active ? 0 : 1), cell: (u) => <StatusBadge meta={recordStatus(u.active)} /> },
    {
      key: "actions",
      header: "",
      className: "w-10 text-right",
      cell: (u) => (
        // Stop row-click from also opening the editor.
        <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${u.name}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setEditing(u)}>
                <Pencil /> Edit access
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant={u.active ? "destructive" : "default"}
                disabled={u.id === user.id}
                onSelect={() => setToggling(u)}
              >
                {u.active ? <PowerOff /> : <Power />}
                {u.active ? "Deactivate" : "Reactivate"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  ];

  const toggle = () => {
    if (!toggling) return;
    const result = actions.setUserActive(toggling.id, !toggling.active);
    if (result.ok) toast.success(toggling.active ? "User deactivated" : "User reactivated");
    else toast.error(result.error);
    setToggling(null);
  };

  return (
    <div className="mx-auto max-w-[1600px]">
      <PageHeader
        title="User Management"
        description={
          <>
            {catalog.users.filter((u) => u.active).length} active users
            {mfaPending ? (
              <span className="ml-2 font-medium text-status-warning">· {mfaPending} pending MFA enrollment</span>
            ) : null}
          </>
        }
        actions={
          <Button size="lg" onClick={() => setCreating(true)}>
            <Plus /> Invite user
          </Button>
        }
      />
      <Card>
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(u) => u.id}
          searchText={(u) => `${u.name} ${u.email}`}
          searchPlaceholder="Search name or email"
          onRowClick={(u) => setEditing(u)}
          rowMuted={(u) => !u.active}
          pageSize={10}
          emptyMessage="No users match these filters"
          toolbar={
            <>
              <FilterSelect
                label="Role"
                value={role}
                onChange={setRole}
                options={Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label }))}
              />
              <FilterSelect
                label="Status"
                value={status}
                onChange={setStatus}
                options={[
                  { value: "active", label: "Active" },
                  { value: "inactive", label: "Inactive" },
                ]}
              />
            </>
          }
        />
      </Card>

      <UserFormSheet open={creating} onOpenChange={setCreating} />
      <UserFormSheet open={!!editing} onOpenChange={(o) => !o && setEditing(null)} managed={editing ?? undefined} />
      <ConfirmDialog
        open={!!toggling}
        onOpenChange={(o) => !o && setToggling(null)}
        title={toggling?.active ? `Deactivate ${toggling?.name}?` : `Reactivate ${toggling?.name}?`}
        description={
          toggling?.active
            ? "They're signed out and can no longer access RemoteScan. Their history and audit records are kept."
            : "They can sign in again with their existing role and facility access."
        }
        actionLabel={toggling?.active ? "Deactivate" : "Reactivate"}
        destructive={toggling?.active}
        onConfirm={toggle}
      />
    </div>
  );
}
