export type DeviceStatus = "online" | "offline";

export type SharePermission = "view" | "control";

export type SessionStatus = "active" | "ended";

export interface User {
  id: string;
  name: string;
  email: string;
  avatarInitial: string;
}

export interface Device {
  id: string;
  name: string;
  status: DeviceStatus;
  os: "windows" | "macos" | "linux";
  lastSeen: string;
}

export interface Session {
  id: string;
  deviceId: string;
  deviceName: string;
  status: SessionStatus;
  startedAt: string;
  endedAt?: string;
}

export interface Share {
  id: string;
  deviceId: string;
  deviceName: string;
  email: string;
  permission: SharePermission;
  createdAt: string;
}

export interface AppSettings {
  notificationsEnabled: boolean;
}

export interface AppState {
  user: User | null;
  devices: Device[];
  sessions: Session[];
  shares: Share[];
  settings: AppSettings;
}
