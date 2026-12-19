import AuthPromptModal from "@/components/common/AuthPromptModal";
import { TranslatedText as Text } from "@/components/common/TranslatedText";
import AppButton from "@/components/ui/AppButton";
import { useAuth } from "@/context/AuthContext";
import DrawResultCard from "@/features/draws/DrawResultCard";
import NumberBoard, {
  getNumberStats,
  normalizeNumberCells,
} from "@/features/numbers/NumberBoard";
import { type NumberCell } from "@/features/numbers/NumberGrid";
import FeatureNotice from "@/features/shared/FeatureNotice";
import { DrawService } from "@/services/draw.service";
import { GameService } from "@/services/game.service";
import { NumberService } from "@/services/number.service";
import type { DrawResponse } from "@/types/draw";
import { GameStatus, type Game } from "@/types/game";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, CalendarClock, Clock3, Hash, Ticket } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Platform, Pressable, RefreshControl, ScrollView, View } from "react-native";

export default function GameDetailsScreen() {
  const params = useLocalSearchParams<{
    gameId?: string;
    title?: string;
    totalNumbers?: string;
    reservationMinutes?: string;
    numberPrice?: string;
    maxNumbersPerPlayer?: string;
    status?: string;
  }>();

  const gameId = Number(params.gameId);
  const { user } = useAuth();

  const [game, setGame] = useState<Game | null>(null);
  const [numbers, setNumbers] = useState<NumberCell[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [drawResults, setDrawResults] = useState<DrawResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const notify = (heading: string, msg: string) =>
    Platform.OS === "web"
      ? window.alert(`${heading}\n${msg}`)
      : Alert.alert(heading, msg);

  const loadData = useCallback(
    async (silent = false) => {
      if (!gameId) return;
      if (!silent) setLoading(true);
      try {
        const [gameRes, numbersRes] = await Promise.all([
          GameService.getById(gameId).catch(() => null),
          NumberService.getForGame(gameId),
        ]);

        if (gameRes) setGame(gameRes);
        const totalFallback = gameRes?.totalNumbers ?? Number(params.totalNumbers ?? 0);
        setNumbers(normalizeNumberCells(numbersRes, totalFallback));

        const resolvedStatus = gameRes?.status ?? params.status;
        if (resolvedStatus === GameStatus.COMPLETED) {
          const draws = await DrawService.getOfficialResults(gameId).catch(() => []);
          setDrawResults(draws.filter((d) => d.status === "COMPLETED"));
        }
      } catch {
        // Keep existing state on transient error
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [gameId, params.totalNumbers, params.status],
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData(true);
    setRefreshing(false);
  };

  const title = game?.title ?? params.title ?? `Game #${gameId}`;
  const status = game?.status ?? (params.status as GameStatus) ?? GameStatus.ACTIVE;
  const minutes = Number(game?.reservationMinutes ?? params.reservationMinutes ?? 5);
  const numberPrice = Number(game?.numberPrice ?? params.numberPrice ?? 0);
  const maxPerPlayer = Number(game?.maxNumbersPerPlayer ?? params.maxNumbersPerPlayer ?? 10);
  const isSalesClosed = Boolean(game?.salesClosedAt);
  const isActive = status === GameStatus.ACTIVE;
  const canReserve = isActive && !isSalesClosed;

  const { available, reserved, confirmed } = useMemo(
    () => getNumberStats(numbers),
    [numbers],
  );

  // Count tickets already held (RESERVED or CONFIRMED) by the current user in this game
  const myHeldCount = useMemo(() => {
    if (user?.id == null) return 0;
    return numbers.filter(
      (n) =>
        (n.status === "RESERVED" || n.status === "CONFIRMED") &&
        String(n.reservedBy) === String(user.id),
    ).length;
  }, [numbers, user?.id]);

  const remainingQuota = Math.max(0, maxPerPlayer - myHeldCount);
  const totalPayable = selected.length * numberPrice;

  const prizeTiers = useMemo(() => {
    const raw = game?.prizeDistribution;
    const dist =
      (typeof raw === "string" ? JSON.parse(raw) : raw) || {
        first: 50,
        second: 30,
        third: 20,
      };
    return [
      { label: "1st", pct: Number(dist.first ?? 0) },
      { label: "2nd", pct: Number(dist.second ?? 0) },
      { label: "3rd", pct: Number(dist.third ?? 0) },
      { label: "4th", pct: Number(dist.fourth ?? 0) },
    ].filter((t) => t.pct > 0);
  }, [game?.prizeDistribution]);

  const handleToggleNumber = (id: number) => {
    if (!canReserve) return;

    setSelected((prev) => {
      if (prev.includes(id)) {
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= remainingQuota) {
        notify(
          "Ticket limit reached",
          `You can hold at most ${maxPerPlayer} number(s) in this game (you currently hold ${myHeldCount}).`,
        );
        return prev;
      }
      return [...prev, id];
    });
  };

 const proceed = async () => {
    if (!canReserve) {
      notify("Sales closed", "Ticket reservations are closed for this game.");
      return;
    }

    if (selected.length === 0) {
      notify("Select numbers", "Please select at least one available number.");
      return;
    }

    if (loading || numbers.length === 0) {
      notify("Numbers unavailable", "Numbers are still loading. Please wait.");
      return;
    }

    if (!user?.id) {
      setShowAuthModal(true);
      return;
    }

    const selectedNumbers = numbers.filter(
      (n) => selected.includes(n.id) && n.status === "AVAILABLE",
    );

    if (selectedNumbers.length !== selected.length) {
      notify(
        "Numbers unavailable",
        "Some selected numbers were just taken. Refreshing board…",
      );
      void loadData(true);
      return;
    }

    try {
      setSubmitting(true);

      const reservedList = [];
      for (const number of selectedNumbers) {
        const reserved = await NumberService.reserve({
          numberId: number.id,
          gameId,
          minutes,
        });
        reservedList.push(reserved);
      }

      const targetIds = selectedNumbers.map((n) => n.id);
      const reservedIdSet = new Set(targetIds);

      setNumbers((current) =>
        current.map((n) =>
          reservedIdSet.has(n.id)
            ? { ...n, status: "RESERVED", reservedBy: user.id }
            : n,
        ),
      );
      setSelected([]);

      const reservedRecordIds = (
        reservedList.length > 0
          ? reservedList.map((r) => r?.id ?? r?.numberId)
          : targetIds
      )
        .filter(Boolean)
        .join(",");

      router.push({
        pathname: "/(player)/payments",
        params: {
          reservationIds: reservedRecordIds || targetIds.join(","),
          numberIds: targetIds.join(","),
          gameId: String(gameId),
          numbers: selectedNumbers.map((n) => n.number).join(","),
          amount: String(selectedNumbers.length * numberPrice),
          gameTitle: title,
        },
      });
    } catch (error: any) {
      notify(
        "Reservation failed",
        error?.message ??
          error?.response?.data?.message ??
          "Could not reserve the selected numbers. Please try again.",
      );
      void loadData(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-slate-50 dark:bg-slate-950"
      contentContainerStyle={{ padding: 20, paddingTop: 48, paddingBottom: 40 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <Pressable
        onPress={() => router.back()}
        className="mb-5 flex-row items-center self-start rounded-xl bg-white p-3 dark:bg-slate-900"
      >
        <ArrowLeft size={20} color="#64748b" />
        <Text className="ml-2 font-semibold text-slate-700 dark:text-white">
          Back to Games
        </Text>
      </Pressable>

      <Text className="text-2xl font-bold text-slate-900 dark:text-white">
        {title}
      </Text>
      <Text className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Game #{gameId} · {isSalesClosed && isActive ? "SALES CLOSED" : status}
      </Text>

      {/* Key Metrics */}
      <View className="mt-5 flex-row gap-2.5">
        <View className="flex-1 rounded-2xl bg-white p-3.5 dark:bg-slate-900">
          <Ticket size={20} color="#059669" />
          <Text className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
            {numberPrice} ETB
          </Text>
          <Text className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Per number
          </Text>
        </View>

        <View className="flex-1 rounded-2xl bg-white p-3.5 dark:bg-slate-900">
          <Hash size={20} color="#2563eb" />
          <Text className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
            {numbers.length}
          </Text>
          <Text className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Total numbers
          </Text>
        </View>

        <View className="flex-1 rounded-2xl bg-white p-3.5 dark:bg-slate-900">
          <Clock3 size={20} color="#2563eb" />
          <Text className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
            {minutes} min
          </Text>
          <Text className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Hold timer
          </Text>
        </View>
      </View>

      {/* Draw Schedule & Prize Split Info */}
      {game?.drawAt || prizeTiers.length > 0 ? (
        <View className="mt-3 rounded-2xl bg-white p-4 dark:bg-slate-900">
          {game?.drawAt ? (
            <View className="mb-2 flex-row items-center gap-2">
              <CalendarClock size={16} color="#4f46e5" />
              <Text className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                Scheduled draw: {new Date(game.drawAt).toLocaleString()}
              </Text>
            </View>
          ) : null}
          <Text className="text-xs text-slate-500 dark:text-slate-400">
            Prize split ({100 - Number(game?.commissionPercent ?? 10)}% net pool):{" "}
            {prizeTiers.map((t) => `${t.label} ${t.pct}%`).join(" · ")}
          </Text>
        </View>
      ) : null}

      {/* Official Draw Results when COMPLETED */}
      {status === GameStatus.COMPLETED && drawResults.length > 0 ? (
        <View className="mt-5">
          <Text className="mb-2 text-lg font-bold text-slate-900 dark:text-white">
            Official Draw Winners
          </Text>
          {drawResults.map((res) => (
            <DrawResultCard key={res.id} result={res} />
          ))}
        </View>
      ) : null}

      {loading ? (
        <View className="mt-4">
          <FeatureNotice
            title="Loading numbers..."
            body="Fetching live number inventory and availability from the server."
          />
        </View>
      ) : null}

      {isSalesClosed && isActive ? (
        <View className="mt-4">
          <FeatureNotice
            title="Ticket sales are closed"
            body="New number reservations are closed while the game prepares for the official draw."
          />
        </View>
      ) : null}

      {/* Number Selection Board */}
      <View className="mt-5 rounded-2xl bg-white p-5 dark:bg-slate-900">
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="text-lg font-bold text-slate-900 dark:text-white">
            Choose your numbers
          </Text>
          <Text className="text-xs text-slate-500">
            {available} avail · {reserved} held · {confirmed} sold
          </Text>
        </View>

        <Text className="mb-4 text-sm text-slate-500 dark:text-slate-400">
          {canReserve
            ? `Select up to ${remainingQuota} more number(s) (max ${maxPerPlayer} per player; you currently hold ${myHeldCount}).`
            : "Number board is read-only."}
        </Text>

        <NumberBoard
          numbers={numbers}
          selected={selected}
          currentUserId={user?.id}
          disabled={!canReserve}
          onToggle={handleToggleNumber}
        />

        {canReserve ? (
          <>
            <View className="mt-5 rounded-xl bg-blue-50 p-4 dark:bg-slate-800">
              <View className="flex-row items-center justify-between">
                <Text className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Selected ({selected.length}/{remainingQuota}):{" "}
                  {selected.length
                    ? selected
                        .map((id) => numbers.find((n) => n.id === id)?.number)
                        .join(", ")
                    : "None"}
                </Text>
                {selected.length > 0 ? (
                  <Text className="text-sm font-extrabold text-blue-700 dark:text-blue-300">
                    {totalPayable} ETB
                  </Text>
                ) : null}
              </View>
              <Text className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                You will have {minutes} minutes to upload your payment screenshot
                before the hold expires.
              </Text>
            </View>

            <View className="mt-4">
              <AppButton
                title={
                  submitting
                    ? "Reserving..."
                    : selected.length > 0
                      ? `Reserve & Pay (${totalPayable} ETB)`
                      : "Continue to Payment"
                }
                onPress={proceed}
                disabled={submitting || selected.length === 0}
              />
            </View>
          </>
        ) : null}
      </View>

      <AuthPromptModal
        visible={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />
    </ScrollView>
  );
}