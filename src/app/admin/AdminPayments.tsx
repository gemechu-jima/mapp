import {
  TranslatedText as Text,
  TranslatedTextInput as TextInput,
} from "@/components/common/TranslatedText";
import AppButton from "@/components/ui/AppButton";
import Screen from "@/components/ui/Screen";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";
import FeatureNotice from "@/features/shared/FeatureNotice";
import Search, { useSearch } from "@/features/shared/Search";
import { PaymentService } from "@/services/payment.service";
import type { PaymentProof } from "@/types/payment";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";

function formatCoveredTickets(p: PaymentProof & Record<string, any>): string {
  if (Array.isArray(p.ticketNumbers) && p.ticketNumbers.length > 0) {
    return p.ticketNumbers.map((n: any) => `#${n}`).join(", ");
  }
  if (Array.isArray(p.numberIds) && p.numberIds.length > 0) {
    return p.numberIds.map((id) => `#${id}`).join(", ");
  }
  if (p.number?.number != null) {
    return `#${p.number.number}`;
  }
  if (p.numberId != null) {
    return `#${p.numberId}`;
  }
  return "—";
}

function formatPlayerName(p: PaymentProof & Record<string, any>): string {
  if (p.user) {
    const full = `${p.user.firstName ?? ""} ${p.user.lastName ?? ""}`.trim();
    if (full) return full;
    if (p.user.phoneNumber) return p.user.phoneNumber;
  }
  return p.playerName || `Player #${p.userId ?? p.id}`;
}

