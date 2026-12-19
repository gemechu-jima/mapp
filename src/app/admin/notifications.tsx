import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  View,
} from "react-native";
import {
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  RefreshCw,
  Trash2,
} from "lucide-react-native";
import { useAuth } from "@/context/AuthContext";
import { useNotifications } from "@/context/NotificationContext";
import { PaymentService } from "@/services/payment.service";
import { NumberService } from "@/services/number.service";
import type { PaymentProof } from "@/types/payment";
import type { GameNumber } from "@/types/number";
import Screen from "@/components/ui/Screen";
import AppButton from "@/components/ui/AppButton";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";
import {
  TranslatedText as Text,
  TranslatedTextInput as TextInput,
} from "@/components/common/TranslatedText";

const toList = <T,>(res: any): T[] =>
  Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];

function formatCoveredTickets(p: PaymentProof & Record<string, any>): string {
  if (Array.isArray(p.ticketNumbers) && p.ticketNumbers.length > 0) {
    return p.ticketNumbers.map((n: any) => `#${n}`).join(", ");
  }
  if (Array.isArray(p.numberIds) && p.numberIds.length > 0) {
    return p.numberIds.map((id: any) => `#${id}`).join(", ");
  }
  if (p.number?.number != null) return `#${p.number.number}`;
  if (p.numberId != null) return `#${p.numberId}`;
  return "N/A";
}

