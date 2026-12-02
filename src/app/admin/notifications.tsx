import {
  TranslatedText as Text,
  TranslatedTextInput as TextInput,
} from "@/components/common/TranslatedText";
import AppButton from "@/components/ui/AppButton";
import Screen from "@/components/ui/Screen";
import StatusPill from "@/components/ui/StatusPill";
import StatCard from "@/components/ui/StatCard";
import { PaymentService } from "@/services/payment.service";
import { NumberService } from "@/services/number.service";
import type { PaymentProof } from "@/types/payment";
import type { GameNumber } from "@/types/number";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Image, Platform, Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { translateUiText } from "@/i18n/uiTranslations";
import { ArrowLeft, CheckCircle2, Clock, RefreshCw } from "lucide-react-native";

function formatCoveredNumbers(proof: PaymentProof): string {
  const ids =
    Array.isArray(proof.numberIds) && proof.numberIds.length > 0
      ? proof.numberIds
      : proof.numberId != null
        ? [proof.numberId]
        : [];
  if (ids.length === 0) return "N/A";
  return ids.map((id) => `#${id}`).join(", ");
}

export default function AdminNotifications() {
  const params = useLocalSearchParams<{ highlightId?: string }>();
  const [proofs, setProofs] = useState<PaymentProof[]>([]);
  const [activeNumbers, setActiveNumbers] = useState<GameNumber[]>([]);
  const [loading, setLoading] = useState(true);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [processingKey, setProcessingKey] = useState<string | null>(null);

  const notify = (title: string, msg: string) =>
    Platform.OS === "web"
      ? window.alert(`${title}\n${msg}`)
      : Alert.alert(title, msg);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [allProofs, allNumbers] = await Promise.all([
        PaymentService.getAll().catch(() => []),
        NumberService.getAllActive().catch(() => []),
      ]);
      setProofs(Array.isArray(allProofs) ? allProofs : []);
      setActiveNumbers(Array.isArray(allNumbers) ? allNumbers : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Proofs currently awaiting admin verification
  const pendingProofs = useMemo(
    () => proofs.filter((p) => p.status === "UNDER_REVIEW"),
    [proofs],
  );

  // Active holds awaiting payment upload (exclude holds frozen under payment review: expiresAt === null)
  const pendingNumbers = useMemo(
    () =>
      activeNumbers.filter(
        (n) => n.status === "RESERVED" && n.expiresAt !== null,
      ),
    [activeNumbers],
  );

  const handleConfirmProof = async (proof: PaymentProof) => {
    const key = `proof-${proof.id}`;
    try {
      setProcessingKey(key);
      await PaymentService.verify(proof.id);
      notify(
        "Payment Confirmed",
        `Ticket(s) ${formatCoveredNumbers(proof)} confirmed successfully!`,
      );
      await loadData();
    } catch (e: any) {
      notify(
        "Action Failed",
        e?.response?.data?.message ?? e?.message ?? "Could not confirm payment.",
      );
    } finally {
      setProcessingKey(null);
    }
  };

  const handleRejectProof = async (proof: PaymentProof) => {
    if (!rejectReason.trim()) {
      notify(
        "Reason Required",
        "Please provide a reason for rejecting this payment proof.",
      );
      return;
    }
    const key = `proof-${proof.id}`;
    try {
      setProcessingKey(key);
      const trimmed = rejectReason.trim();
      await PaymentService.reject(proof.id, {
        reviewNote: trimmed,
        note: trimmed,
      } as any);
      notify(
        "Payment Rejected",
        `Proof #${proof.id} rejected and ticket(s) ${formatCoveredNumbers(proof)} released.`,
      );
      setRejectingId(null);
      setRejectReason("");
      await loadData();
    } catch (e: any) {
      notify(
        "Action Failed",
        e?.response?.data?.message ?? e?.message ?? "Could not reject payment.",
      );
    } finally {
      setProcessingKey(null);
    }
  };

  const handleQuickConfirmNumber = async (numberId: number) => {
    const key = `num-${numberId}`;
    try {
      setProcessingKey(key);
      await NumberService.confirm(numberId);
      notify("Number Confirmed", `Ticket #${numberId} has been confirmed directly.`);
      await loadData();
    } catch (e: any) {
      notify(
        "Confirmation Failed",
        e?.response?.data?.message ?? e?.message ?? "Could not confirm number.",
      );
    } finally {
      setProcessingKey(null);
    }
  };

  const handleQuickCancelNumber = async (numberId: number) => {
    const key = `num-${numberId}`;
    try {
      setProcessingKey(key);
      await NumberService.cancel(numberId);
      notify(
        "Number Released",
        `Ticket #${numberId} has been released back to Available.`,
      );
      await loadData();
    } catch (e: any) {
      notify(
        "Action Failed",
        e?.response?.data?.message ?? e?.message ?? "Could not release number.",
      );
    } finally {
      setProcessingKey(null);
    }
  };

  return (
    <Screen
      title="Admin Notifications"
      subtitle="Review payment proofs under verification and monitor active number holds."
    >
      {/* Top action / refresh bar */}
      <View className="mb-4 flex-row items-center justify-between">
        <Pressable
          onPress={() => router.back()}
          className="flex-row items-center rounded-xl bg-white p-3 dark:bg-slate-900"
        >
          <ArrowLeft size={18} color="#64748b" />
          <Text className="ml-2 text-sm font-semibold text-slate-700 dark:text-white">
            Back
          </Text>
        </Pressable>

        <Pressable
          onPress={() => void loadData()}
          disabled={loading}
          className="flex-row items-center rounded-xl bg-blue-600 px-4 py-3"
        >
          <RefreshCw size={16} color="white" />
          <Text className="ml-2 text-sm font-bold text-white">Refresh</Text>
        </Pressable>
      </View>

      {/* Stats summary */}
      <View className="mb-6 flex-row gap-3">
        <StatCard
          label="Under Review"
          value={pendingProofs.length}
          icon="💳"
        />
        <StatCard
          label="Active Holds"
          value={pendingNumbers.length}
          icon="⏳"
        />
      </View>

      {/* Section 1: Payment Proofs Awaiting Verification */}
      <View className="mb-6">
        <View className="mb-3 flex-row items-center justify-between">
          <Text className="text-lg font-bold text-slate-900 dark:text-white">
            Payment Proofs Under Review ({pendingProofs.length})
          </Text>
          <Text className="text-xs text-slate-500">Requires Admin Action</Text>
        </View>

        {loading ? (
          <Text className="text-slate-500">Loading notifications...</Text>
        ) : pendingProofs.length === 0 ? (
          <View className="items-center rounded-2xl border border-dashed border-slate-300 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <CheckCircle2 size={32} color="#10b981" />
            <Text className="mt-2 font-semibold text-slate-800 dark:text-white">
              No payment proofs under review
            </Text>
            <Text className="mt-1 text-center text-xs text-slate-500">
              When players submit payment screenshots, they will appear here immediately for verification or rejection.
            </Text>
          </View>
        ) : (
          pendingProofs.map((proof) => {
            const isTarget = params.highlightId === String(proof.id);
            const isBusy = processingKey === `proof-${proof.id}`;
            const coveredLabels = formatCoveredNumbers(proof);
            const timestamp = proof.createdAt;

            return (
              <View
                key={proof.id}
                className={`mb-4 rounded-2xl border bg-white p-4 dark:bg-slate-900 ${
                  isTarget
                    ? "border-blue-500 shadow-md ring-2 ring-blue-400"
                    : "border-slate-200 dark:border-slate-800"
                }`}
              >
                <View className="mb-2 flex-row items-start justify-between">
                  <View className="mr-2 flex-1">
                    <Text className="text-base font-bold text-slate-900 dark:text-white">
                      {proof.provider} · Proof #{proof.id}
                    </Text>
                    <Text className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {proof.game?.title ? `${proof.game.title} · ` : ""}
                      Ticket(s): {coveredLabels} · {proof.amount} ETB
                    </Text>
                    {proof.user ? (
                      <Text className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Player:{" "}
                        {[proof.user.firstName, proof.user.lastName]
                          .filter(Boolean)
                          .join(" ") || `User #${proof.userId}`}{" "}
                        {proof.user.phoneNumber ? `(${proof.user.phoneNumber})` : ""}
                      </Text>
                    ) : null}
                    {proof.transactionReference ? (
                      <Text className="mt-1 font-mono text-xs text-blue-600 dark:text-blue-400">
                        Ref: {proof.transactionReference}
                      </Text>
                    ) : null}
                    {timestamp ? (
                      <Text className="mt-1 text-xs text-slate-400">
                        Submitted: {new Date(timestamp).toLocaleString()}
                      </Text>
                    ) : null}
                  </View>
                  <StatusPill status={proof.status} />
                </View>

                {/* Screenshot view */}
                {proof.proofUrl ? (
                  <View className="my-3 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                    <Image
                      source={{ uri: proof.proofUrl }}
                      style={{ width: "100%", height: 200 }}
                      resizeMode="cover"
                    />
                  </View>
                ) : (
                  <View className="my-2 rounded-lg bg-amber-50 p-2 dark:bg-amber-950">
                    <Text className="text-xs text-amber-700 dark:text-amber-300">
                      No screenshot attached (Reference number provided)
                    </Text>
                  </View>
                )}

                {/* Action buttons: Confirm or Reject */}
                {rejectingId === proof.id ? (
                  <View className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-900 dark:bg-red-950">
                    <Text className="mb-2 text-xs font-semibold text-red-900 dark:text-red-200">
                      Rejection Reason (Player will be notified):
                    </Text>
                    <TextInput
                      value={rejectReason}
                      onChangeText={setRejectReason}
                      placeholder="e.g. Invalid reference or mismatched transfer amount"
                      placeholderTextColor="#94a3b8"
                      className="mb-3 rounded-lg border border-red-300 bg-white p-2.5 text-xs text-slate-900 dark:border-red-800 dark:bg-slate-900 dark:text-white"
                    />
                    <View className="flex-row gap-2">
                      <View className="flex-1">
                        <AppButton
                          title="Confirm Reject"
                          variant="danger"
                          loading={isBusy}
                          disabled={isBusy}
                          onPress={() => void handleRejectProof(proof)}
                        />
                      </View>
                      <View className="flex-1">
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
                  </View>
                ) : (
                  <View className="mt-3 flex-row gap-2">
                    <View className="flex-1">
                      <AppButton
                        title="Confirm & Verify ✓"
                        variant="primary"
                        loading={isBusy}
                        disabled={isBusy}
                        onPress={() => void handleConfirmProof(proof)}
                      />
                    </View>
                    <View className="flex-1">
                      <AppButton
                        title="Reject Proof"
                        variant="danger"
                        disabled={isBusy}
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

      {/* Section 2: Active Reserved Numbers (Awaiting Payment Upload) */}
      <View className="mb-6">
        <View className="mb-3 flex-row items-center justify-between">
          <Text className="text-lg font-bold text-slate-900 dark:text-white">
            Active Holds ({pendingNumbers.length})
          </Text>
          <Text className="text-xs text-slate-500">Awaiting Payment</Text>
        </View>

        {pendingNumbers.length === 0 ? (
          <View className="items-center rounded-2xl border border-dashed border-slate-300 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <Clock size={32} color="#64748b" />
            <Text className="mt-2 font-semibold text-slate-800 dark:text-white">
              No active unpaid holds
            </Text>
            <Text className="mt-1 text-center text-xs text-slate-500">
              Numbers reserved by players without a submitted payment proof appear here until they pay or expire.
            </Text>
          </View>
        ) : (
          pendingNumbers.map((num) => {
            const isBusy = processingKey === `num-${num.id}`;
            return (
              <View
                key={num.id}
                className="mb-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <View className="flex-row items-start justify-between">
                  <View className="mr-2 flex-1">
                    <Text className="font-bold text-slate-900 dark:text-white">
                      Number #{num.number} · {num.gameTitle || `Game #${num.gameId}`}
                    </Text>
                    <Text className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      Player: {num.user?.name || `User #${num.userId}`} (
                      {num.user?.phoneNumber || "No phone"})
                    </Text>
                    {num.expiresAt ? (
                      <Text className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                        Expires: {new Date(num.expiresAt).toLocaleTimeString()}
                      </Text>
                    ) : null}
                  </View>
                  <StatusPill status={num.status} />
                </View>

                <View className="mt-3 flex-row gap-2">
                  <View className="flex-1">
                    <AppButton
                      title="Direct Confirm"
                      variant="primary"
                      loading={isBusy}
                      disabled={isBusy}
                      onPress={() => void handleQuickConfirmNumber(num.id)}
                    />
                  </View>
                  <View className="flex-1">
                    <AppButton
                      title="Release Number"
                      variant="secondary"
                      loading={isBusy}
                      disabled={isBusy}
                      onPress={() => void handleQuickCancelNumber(num.id)}
                    />
                  </View>
                </View>
              </View>
            );
          })
        )}
      </View>
    </Screen>
  );
}