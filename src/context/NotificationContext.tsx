import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { AppState, type AppStateStatus } from "react-native";
import { api } from "@/services/api";
import { NotificationService } from "@/services/notification.service";
import type { AppNotification } from "@/types/notification";
import { useAuth } from "./AuthContext";

interface NotificationContextValue {
  items: AppNotification[];
  unreadCount: number;
  loading: boolean;
  refresh: () => Promise<void>;
  markRead: (id: number) => Promise<void>;
  markAllRead: () => Promise<void>;
  remove: (id: number) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user, token } = useAuth();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user?.id) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const data: any = await NotificationService.getMine();
      setItems(
        Array.isArray(data)
          ? data
          : Array.isArray(data?.data)
            ? data.data
            : [],
      );
    } catch (err) {
      console.warn("Failed to load notifications:", err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  // Initial load + foreground refresh + 30s fallback polling
  useEffect(() => {
    if (!user?.id) {
      setItems([]);
      return;
    }
    void refresh();

    let currentState: AppStateStatus = AppState.currentState;
    const sub = AppState.addEventListener("change", (nextState) => {
      if (currentState !== "active" && nextState === "active") {
        void refresh();
      }
      currentState = nextState;
    });

    const timer = setInterval(() => {
      if (AppState.currentState === "active") {
        void refresh();
      }
    }, 30000);

    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [user?.id, refresh]);

  // Single WebSocket connection for real-time updates
  useEffect(() => {
    if (!user?.id) return;

    const apiBase = (api.defaults.baseURL as string) || "";
    if (!apiBase) return;

    const wsBase = apiBase
      .replace(/\/api(\/v1)?\/?$/, "")
      .replace(/^http/, "ws");
    const wsUrl = token
      ? `${wsBase}/ws?token=${encodeURIComponent(token)}`
      : `${wsBase}/ws`;

    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let closed = false;

    const connect = () => {
      if (closed) return;
      try {
        ws = new WebSocket(wsUrl);
        ws.onmessage = (e) => {
          try {
            const msg = JSON.parse(String(e.data));
            if (msg.event === "NOTIFICATION_NEW" && msg.data) {
              setItems((prev) =>
                prev.some((n) => n.id === msg.data.id)
                  ? prev
                  : [msg.data, ...prev],
              );
            }
          } catch {
            // ignore non-JSON frames
          }
        };
        ws.onerror = () => ws?.close();
        ws.onclose = () => {
          if (!closed) {
            reconnectTimer = setTimeout(connect, 5000);
          }
        };
      } catch {
        // Ignore transient WS construction errors; polling still runs
      }
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [user?.id, token]);

  const markRead = useCallback(async (id: number) => {
    await NotificationService.markRead(id);
    setItems((prev) =>
      prev.map((n) =>
        n.id === id
          ? { ...n, isRead: true, readAt: new Date().toISOString() }
          : n,
      ),
    );
  }, []);

  const markAllRead = useCallback(async () => {
    await NotificationService.markAllRead();
    const now = new Date().toISOString();
    setItems((prev) =>
      prev.map((n) => ({ ...n, isRead: true, readAt: now })),
    );
  }, []);

  const remove = useCallback(async (id: number) => {
    await NotificationService.delete(id);
    setItems((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const unreadCount = useMemo(
    () => items.filter((n) => !n.isRead).length,
    [items],
  );

  const value = useMemo(
    () => ({
      items,
      unreadCount,
      loading,
      refresh,
      markRead,
      markAllRead,
      remove,
    }),
    [items, unreadCount, loading, refresh, markRead, markAllRead, remove],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error("useNotifications must be used inside NotificationProvider");
  }
  return ctx;
}