export default function AdminNotificationsScreen() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const {
    items: notifications,
    unreadCount,
    markRead,
    markAllRead,
    remove,
    refresh: refreshNotifications,
  } = useNotifications();

  const [proofs, setProofs] = useState<(PaymentProof & Record<string, any>)[]>([]);
  const [activeNumbers, setActiveNumbers] = useState<GameNumber[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [processingKey, setProcessingKey] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const notify = (title: string, msg: string) => {
    if (Platform.OS === "web") window.alert(`${title}\n${msg}`);
    else Alert.alert(title, msg);
  };

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError("");
    try {
      const [allProofs, allNumbers] = await Promise.all([
        PaymentService.getAll().catch(() => []),
        NumberService.getAllActive().catch(() => []),
        refreshNotifications().catch(() => {}),
      ]);
      setProofs(toList<PaymentProof & Record<string, any>>(allProofs));
      setActiveNumbers(toList<GameNumber>(allNumbers));
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || "Failed to load data.");
    } finally {
      setLoading(false);
    }
  }, [isAdmin, refreshNotifications]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!isAdmin) {
    return (
      <Screen title="Admin Notifications" subtitle="Access restricted">
        <View className="rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/40">
          <Text className="text-sm font-medium text-red-700 dark:text-red-300">
            Administrator permissions are required to view this screen.
          </Text>
        </View>
      </Screen>
    );
  }

  const pendingProofs = proofs.filter(
    (p) =>
      String(p.status) === "SUBMITTED" || p.status === "UNDER_REVIEW",
  );
  const pendingNumbers = activeNumbers.filter((n) => n.status === "RESERVED");

  const runAction = async (
    key: string,
    fn: () => Promise<any>,
    successMsg: string,
    fallbackMsg: string,
  ) => {
    try {
      setProcessingKey(key);
      setError("");
      await fn();
      notify("Success", successMsg);
      await loadData();
    } catch (e: any) {
      const msg = e?.response?.data?.message || fallbackMsg;
      setError(msg);
      notify("Action Failed", msg);
    } finally {
      setProcessingKey(null);
    }
  };

  const handleRejectProof = async (proofId: number) => {
    if (!rejectReason.trim()) {
      notify(
        "Reason Required",
        "Please provide a reason for rejecting this payment proof.",
      );
      return;
    }
    await runAction(
      `proof-${proofId}`,
      async () => {
        await PaymentService.reject(proofId, { note: rejectReason.trim() });
        setRejectingId(null);
        setRejectReason("");
      },
      "Payment rejected and numbers released.",
      "Could not reject payment proof.",
    );
  };

  return (
    <Screen
      title="Admin Notifications"
      subtitle="Review pending payment proofs, active reservations, and admin alerts."
    >
      <View className="mb-4 flex-row gap-3">
        <View className="flex-1">
          <StatCard
            icon={<Clock size={20} color="#d97706" />}
            label="Pending Proofs"
            value={pendingProofs.length}
          />
        </View>
        <View className="flex-1">
          <StatCard
            icon={<Bell size={20} color="#2563eb" />}
            label="Unread Alerts"
            value={unreadCount}
          />
        </View>
      </View>

      <View className="mb-4 flex-row flex-wrap gap-2">
        <AppButton
          title="Refresh"
          variant="secondary"
          icon={<RefreshCw size={15} color="#64748b" />}
          onPress={() => void loadData()}
        />
        {unreadCount > 0 ? (
          <AppButton
            title="Mark All Read"
            variant="secondary"
            icon={<CheckCheck size={15} color="#2563eb" />}
            onPress={() => void markAllRead()}
          />
        ) : null}
      </View>

      {error ? (
        <View className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-900 dark:bg-red-950/40">
          <Text className="text-xs text-red-700 dark:text-red-300">
            {error}
          </Text>
        </View>
      ) : null}

      {loading ? (
        <View className="py-10">
          <ActivityIndicator size="large" color="#2563eb" />
        </View>
      ) : (
        <View className="gap-6">
          {/* Pending Payment Proofs */}
          <View className="gap-3">
            <Text className="text-base font-bold text-slate-900 dark:text-white">
              Pending Payment Proofs ({pendingProofs.length})
            </Text>

            {pendingProofs.length === 0 ? (
              <View className="rounded-2xl border border-dashed border-slate-300 p-4 dark:border-slate-700">
                <Text className="text-center text-xs text-slate-500 dark:text-slate-400">
                  No payment proofs waiting for review.
                </Text>
              </View>
            ) : (
              pendingProofs.map((proof) => {
                const key = `proof-${proof.id}`;
                const busy = processingKey === key;
                const isRejecting = rejectingId === proof.id;

                return (
                  <View
                    key={proof.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <View className="mb-2 flex-row items-start justify-between gap-2">
                      <View className="flex-1">
                        <Text className="text-sm font-bold text-slate-900 dark:text-white">
                          {proof.provider || "Payment"} · Tickets{" "}
                          {formatCoveredTickets(proof)}
                        </Text>
                        <Text className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          Ref: {proof.transactionReference || "N/A"} ·{" "}
                          {proof.amount ?? 0} ETB
                        </Text>
                      </View>
                      <StatusPill status={proof.status} />
                    </View>

                    {proof.proofUrl ? (
                      <Pressable
                        onPress={() => setPreviewUrl(proof.proofUrl || null)}
                        className="mb-3 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700"
                      >
                        <Image
                          source={{ uri: proof.proofUrl }}
                          className="h-36 w-full"
                          resizeMode="cover"
                        />
                      </Pressable>
                    ) : null}

                    {isRejecting ? (
                      <View className="gap-2">
                        <TextInput
                          value={rejectReason}
                          onChangeText={setRejectReason}
                          placeholder="Reason for rejection..."
                          placeholderTextColor="#94a3b8"
                          className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                        <View className="flex-row gap-2">
                          <View className="flex-1">
                            <AppButton
                              title={busy ? "Rejecting..." : "Confirm Reject"}
                              variant="danger"
                              disabled={busy}
                              onPress={() => void handleRejectProof(proof.id)}
                            />
                          </View>
                          <AppButton
                            title="Cancel"
                            variant="secondary"
                            onPress={() => {
                              setRejectingId(null);
                              setRejectReason("");
                            }}
                          />
                        </View>
                      </View>
                    ) : (
                      <View className="flex-row gap-2">
                        <View className="flex-1">
                          <AppButton
                            title={busy ? "Working..." : "Verify"}
                            disabled={busy}
                            icon={<CheckCircle2 size={15} color="#ffffff" />}
                            onPress={() =>
                              void runAction(
                                key,
                                () => PaymentService.verify(proof.id),
                                "Payment verified and numbers confirmed.",
                                "Could not verify payment.",
                              )
                            }
                          />
                        </View>
                        <View className="flex-1">
                          <AppButton
                            title="Reject"
                            variant="danger"
                            disabled={busy}
                            onPress={() => setRejectingId(proof.id)}
                          />
                        </View>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>

          {/* Pending Reserved Numbers */}
          <View className="gap-3">
            <Text className="text-base font-bold text-slate-900 dark:text-white">
              Reserved Numbers ({pendingNumbers.length})
            </Text>

            {pendingNumbers.length === 0 ? (
              <View className="rounded-2xl border border-dashed border-slate-300 p-4 dark:border-slate-700">
                <Text className="text-center text-xs text-slate-500 dark:text-slate-400">
                  No active reserved numbers awaiting confirmation.
                </Text>
              </View>
            ) : (
              pendingNumbers.slice(0, 20).map((num) => {
                const key = `num-${num.id}`;
                const busy = processingKey === key;
                return (
                  <View
                    key={num.id}
                    className="flex-row items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-slate-900 dark:text-white">
                        #{num.number} · {num.gameTitle || `Game #${num.gameId}`}
                      </Text>
                      <Text className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {num.user?.name || `User #${num.userId ?? "N/A"}`}
                      </Text>
                    </View>
                    <AppButton
                      title={busy ? "..." : "Confirm"}
                      disabled={busy}
                      onPress={() =>
                        void runAction(
                          key,
                          () => NumberService.confirm(num.id),
                          `Number #${num.number} confirmed.`,
                          "Could not confirm number.",
                        )
                      }
                    />
                  </View>
                );
              })
            )}
          </View>

          {/* Notification Alerts Feed */}
          <View className="gap-3">
            <Text className="text-base font-bold text-slate-900 dark:text-white">
              Recent Alerts ({notifications.length})
            </Text>

            {notifications.length === 0 ? (
              <View className="rounded-2xl border border-dashed border-slate-300 p-4 dark:border-slate-700">
                <Text className="text-center text-xs text-slate-500 dark:text-slate-400">
                  No notification alerts.
                </Text>
              </View>
            ) : (
              notifications.map((n) => (
                <View
                  key={n.id}
                  className={`rounded-2xl border p-4 ${
                    n.isRead
                      ? "border-slate-200 bg-white opacity-80 dark:border-slate-800 dark:bg-slate-900"
                      : "border-blue-300 bg-blue-50/40 dark:border-blue-700 dark:bg-blue-950/30"
                  }`}
                >
                  <View className="flex-row items-start justify-between gap-2">
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-slate-900 dark:text-white">
                        {n.title || "Notification"}
                      </Text>
                      <Text className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                        {n.message}
                      </Text>
                    </View>
                    <View className="flex-row gap-1">
                      {!n.isRead ? (
                        <Pressable
                          onPress={() => void markRead(n.id)}
                          className="rounded-lg p-1.5"
                          accessibilityLabel="Mark as read"
                        >
                          <Check size={16} color="#2563eb" />
                        </Pressable>
                      ) : null}
                      <Pressable
                        onPress={() => void remove(n.id)}
                        className="rounded-lg p-1.5"
                        accessibilityLabel="Delete notification"
                      >
                        <Trash2 size={16} color="#ef4444" />
                      </Pressable>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>
        </View>
      )}

      {/* Full-screen proof preview modal */}
      <Modal
        visible={previewUrl !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewUrl(null)}
      >
        <Pressable
          onPress={() => setPreviewUrl(null)}
          className="flex-1 items-center justify-center bg-black/90 p-4"
        >
          {previewUrl ? (
            <Image
              source={{ uri: previewUrl }}
              className="h-4/5 w-full"
              resizeMode="contain"
            />
          ) : null}
        </Pressable>
      </Modal>
    </Screen>
  );
}
