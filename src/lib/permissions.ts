import type { Role } from "./types";

/**
 * Who may create/edit/deactivate master data — facilities, scanners,
 * technologists, users (§3: "Manage all facilities, users, scanners").
 * Viewing is governed by navigation + facility scope; the API remains the
 * enforcement point.
 */
export function canManageMasterData(role: Role): boolean {
  return role === "administrator";
}
