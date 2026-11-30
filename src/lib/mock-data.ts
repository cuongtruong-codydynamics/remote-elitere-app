import type { Device } from "./types";

export const SEED_DEVICES: Device[] = [
  {
    id: "dev-1",
    name: "Work Laptop",
    status: "online",
    os: "macos",
    lastSeen: new Date().toISOString(),
  },
  {
    id: "dev-2",
    name: "Home PC",
    status: "online",
    os: "windows",
    lastSeen: new Date().toISOString(),
  },
  {
    id: "dev-3",
    name: "Office Server",
    status: "offline",
    os: "linux",
    lastSeen: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
  },
];

export const STORAGE_KEY = "remote-elite-state";

export function createId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}
