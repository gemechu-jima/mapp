import { useCallback, useEffect, useState } from "react";
import {
  AppState,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {api} from "../../services/api";
import { useAuth } from "@/context/AuthContext";

export function NotificationBell() {
  const { user } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<any[]>([]);

  const loadNotifications = useCallback(async () => {
    if (!user?.id) return;
    try {
      const res = await api.get("/notifications/me");
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Failed to load notifications:", err);
    }
  }, [user?.id]);

  // 1. Initial load + refresh when app comes to foreground
  useEffect(() => {
    void loadNotifications();

    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void loadNotifications();
      }
    });

    // Poll every 30s as fallback in case WebSocket drops
    const pollInterval = setInterval(() => {
      void loadNotifications();
    }, 30000);

    return () => {
      sub.remove();
      clearInterval(pollInterval);
    };
  }, [loadNotifications]);

  // 2. Native WebSocket listener (/ws?token=<JWT>)
  useEffect(() => {
    if (!user?.id) return;

    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout>;
    let closed = false;

    const connect = async () => {
      if (closed) return;

      // Read JWT token from Axios default header or AsyncStorage
      let token: string | null = null;
      const authHeader =
        (api.defaults.headers.common?.Authorization as string) || "";
      if (authHeader.startsWith("Bearer ")) {
        token = authHeader.slice(7);
      } else {
        try {
          const stored = await AsyncStorage.getItem("lnd_auth");
          if (stored) token = JSON.parse(stored)?.token ?? null;
        } catch {}
      }

      const apiBase =
        process.env.EXPO_PUBLIC_API_URL ||
        (api.defaults.baseURL as string) ||
        "https://shagewinner.onrender.com/api/v1";

      const wsBase = apiBase
        .replace(/\/api(\/v1)?\/?$/, "")
        .replace(/^http/, "ws");

      const wsUrl = token
        ? `${wsBase}/ws?token=${encodeURIComponent(token)}`
        : `${wsBase}/ws`;

      ws = new WebSocket(wsUrl);

      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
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

      ws.onclose = () => {
        if (!closed) {
          reconnectTimer = setTimeout(() => void connect(), 5000);
        }
      };
    };

    void connect();

    return () => {
      closed = true;
      clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [user?.id]);

  const unreadCount = items.filter((n) => !n.isRead).length;

  const handleMarkAllRead = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await api.patch("/notifications/read-all").catch(() => {});
  };

  const handlePressItem = (item: any) => {
    if (!item.isRead) {
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
      );
      api.patch(`/notifications/${item.id}/read`).catch(() => {});
    }
    setOpen(false);

    if (user?.role === "ADMIN") {
      if (item.type === "PAYMENT" || item.type === "RESERVATION") {
        router.push("/(admin)/payments" as any);
      }
    } else if (item.metadata?.gameId) {
      router.push(`/(player)/games/${item.metadata.gameId}` as any);
    }
  };

  return (
    <>
      <Pressable
        onPress={() => {
          setOpen(true);
          void loadNotifications();
        }}
        className="relative h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <Ionicons name="notifications-outline" size={20} color="#334155" />
        {unreadCount > 0 && (
          <View className="absolute -right-1 -top-1 h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1">
            <Text className="text-[10px] font-bold text-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </Text>
          </View>
        )}
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          onPress={() => setOpen(false)}
          className="flex-1 items-center justify-center bg-black/50 px-5"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="max-h-[75%] w-full max-w-md overflow-hidden rounded-2xl bg-white dark:bg-slate-900"
          >
            <View className="flex-row items-center justify-between border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
              <Text className="text-base font-bold text-slate-900 dark:text-white">
                Notifications
              </Text>
              {unreadCount > 0 && (
                <Pressable onPress={handleMarkAllRead}>
                  <Text className="text-xs font-bold text-blue-600">
                    Mark all read
                  </Text>
                </Pressable>
              )}
            </View>

            <ScrollView className="px-4 py-2">
              {items.length === 0 ? (
                <Text className="py-8 text-center text-xs text-slate-500">
                  No notifications yet.
                </Text>
              ) : (
                items.map((n) => (
                  <Pressable
                    key={n.id}
                    onPress={() => handlePressItem(n)}
                    className={`mb-2 rounded-xl border p-3 ${
                      n.isRead
                        ? "border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-900"
                        : "border-blue-100 bg-blue-50/50 dark:border-blue-900/40 dark:bg-blue-950/30"
                    }`}
                  >
                    <Text className="text-xs font-bold text-slate-900 dark:text-white">
                      {n.title}
                    </Text>
                    <Text className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      {n.message}
                    </Text>
                    <Text className="mt-1 text-[10px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </Text>
                  </Pressable>
                ))
              )}
            </ScrollView>

            <Pressable
              onPress={() => setOpen(false)}
              className="border-t border-slate-100 py-3 dark:border-slate-800"
            >
              <Text className="text-center text-xs font-bold text-slate-600 dark:text-slate-300">
                Close
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}