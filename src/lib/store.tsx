"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { createId, SEED_DEVICES, STORAGE_KEY } from "./mock-data";
import type {
  AppSettings,
  AppState,
  Device,
  Session,
  Share,
  SharePermission,
  User,
} from "./types";

interface StoreContextValue {
  hydrated: boolean;
  user: User | null;
  devices: Device[];
  sessions: Session[];
  shares: Share[];
  settings: AppSettings;
  signup: (name: string, email: string, password: string) => { ok: boolean; error?: string };
  login: (email: string, password: string) => { ok: boolean; error?: string };
  logout: () => void;
  addDevice: (name: string, os: Device["os"]) => Device;
  renameDevice: (id: string, name: string) => void;
  removeDevice: (id: string) => void;
  startSession: (deviceId: string) => Session | null;
  endSession: (sessionId: string) => void;
  addShare: (
    deviceId: string,
    email: string,
    permission: SharePermission
  ) => { ok: boolean; error?: string; share?: Share };
  revokeShare: (shareId: string) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
}

const defaultSettings: AppSettings = { notificationsEnabled: true };

const defaultState: AppState = {
  user: null,
  devices: SEED_DEVICES,
  sessions: [],
  shares: [],
  settings: defaultSettings,
};

const StoreContext = createContext<StoreContextValue | null>(null);

function loadState(): AppState {
  if (typeof window === "undefined") return defaultState;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      user: parsed.user ?? null,
      devices: parsed.devices?.length ? parsed.devices : SEED_DEVICES,
      sessions: parsed.sessions ?? [],
      shares: parsed.shares ?? [],
      settings: { ...defaultSettings, ...parsed.settings },
    };
  } catch {
    return defaultState;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(defaultState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setState(loadState());
      setHydrated(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, hydrated]);

  const signup = useCallback((name: string, email: string, password: string) => {
    if (!name.trim() || !email.trim() || !password) {
      return { ok: false, error: "All fields are required." };
    }
    if (password.length < 6) {
      return { ok: false, error: "Password must be at least 6 characters." };
    }
    const user: User = {
      id: createId("user"),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      avatarInitial: name.trim().charAt(0).toUpperCase() || "U",
    };
    localStorage.setItem(
      "remote-elite-credentials",
      JSON.stringify({ email: user.email, password, name: user.name })
    );
    setState((prev) => ({ ...prev, user }));
    return { ok: true };
  }, []);

  const login = useCallback((email: string, password: string) => {
    if (!email.trim() || !password) {
      return { ok: false, error: "Email and password are required." };
    }
    const raw = localStorage.getItem("remote-elite-credentials");
    if (raw) {
      try {
        const creds = JSON.parse(raw) as {
          email: string;
          password: string;
          name: string;
        };
        if (
          creds.email === email.trim().toLowerCase() &&
          creds.password === password
        ) {
          const user: User = {
            id: createId("user"),
            name: creds.name,
            email: creds.email,
            avatarInitial: creds.name.charAt(0).toUpperCase() || "U",
          };
          setState((prev) => ({ ...prev, user }));
          return { ok: true };
        }
        return { ok: false, error: "Invalid email or password." };
      } catch {
        /* fall through to demo login */
      }
    }
    // Demo login: any email/password works when no signup exists
    const trimmed = email.trim();
    const name = trimmed.split("@")[0] || "User";
    const user: User = {
      id: createId("user"),
      name: name.charAt(0).toUpperCase() + name.slice(1),
      email: trimmed.toLowerCase(),
      avatarInitial: name.charAt(0).toUpperCase() || "U",
    };
    setState((prev) => ({ ...prev, user }));
    return { ok: true };
  }, []);

  const logout = useCallback(() => {
    setState((prev) => ({ ...prev, user: null }));
  }, []);

  const addDevice = useCallback((name: string, os: Device["os"]) => {
    const device: Device = {
      id: createId("dev"),
      name: name.trim() || "New Device",
      status: "online",
      os,
      lastSeen: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, devices: [...prev.devices, device] }));
    return device;
  }, []);

  const renameDevice = useCallback((id: string, name: string) => {
    setState((prev) => ({
      ...prev,
      devices: prev.devices.map((d) =>
        d.id === id ? { ...d, name: name.trim() || d.name } : d
      ),
    }));
  }, []);

  const removeDevice = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      devices: prev.devices.filter((d) => d.id !== id),
      shares: prev.shares.filter((s) => s.deviceId !== id),
    }));
  }, []);

  const startSession = useCallback((deviceId: string) => {
    let created: Session | null = null;
    flushSync(() => {
      setState((prev) => {
        const device = prev.devices.find((d) => d.id === deviceId);
        if (!device || device.status !== "online") return prev;
        created = {
          id: createId("sess"),
          deviceId: device.id,
          deviceName: device.name,
          status: "active",
          startedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          sessions: [created, ...prev.sessions],
        };
      });
    });
    return created;
  }, []);

  const endSession = useCallback((sessionId: string) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === sessionId
          ? { ...s, status: "ended" as const, endedAt: new Date().toISOString() }
          : s
      ),
    }));
  }, []);

  const addShare = useCallback(
    (deviceId: string, email: string, permission: SharePermission) => {
      if (!email.trim() || !email.includes("@")) {
        return { ok: false, error: "Enter a valid email." };
      }
      let result: { ok: boolean; error?: string; share?: Share } = {
        ok: false,
        error: "Device not found.",
      };
      flushSync(() => {
        setState((prev) => {
          const device = prev.devices.find((d) => d.id === deviceId);
          if (!device) {
            result = { ok: false, error: "Device not found." };
            return prev;
          }
          const normalized = email.trim().toLowerCase();
          const exists = prev.shares.some(
            (s) => s.deviceId === deviceId && s.email === normalized
          );
          if (exists) {
            result = { ok: false, error: "This email already has access." };
            return prev;
          }
          const share: Share = {
            id: createId("share"),
            deviceId: device.id,
            deviceName: device.name,
            email: normalized,
            permission,
            createdAt: new Date().toISOString(),
          };
          result = { ok: true, share };
          return { ...prev, shares: [share, ...prev.shares] };
        });
      });
      return result;
    },
    []
  );

  const revokeShare = useCallback((shareId: string) => {
    setState((prev) => ({
      ...prev,
      shares: prev.shares.filter((s) => s.id !== shareId),
    }));
  }, []);

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  }, []);

  const value = useMemo<StoreContextValue>(
    () => ({
      hydrated,
      user: state.user,
      devices: state.devices,
      sessions: state.sessions,
      shares: state.shares,
      settings: state.settings,
      signup,
      login,
      logout,
      addDevice,
      renameDevice,
      removeDevice,
      startSession,
      endSession,
      addShare,
      revokeShare,
      updateSettings,
    }),
    [
      hydrated,
      state,
      signup,
      login,
      logout,
      addDevice,
      renameDevice,
      removeDevice,
      startSession,
      endSession,
      addShare,
      revokeShare,
      updateSettings,
    ]
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}