export default function AdminPayments() {
  const [data, setData] = useState<PaymentProof[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [busyId, setBusyId] = useState<number | null>(null);

  // Reject / Report reason modal state
  const [reason, setReason] = useState("");
  const [reportingProof, setReportingProof] = useState<PaymentProof | null>(
    null,
  );

  // Full-screen receipt preview modal
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const notify = (title: string, msg: string) =>
    Platform.OS === "web"
      ? window.alert(`${title}\n${msg}`)
      : Alert.alert(title, msg);

  const loadPayments = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError("");
    }
    try {
      const r: any = await PaymentService.getAll();
      setData(Array.isArray(r) ? r : (r?.proofs ?? r?.data ?? []));
    } catch (e: any) {
      if (!silent) {
        setError(
          e?.response?.data?.message || e.message || "Failed to load payments.",
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadPayments(false);
      const interval = setInterval(() => void loadPayments(true), 15_000);
      return () => clearInterval(interval);
    }, [loadPayments]),
  );

  const {
    query,
    setQuery,
    filteredItems: filtered,
  } = useSearch(data, (p) => [
    p.transactionReference,
    p.provider,
    p.status,
    p.game?.title,
    p.user?.firstName,
    p.user?.lastName,
    p.user?.phoneNumber,
    formatCoveredTickets(p),
    String(p.id),
  ]);

  const totalAmount = useMemo(
    () => filtered.reduce((sum, p) => sum + Number(p.amount || 0), 0),
    [filtered],
  );
  const verifiedCount = useMemo(
    () => filtered.filter((p) => p.status === "VERIFIED").length,
    [filtered],
  );
  const pendingCount = useMemo(
    () => filtered.filter((p) => p.status === "UNDER_REVIEW").length,
    [filtered],
  );

  const verify = async (id: number) => {
    try {
      setBusyId(id);
      await PaymentService.verify(id, {});
      setData((prev) =>
        prev.map((p) => (p.id === id ? { ...p, status: "VERIFIED" } : p)),
      );
      notify("Payment verified", "All covered numbers have been confirmed.");
    } catch (e: any) {
      notify(
        "Verify failed",
        e?.message || e?.response?.data?.message || "Verify failed.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const submitRejectOrReport = async () => {
    if (!reportingProof) return;
    if (!reason.trim()) {
      notify("Reason required", "Please provide a reason.");
      return;
    }

    const target = reportingProof;
    const trimmedReason = reason.trim();

    try {
      setBusyId(target.id);
      if (target.status === "VERIFIED") {
        await PaymentService.reportMistake(target.id, {
          reason: trimmedReason,
        });
        notify("Report submitted", "The mistake report has been recorded.");
      } else {
        await PaymentService.reject(target.id, { note: trimmedReason });
        setData((prev) =>
          prev.map((p) =>
            p.id === target.id
              ? { ...p, status: "REJECTED", reviewNote: trimmedReason }
              : p,
          ),
        );
        notify(
          "Payment rejected",
          "Covered numbers have been released back to available.",
        );
      }
      setReportingProof(null);
      setReason("");
    } catch (e: any) {
      notify(
        "Action failed",
        e?.message || e?.response?.data?.message || "Action failed.",
      );
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center py-20">
        <ActivityIndicator size="large" color="#2563EB" />
        <Text className="mt-3 text-sm text-slate-500">Loading payments…</Text>
      </View>
    );
  }

  return (
    <Screen
      title="Payments"
      subtitle="Verify player payment proofs and confirm tickets"
    >
      {/* Top Action Bar: Table/Card View Switcher + Refresh */}
      <View className="mb-4 flex-row items-center justify-end gap-2">
        <Pressable
          onPress={() =>
            setViewMode((v) => (v === "table" ? "cards" : "table"))
          }
          className="flex-row items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 active:bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
        >
          <Ionicons
            name={viewMode === "table" ? "grid-outline" : "list-outline"}
            size={15}
            color="#334155"
          />
          <Text className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            {viewMode === "table" ? "Card View" : "Table View"}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            setQuery("");
            void loadPayments(false);
          }}
          className="flex-row items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 active:bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
        >
          <Ionicons name="refresh-outline" size={15} color="#334155" />
          <Text className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Refresh
          </Text>
        </Pressable>
      </View>

      {/* Summary Stat Cards */}
      <View className="mb-4 flex-row gap-3">
        <View className="flex-1">
          <StatCard
            label="Total Amount"
            value={`${totalAmount} ETB`}
            icon={<Ionicons name="cash-outline" size={18} color="#2563EB" />}
          />
        </View>
        <View className="flex-1">
          <StatCard
            label="Verified"
            value={verifiedCount}
            icon={
              <Ionicons
                name="checkmark-circle-outline"
                size={18}
                color="#16A34A"
              />
            }
          />
        </View>
        <View className="flex-1">
          <StatCard
            label="Under Review"
            value={pendingCount}
            icon={<Ionicons name="time-outline" size={18} color="#D97706" />}
          />
        </View>
      </View>

      {error ? (
        <View className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-900/40 dark:bg-red-950/30">
          <Text className="text-sm text-red-800 dark:text-red-300">
            {error}
          </Text>
        </View>
      ) : null}

      <Search
        value={query}
        onChangeText={setQuery}
        placeholder="Search by reference, provider, player, ticket, or status…"
        resultCount={filtered.length}
      />

      {filtered.length === 0 ? (
        <FeatureNotice
          title="No payments found"
          body="Payment proof submissions will appear here for admin review."
        />
      ) : viewMode === "cards" ? (
        /* CARD VIEW */
        filtered.map((p) => {
          const isUnderReview = p.status === "UNDER_REVIEW";
          const proofImg = p.proofUrl || null;
          const playerName = formatPlayerName(p);
          const ticketsLabel = formatCoveredTickets(p);

          return (
            <View
              key={p.id}
              className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <View className="mb-3 flex-row items-start justify-between">
                <View className="mr-3 flex-1">
                  <Text className="font-bold text-slate-900 dark:text-white">
                    {p.provider || "Transfer"} · #{p.id}
                  </Text>
                  <Text className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                    {playerName} · {p.amount || 0} ETB
                  </Text>
                  <Text className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {p.game?.title ? `${p.game.title} · ` : ""}Tickets:{" "}
                    {ticketsLabel}
                  </Text>
                  {p.transactionReference ? (
                    <Text className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
                      Ref: {p.transactionReference}
                    </Text>
                  ) : null}
                </View>
                <StatusPill status={p.status} />
              </View>

              {p.status === "REJECTED" && p.reviewNote ? (
                <View className="mb-3 rounded-xl bg-rose-50 px-3 py-2 dark:bg-rose-950/50">
                  <Text className="text-xs text-rose-700 dark:text-rose-300">
                    Rejected: {p.reviewNote}
                  </Text>
                </View>
              ) : null}

              {proofImg ? (
                <Pressable
                  onPress={() => setPreviewUrl(proofImg)}
                  className="mb-3 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700"
                >
                  <Image
                    source={{ uri: proofImg }}
                    style={{ width: "100%", height: 180 }}
                    resizeMode="cover"
                  />
                </Pressable>
              ) : null}

              {isUnderReview ? (
                <View className="flex-row gap-2">
                  <View className="flex-1">
                    <AppButton
                      title={busyId === p.id ? "Verifying…" : "Verify ✓"}
                      disabled={busyId === p.id}
                      onPress={() => verify(p.id)}
                    />
                  </View>
                  <View className="flex-1">
                    <AppButton
                      title="Reject"
                      variant="danger"
                      disabled={busyId === p.id}
                      onPress={() => {
                        setReason("");
                        setReportingProof(p);
                      }}
                    />
                  </View>
                </View>
              ) : p.status === "VERIFIED" ? (
                <AppButton
                  title="Report mistake"
                  variant="secondary"
                  disabled={busyId === p.id}
                  onPress={() => {
                    setReason("");
                    setReportingProof(p);
                  }}
                />
              ) : null}
            </View>
          );
        })
      ) : (
        /* TABLE VIEW */
        <View className="mb-4 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <ScrollView horizontal showsHorizontalScrollIndicator>
            <View className="min-w-[880px]">
              {/* Table Header */}
              <View className="flex-row border-b border-slate-200 bg-slate-100 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/80">
                <Text className="w-44 text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
                  Reference
                </Text>
                <Text className="w-28 text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
                  Tickets
                </Text>
                <Text className="w-24 text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
                  Provider
                </Text>
                <Text className="w-24 text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
                  Amount
                </Text>
                <Text className="w-24 text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
                  Proof
                </Text>
                <Text className="w-32 text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
                  Status
                </Text>
                <Text className="w-36 text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
                  Actions
                </Text>
              </View>

              {/* Table Rows */}
              {filtered.map((p) => {
                const proofImg = p.proofUrl || null;
                const isUnderReview = p.status === "UNDER_REVIEW";
                const playerName = formatPlayerName(p);
                const ticketsLabel = formatCoveredTickets(p);

                return (
                  <View
                    key={p.id}
                    className="flex-row items-center border-b border-slate-100 px-4 py-3.5 dark:border-slate-800"
                  >
                    {/* Reference + Player */}
                    <View className="w-44 pr-2">
                      <Text
                        numberOfLines={1}
                        className="font-semibold text-slate-800 dark:text-white"
                      >
                        {p.transactionReference || "—"}
                      </Text>
                      <Text
                        numberOfLines={1}
                        className="mt-0.5 text-xs text-slate-500 dark:text-slate-400"
                      >
                        #{p.id} · {playerName}
                      </Text>
                    </View>

                    {/* Covered Tickets */}
                    <View className="w-28 pr-2">
                      <Text
                        numberOfLines={2}
                        className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        {ticketsLabel}
                      </Text>
                    </View>

                    {/* Provider */}
                    <Text className="w-24 text-sm text-slate-700 dark:text-slate-300">
                      {p.provider || "—"}
                    </Text>

                    {/* Amount */}
                    <Text className="w-24 font-semibold text-slate-800 dark:text-white">
                      {p.amount || 0} ETB
                    </Text>

                    {/* Proof Thumbnail + View */}
                    <View className="w-24">
                      {proofImg ? (
                        <Pressable
                          onPress={() => setPreviewUrl(proofImg)}
                          className="flex-row items-center gap-1.5"
                        >
                          <Image
                            source={{ uri: proofImg }}
                            className="h-8 w-8 rounded border border-slate-200"
                            resizeMode="cover"
                          />
                          <Text className="text-xs font-bold text-blue-600 dark:text-blue-400">
                            View
                          </Text>
                        </Pressable>
                      ) : (
                        <Text className="text-xs text-slate-400">No image</Text>
                      )}
                    </View>

                    {/* Status */}
                    <View className="w-32">
                      <StatusPill status={p.status} />
                    </View>

                    {/* Actions */}
                    <View className="w-36 flex-row items-center gap-2">
                      {isUnderReview ? (
                        <>
                          <Pressable
                            disabled={busyId === p.id}
                            onPress={() => verify(p.id)}
                            className="rounded-lg bg-emerald-50 px-2.5 py-1.5 active:bg-emerald-100 dark:bg-emerald-950/60"
                          >
                            <Text className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                              ✓ Verify
                            </Text>
                          </Pressable>
                          <Pressable
                            disabled={busyId === p.id}
                            onPress={() => {
                              setReason("");
                              setReportingProof(p);
                            }}
                            className="rounded-lg bg-rose-50 px-2.5 py-1.5 active:bg-rose-100 dark:bg-rose-950/60"
                          >
                            <Text className="text-xs font-bold text-rose-700 dark:text-rose-300">
                              ✕ Reject
                            </Text>
                          </Pressable>
                        </>
                      ) : p.status === "VERIFIED" ? (
                        <Pressable
                          disabled={busyId === p.id}
                          onPress={() => {
                            setReason("");
                            setReportingProof(p);
                          }}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-slate-700"
                        >
                          <Text className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                            Report
                          </Text>
                        </Pressable>
                      ) : (
                        <Text className="text-xs text-slate-400">
                          {p.status}
                        </Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>
      )}

      {/* Reject / Report Reason Modal */}
      <Modal
        visible={Boolean(reportingProof)}
        transparent
        animationType="fade"
        onRequestClose={() => setReportingProof(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View className="w-full max-w-md rounded-2xl bg-white p-5 dark:bg-slate-900">
            <Text className="mb-1 text-base font-bold text-slate-900 dark:text-white">
              {reportingProof?.status === "VERIFIED"
                ? "Report mistake"
                : "Reject payment proof"}
            </Text>
            <Text className="mb-3 text-xs text-slate-500">
              #{reportingProof?.id} · {reportingProof?.provider} ·{" "}
              {reportingProof?.amount} ETB · Tickets:{" "}
              {reportingProof ? formatCoveredTickets(reportingProof) : ""}
            </Text>

            <TextInput
              value={reason}
              onChangeText={setReason}
              multiline
              placeholder="Describe the issue or rejection reason"
              placeholderTextColor="#94a3b8"
              className="min-h-24 rounded-xl border border-slate-200 p-3 text-slate-900 dark:border-slate-700 dark:text-white"
            />

            <View className="mt-4 flex-row gap-2">
              <View className="flex-1">
                <AppButton
                  title={
                    busyId === reportingProof?.id
                      ? "Submitting…"
                      : reportingProof?.status === "VERIFIED"
                        ? "Submit report"
                        : "Confirm reject"
                  }
                  variant="danger"
                  disabled={busyId === reportingProof?.id}
                  onPress={submitRejectOrReport}
                />
              </View>
              <View className="flex-1">
                <AppButton
                  title="Cancel"
                  variant="secondary"
                  disabled={busyId === reportingProof?.id}
                  onPress={() => {
                    setReportingProof(null);
                    setReason("");
                  }}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Full-Screen Receipt Preview Modal */}
      <Modal
        visible={Boolean(previewUrl)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewUrl(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/90 p-4">
          <Pressable
            onPress={() => setPreviewUrl(null)}
            className="mb-3 self-end rounded-full bg-white/15 px-4 py-2"
          >
            <Text className="text-xs font-bold text-white">✕ Close</Text>
          </Pressable>
          {previewUrl ? (
            <Image
              source={{ uri: previewUrl }}
              style={{ width: "100%", height: "80%" }}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>
    </Screen>
  );
}
