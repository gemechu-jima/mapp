import {
  TranslatedText as Text,
  TranslatedTextInput as TextInput,
} from "@/components/common/TranslatedText";
import ImageUpload from "@/components/ImageUpload";
import AppButton from "@/components/ui/AppButton";
import Screen from "@/components/ui/Screen";
import StatusPill from "@/components/ui/StatusPill";
import { useAuth } from "@/context/AuthContext";
import FeatureNotice from "@/features/shared/FeatureNotice";
import { api } from "@/services/api";
import { PaymentService } from "@/services/payment.service";
import { ReservationService } from "@/services/reservation.service";
import { uploadImage } from "@/shared/uploadImage";
import {
  detectPaymentProvider,
  type DetectedPaymentMethod,
} from "@/shared/paymentDetector";
import { paymentOptions } from "@/shared/paymentOptions";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Platform, Pressable, Share, View } from "react-native";

type ActiveHold = {
  id: number;
  numberId: number;
  gameId: number;
  gameTitle: string;
  number: number;
  price: number;
  status: string;
  expiresAt: string | null;
};

function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return "00:00";
  const totalSeconds = Math.floor(msRemaining / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function PlayerPayments() {
  const { user } = useAuth();
  const params = useLocalSearchParams<{
    reservationId?: string;
    reservationIds?: string;
    numberIds?: string;
    gameId?: string;
  }>();

  const initialParamIds = useMemo(() => {
    const raw = params.numberIds || params.reservationIds || params.reservationId;
    if (!raw) return [];
    return raw.split(",").map(Number).filter(Boolean);
  }, [params.numberIds, params.reservationId, params.reservationIds]);

  const [pendingList, setPendingList] = useState<ActiveHold[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [loadingReservations, setLoadingReservations] = useState(true);
  const [now, setNow] = useState(() => Date.now());

  const [provider, setProvider] = useState("CBE");
  const [autoDetected, setAutoDetected] = useState<DetectedPaymentMethod>(null);
  const [reference, setReference] = useState("");
  const [refCheckState, setRefCheckState] = useState<{
    status: "idle" | "checking" | "valid" | "invalid";
    message: string;
  }>({ status: "idle", message: "" });
  const checkTimeoutRef = useRef<any>(null);

  const [proof, setProof] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const selectedPayment = paymentOptions.find(
    (option) => option.type === provider,
  );
  const [copied, setCopied] = useState(false);

  const notify = (heading: string, msg: string) =>
    Platform.OS === "web"
      ? window.alert(`${heading}\n${msg}`)
      : Alert.alert(heading, msg);

  // 1. Live 1-second ticker for countdown timers
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // 2. Fetch active unpaid RESERVED holds (status === 'RESERVED' && expiresAt !== null)
  const loadPendingReservations = useCallback(async () => {
    if (!user?.id) {
      setPendingList([]);
      setLoadingReservations(false);
      return;
    }

    try {
      setLoadingReservations(true);
      const response: any = await ReservationService.getByUser(user.id);
      
      const rawList = Array.isArray(response)
        ? response
        : Array.isArray(response?.data)
          ? response.data
          : [];
      console.log("response", response)
      const currentTime = Date.now();
      const activeHolds: ActiveHold[] = rawList
        .filter((r: any) => {
          const st = String(r.status || "").toUpperCase();
          // Only RESERVED rows with an active (non-null, future) expiry need payment upload.
          // When expiresAt is null, a payment proof is already UNDER_REVIEW.
          if (st !== "RESERVED" && st !== "PENDING") return false;
          if (!r.expiresAt) return false;
          return new Date(r.expiresAt).getTime() > currentTime;
        })
// In loadPendingReservations (.map):
      .map((r: any) => ({
        id: Number(r.id),
        numberId: Number(r.number?.id ?? r.numberId ?? r.gameNumberId ?? r.id),
        gameId: Number(r.gameId ?? r.game?.id ?? r.number?.gameId),
        gameTitle: r.gameTitle || r.game?.title || `Game #${r.gameId}`,
        number: Number(r.number?.number ?? r.ticketNumber ?? r.number ?? 0),
        price: Number(r.game?.numberPrice ?? r.numberPrice ?? r.amount ?? 0),
        status: String(r.status || "RESERVED").toUpperCase(),
        expiresAt: r.expiresAt,
      }));

      setPendingList(activeHolds);

      // Select URL-passed IDs if present, otherwise default to the first game's holds
      if (initialParamIds.length > 0) {
        const matched = activeHolds
          .filter(
            (item) =>
              initialParamIds.includes(item.id) ||
              initialParamIds.includes(item.numberId),
          )
          .map((item) => item.id);
        setSelectedIds(
          matched.length > 0
            ? matched
            : activeHolds
                .filter((i) => i.gameId === activeHolds[0]?.gameId)
                .map((i) => i.id),
        );
      } else if (activeHolds.length > 0) {
        const defaultGameId = params.gameId
          ? Number(params.gameId)
          : activeHolds[0].gameId;
        const gameHolds = activeHolds.filter((i) => i.gameId === defaultGameId);
        setSelectedIds(
          (gameHolds.length > 0 ? gameHolds : activeHolds).map((i) => i.id),
        );
      } else {
        setSelectedIds([]);
      }
    } catch {
      setPendingList([]);
    } finally {
      setLoadingReservations(false);
    }
  }, [user?.id, initialParamIds, params.gameId]);

  useFocusEffect(
    useCallback(() => {
      void loadPendingReservations();
    }, [loadPendingReservations]),
  );

  // Filter out items whose countdown just hit 0 in real time
  const activeReservations = useMemo(
    () =>
      pendingList.filter(
        (r) => Boolean(r.expiresAt) && new Date(r.expiresAt!).getTime() > now,
      ),
    [pendingList, now],
  );

  const selectedReservations = useMemo(
    () => activeReservations.filter((r) => selectedIds.includes(r.id)),
    [activeReservations, selectedIds],
  );
  //console.log("reservation",selectedReservations, activeReservations)

  const totalAmount = useMemo(
    () => selectedReservations.reduce((sum, r) => sum + (r.price || 0), 0),
    [selectedReservations],
  );

  const toggleSelectReservation = (item: ActiveHold) => {
    setSelectedIds((prev) => {
      if (prev.includes(item.id)) {
        return prev.filter((x) => x !== item.id);
      }
      // Keep selection scoped to one game per payment proof
      const existingGameIds = new Set(
        activeReservations
          .filter((r) => prev.includes(r.id))
          .map((r) => r.gameId),
      );
      if (existingGameIds.size > 0 && !existingGameIds.has(item.gameId)) {
        notify(
          "Single game per receipt",
          "Please submit separate payment proofs for different games.",
        );
        return [item.id];
      }
      return [...prev, item.id];
    });
  };

  const handleCopyNumber = async (number: string) => {
    try {
      if (
        Platform.OS === "web" &&
        typeof navigator !== "undefined" &&
        navigator.clipboard
      ) {
        await navigator.clipboard.writeText(number);
      } else {
        const { Clipboard } = require("react-native");
        if (Clipboard?.setString) {
          Clipboard.setString(number);
        } else {
          await Share.share({ message: number });
          return;
        }
      }

      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify(
        "Copy failed",
        "Please press and hold the account number to copy it.",
      );
    }
  };

  const runReferenceCheck = useCallback(
    (rawRef: string, targetProvider: string) => {
      if (checkTimeoutRef.current) {
        clearTimeout(checkTimeoutRef.current);
      }

      const clean = rawRef.trim();
      if (!clean || clean.length < 3) {
        setRefCheckState({ status: "idle", message: "" });
        return;
      }

      setRefCheckState({
        status: "checking",
        message: "Checking reference uniqueness...",
      });

      checkTimeoutRef.current = setTimeout(async () => {
        try {
          const firstSelected = selectedReservations[0];
          const res = await PaymentService.checkReference(clean, {
                provider: targetProvider,
                numberId: firstSelected ? firstSelected.numberId : undefined,
                gameId: firstSelected ? firstSelected.gameId : params.gameId,
          });

          if (res.isUnique) {
            setRefCheckState({
              status: "valid",
              message: res.message || "Reference is unique and valid.",
            });
          } else {
            setRefCheckState({
              status: "invalid",
              message:
                res.message ||
                "This transaction reference has already been used for this provider.",
            });
          }
        } catch {
          setRefCheckState({ status: "idle", message: "" });
        }
      }, 500);
    },
    [selectedReservations, params.gameId],
  );

  const handleReferenceChange = (text: string) => {
    setReference(text);
    const detected = detectPaymentProvider(text);
    const nextProvider = detected || provider;
    if (detected) {
      setProvider(detected);
      setAutoDetected(detected);
    }
    runReferenceCheck(text, nextProvider);
  };

  useEffect(() => {
    return () => {
      if (checkTimeoutRef.current) {
        clearTimeout(checkTimeoutRef.current);
      }
    };
  }, []);

  const handlePayment = async () => {
    if (selectedReservations.length === 0) {
      notify(
        "No active reservation",
        "You have no active reserved numbers selected, or your hold timer expired.",
      );
      return;
    }

    if (!selectedPayment) {
      notify("Error", "Please select a payment provider.");
      return;
    }

    if (!reference.trim()) {
      notify(
        "Missing reference",
        "Please enter your transaction reference number.",
      );
      return;
    }

    if (refCheckState.status === "invalid") {
      notify(
        "Duplicate reference",
        refCheckState.message ||
          "This reference number has already been used for this provider.",
      );
      return;
    }

    if (!proof) {
      notify("Missing proof", "Please upload your payment screenshot.");
      return;
    }

    try {
      setSubmitting(true);

      const proofFileName = `payment-proof-${Date.now()}.jpg`;

      // 1. Upload payment proof directly to Cloudinary
      const uploadedImage = await uploadImage(
        {
          uri: proof,
          name: proofFileName,
          type: "image/jpeg",
        },
        {
          folder: "payment-proofs",
          tags: ["payment-proof", selectedPayment.type],
        },
      );

      // 2. Submit ONE batch payment proof covering all selected numberIds for the game
      // (avoids hitting the unique (provider, transaction_reference) constraint)
      const firstItem = selectedReservations[0];
      const batchNumberIds = selectedReservations.map((r) => r.numberId);
      const batchTicketNumbers = selectedReservations
        .map((r) => r.number)
        .filter((n) => Number.isInteger(n) && n > 0);

      await api.post(`/numbers/${firstItem.numberId}/payment-proofs`, {
        gameId: firstItem.gameId,
        userId: user?.id,
        numberId: firstItem.numberId,
        numberIds: batchNumberIds,
        numbers: batchTicketNumbers,
        provider: selectedPayment.type,
        paymentMethod: selectedPayment.type,
        amount: totalAmount,
        transactionReference: reference.trim(),
        referenceNumber: reference.trim(),
        proofUrl: uploadedImage.url,
      });

      setSubmitted(true);
      if (Platform.OS === "web") {
        window.alert(
          "Payment submitted! Your hold timer is now paused while admin verifies your proof.",
        );
        router.replace("/(player)/reservations");
      } else {
        Alert.alert(
          "Payment submitted",
          "Your payment proof was submitted and your number hold is locked while admin verifies your payment.",
          [
            {
              text: "OK",
              onPress: () => router.replace("/(player)/reservations"),
            },
          ],
        );
      }
    } catch (error: any) {
      const msg =
        error?.response?.data?.message ??
        error?.message ??
        "Could not submit your payment proof. Please try again.";
      console.error("Payment submission failed:", msg);
      notify("Submission failed", msg);
      void loadPendingReservations();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen
      title="Submit Payment"
      subtitle="Transfer the exact total using the account details below before your hold timer expires."
    >
      <FeatureNotice
        title="Manual payment workflow"
        body="Transfer the exact total for your selected reserved numbers, then upload your payment screenshot before 00:00. Submitting freezes your hold while admin reviews it."
      />

      {/* Active Reserved Numbers from Database with Live Countdown */}
      {loadingReservations ? (
        <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <Text className="text-sm text-slate-500 dark:text-slate-400">
            Loading your active reservations…
          </Text>
        </View>
      ) : activeReservations.length > 0 ? (
        <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <View className="mb-2 flex-row items-center justify-between">
            <Text className="font-bold text-slate-900 dark:text-white">
              Active Reserved Numbers ({selectedReservations.length}/
              {activeReservations.length})
            </Text>
            <Text className="text-xs text-slate-500 dark:text-slate-400">
              Tap to select
            </Text>
          </View>

          <View className="gap-2">
            {activeReservations.map((item) => {
              const isSelected = selectedIds.includes(item.id);
              const remainingMs = item.expiresAt
                ? Math.max(0, new Date(item.expiresAt).getTime() - now)
                : 0;
              const isUrgent = remainingMs > 0 && remainingMs <= 60_000;

              return (
                <Pressable
                  key={item.id}
                  onPress={() => toggleSelectReservation(item)}
                  className={`flex-row items-center justify-between rounded-xl border p-3 ${
                    isSelected
                      ? "border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40"
                      : "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950"
                  }`}
                >
                  <View className="flex-1 flex-row items-center gap-2.5">
                    <Ionicons
                      name={isSelected ? "checkbox" : "square-outline"}
                      size={20}
                      color={isSelected ? "#2563EB" : "#94A3B8"}
                    />
                    <View className="flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-sm font-bold text-slate-900 dark:text-white"
                      >
                        {item.gameTitle} · Number #{item.number}
                      </Text>
                      <Text className="text-xs text-slate-500 dark:text-slate-400">
                        Ticket #{item.numberId} · {item.price} ETB
                      </Text>
                    </View>
                  </View>

                  {item.expiresAt ? (
                    <View
                      className={`flex-row items-center gap-1 rounded-lg px-2.5 py-1 ${
                        isUrgent
                          ? "bg-rose-100 dark:bg-rose-950/70"
                          : "bg-amber-100 dark:bg-amber-950/70"
                      }`}
                    >
                      <Ionicons
                        name="time-outline"
                        size={13}
                        color={isUrgent ? "#E11D48" : "#D97706"}
                      />
                      <Text
                        className={`text-xs font-extrabold ${
                          isUrgent
                            ? "text-rose-700 dark:text-rose-300"
                            : "text-amber-700 dark:text-amber-300"
                        }`}
                      >
                        {formatCountdown(remainingMs)}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <View className="mt-3 flex-row items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
            <Text className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Total Amount Due ({selectedReservations.length} ticket
              {selectedReservations.length === 1 ? "" : "s"})
            </Text>
            <Text className="text-base font-extrabold text-blue-600 dark:text-blue-400">
              {totalAmount} ETB
            </Text>
          </View>
        </View>
      ) : (
        <View className="mb-4 rounded-2xl border border-dashed border-slate-300 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
          <Text className="font-bold text-slate-900 dark:text-white">
            No active unpaid reservations
          </Text>
          <Text className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Your reserved numbers have either already had payment proofs
            submitted, expired and been released, or you haven't reserved any
            numbers yet.
          </Text>
          <View className="mt-3">
            <AppButton
              title="Browse Games"
              variant="secondary"
              onPress={() => router.push("/(player)/games")}
            />
          </View>
        </View>
      )}

      <View className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <Text className="mb-3 text-lg font-bold text-slate-900 dark:text-white">
          Submit payment proof
        </Text>

        {/* Provider selection */}
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="text-sm text-slate-600 dark:text-slate-300">
            Payment provider
          </Text>
          {autoDetected && (
            <Text className="text-xs font-medium text-blue-600 dark:text-blue-400">
              Auto-detected: {autoDetected}
            </Text>
          )}
        </View>
        <View className="mb-4 flex-row flex-wrap gap-2">
          {paymentOptions.map((p) => (
            <AppButton
              key={p.type}
              title={p.type}
              variant={provider === p.type ? "primary" : "secondary"}
              onPress={() => {
                setProvider(p.type);
                setAutoDetected(null);
                if (reference.trim()) {
                  runReferenceCheck(reference, p.type);
                }
              }}
            />
          ))}
        </View>

        {/* Payment info */}
        {selectedPayment && (
          <View className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900">
            <Text className="mb-3 text-base font-bold text-slate-900 dark:text-white">
              {selectedPayment.type} Payment Information
            </Text>

            <Text className="mb-1 text-sm text-slate-500 dark:text-slate-400">
              Account Holder
            </Text>
            <Text className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
              {selectedPayment.label}
            </Text>

            <Text className="mb-1 text-sm text-slate-500 dark:text-slate-400">
              Account Number
            </Text>

            <Pressable
              onPress={() => handleCopyNumber(selectedPayment.number)}
              className="flex-row items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2.5 active:opacity-80 dark:border-slate-700 dark:bg-slate-800"
            >
              <Text
                selectable
                className="text-lg font-bold text-blue-600 dark:text-blue-400"
              >
                {selectedPayment.number}
              </Text>

              <View
                className={`flex-row items-center gap-1 rounded-md px-2.5 py-1 ${
                  copied
                    ? "bg-green-100 dark:bg-green-900/40"
                    : "bg-blue-50 dark:bg-blue-900/30"
                }`}
              >
                <Ionicons
                  name={copied ? "checkmark-outline" : "copy-outline"}
                  size={15}
                  color={copied ? "#16A34A" : "#2563EB"}
                />
                <Text
                  className={`text-xs font-bold ${
                    copied
                      ? "text-green-700 dark:text-green-400"
                      : "text-blue-600 dark:text-blue-400"
                  }`}
                >
                  {copied ? "Copied!" : "Copy"}
                </Text>
              </View>
            </Pressable>
          </View>
        )}

        {/* Transaction reference */}
        <Text className="mb-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
          Transaction reference *
        </Text>
        <TextInput
          value={reference}
          onChangeText={handleReferenceChange}
          placeholder="e.g. FT240101... or DBR..."
          placeholderTextColor="#94a3b8"
          autoCapitalize="characters"
          className={`rounded-xl border px-4 py-3 text-slate-900 dark:bg-slate-900 dark:text-white ${
            refCheckState.status === "invalid"
              ? "border-red-500"
              : refCheckState.status === "valid"
                ? "border-emerald-500"
                : "border-slate-200 dark:border-slate-700"
          }`}
        />
        {refCheckState.status === "checking" && (
          <Text className="mb-4 mt-1 text-xs text-slate-500">
            Checking reference uniqueness...
          </Text>
        )}
        {refCheckState.status === "valid" && (
          <Text className="mb-4 mt-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            ✓ {refCheckState.message}
          </Text>
        )}
        {refCheckState.status === "invalid" && (
          <Text className="mb-4 mt-1 text-xs font-semibold text-red-600 dark:text-red-400">
            ⚠️ {refCheckState.message}
          </Text>
        )}
        {refCheckState.status === "idle" && (
          <Text className="mb-4 mt-1 text-xs text-slate-400">
            Enter your bank or mobile money transaction ID.
          </Text>
        )}

        {/* Screenshot */}
        <Text className="mb-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
          Payment screenshot *
        </Text>
        <ImageUpload
          value={proof || null}
          onChange={setProof}
          label="Payment proof"
          placeholder="Select your payment screenshot"
        />

        <View className="mt-4">
          <AppButton
            title={
              submitting
                ? "Submitting..."
                : selectedReservations.length > 0
                  ? `Submit Payment Proof (${totalAmount} ETB)`
                  : "Submit Payment Proof"
            }
            onPress={handlePayment}
            disabled={
              submitting || submitted || selectedReservations.length === 0
            }
            loading={submitting}
            className={
              submitted
                ? "bg-emerald-600"
                : submitting
                  ? "bg-blue-400"
                  : "bg-blue-600 active:bg-blue-700"
            }
          />
        </View>

        {submitted ? (
          <View className="mt-4">
            <StatusPill status="UNDER_REVIEW" />
            <Text className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Your payment proof is under review and your hold timer is frozen.
              The admin will verify and confirm your tickets.
            </Text>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}