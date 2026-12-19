import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Platform, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Screen from "@/components/ui/Screen";
import AppButton from "@/components/ui/AppButton";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";
import FeatureNotice from "@/features/shared/FeatureNotice";
import Search, { useSearch } from "@/features/shared/Search";
import ReservationCard, {
  type ReservationRowItem,
} from "@/features/reservations/ReservationCard";
import { ReservationService } from "@/services/reservation.service";
import { GameService } from "@/services/game.service";
import type { Game } from "@/types/game";
import { useAuth } from "@/context/AuthContext";
import { TranslatedText as Text } from "@/components/common/TranslatedText";

type NormalizedReservation = {
  id: number;
  numberId: number;
  gameId: number;
  game: string;
  number: number;
  numberPrice: number;
  status: string;
  displayStatus: string;
  expiresAt: string | null;
  createdAt?: string;
  displayName: string;
  userId: number;
};

export type SharedReservationsProps = {
  mode?: "player" | "admin";
};

const STATUS_FILTERS = [
  "ALL",
  "RESERVED",
  "UNDER_REVIEW",
  "CONFIRMED",
] as const;

type ViewMode = "card" | "table";

function normalizeReservation(r: any): NormalizedReservation {
  const fullName = r.user
    ? `${r.user.firstName ?? ""} ${r.user.lastName ?? ""}`.trim()
    : "";

  const rawStatus = String(r.status || "RESERVED").toUpperCase();
  const expiresAt = r.expiresAt ?? null;
  // Backend converts DB "RESERVED" → API "PENDING"; both mean the same hold state.
  const isUnderReview =
    (rawStatus === "PENDING" || rawStatus === "RESERVED") && expiresAt === null;
  // Match web: PENDING + expiry = RESERVED, PENDING + no expiry = UNDER_REVIEW
  const displayStatus =
    rawStatus === "PENDING"
      ? expiresAt
        ? "RESERVED"
        : "UNDER_REVIEW"
      : isUnderReview
        ? "UNDER_REVIEW"
        : rawStatus;

  return {
    id: Number(r.id),
    numberId: Number(r.numberId ?? r.id),
    gameId: Number(r.gameId),
    game: r.gameTitle || r.game?.title || `Game #${r.gameId}`,
    number: Number(r.number?.number ?? r.number ?? r.numberId ?? r.id),
    numberPrice: Number(r.game?.numberPrice ?? r.numberPrice ?? 0),
    status: rawStatus,
    displayStatus,
    expiresAt,
    createdAt: r.createdAt,
    displayName:
      r.user?.displayName ||
      r.user?.name ||
      fullName ||
      r.user?.phoneNumber ||
      `User #${r.userId}`,
    userId: Number(r.userId),
  };
}

export default function ReservationsScreen({
  mode = "player",
}: SharedReservationsProps) {
  const isAdmin = mode === "admin";
  const { user } = useAuth();
  const userId = user ? user.id : "";

  const [items, setItems] = useState<NormalizedReservation[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [view, setView] = useState<"MINE" | "ALL">(isAdmin ? "ALL" : "MINE");
  const [selectedGameId, setSelectedGameId] = useState<number | null>(null);
  const [filter, setFilter] = useState<string>("ALL");
  const [viewMode, setViewMode] = useState<ViewMode>("card");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadGames = useCallback(async () => {
    try {
      const list = await GameService.getAll();
      setGames(list);
    } catch {
      setGames([]);
    }
  }, []);

  const loadReservations = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response: any =
        !isAdmin && view === "MINE"
          ? await ReservationService.getByUser(userId)
          : await ReservationService.getAll();

      const list = Array.isArray(response)
        ? response
        : Array.isArray(response?.data)
          ? response.data
          : [];

      const normalized = list
        .map(normalizeReservation)
        .filter((item: NormalizedReservation) => item.status !== "AVAILABLE");

      setItems(normalized);
    } catch (e: any) {
      setError(e?.response?.data?.message || e.message || "Failed to load reservations");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, view, userId]);

  useEffect(() => {
    void loadGames();
    void loadReservations();
  }, [loadGames, loadReservations]);

  const gameOptions = useMemo(() => {
    return games.map((g) => ({
      value: g.id,
      label: g.title || `Game #${g.id}`,
    }));
  }, [games]);

  const filteredByGame = useMemo(() => {
    if (selectedGameId === null) return items;
    return items.filter((item) => item.gameId === selectedGameId);
  }, [items, selectedGameId]);

  const {
    query,
    setQuery,
    filteredItems: searchedItems,
  } = useSearch(filteredByGame, (r) => [
    r.id,
    r.number,
    r.game,
    r.displayName,
    r.displayStatus,
  ]);

  const filtered = useMemo(() => {
    const base = isAdmin ? searchedItems : items;
    return base.filter((x) => {
      if (selectedGameId !== null && x.gameId !== selectedGameId) return false;
      const ownerMatch =
        isAdmin || view === "ALL" || x.userId === Number(user?.id);
      const statusMatch =
        filter === "ALL" ||
        x.displayStatus === filter ||
        (filter === "RESERVED" && x.displayStatus === "RESERVED");
      return ownerMatch && statusMatch;
    });
  }, [isAdmin, searchedItems, items, view, user?.id, filter, selectedGameId]);

  const notify = (title: string, msg: string) =>
    Platform.OS === "web"
      ? window.alert(`${title}\n${msg}`)
      : Alert.alert(title, msg);

  const cancel = async (itemId: number) => {
    const apply = async () => {
      try {
        await ReservationService.cancel(itemId);
        setItems((old) => old.filter((r) => r.id !== itemId));
        notify("Reservation cancelled", "The number has been released.");
      } catch (e: any) {
        notify(
          "Cancel failed",
          e?.message ??
            e?.response?.data?.message ??
            "Could not cancel the reservation.",
        );
      }
    };

    if (Platform.OS === "web") {
      if (window.confirm("Cancel this reserved number?")) await apply();
    } else {
      Alert.alert("Cancel reservation", "Cancel this reserved number?", [
        { text: "Keep", style: "cancel" },
        { text: "Cancel", style: "destructive", onPress: () => void apply() },
      ]);
    }
  };

  const tableRows: ReservationRowItem[] = filtered.map((r) => {
    const isActiveHold = r.status === "RESERVED" && r.expiresAt !== null;
    const isMine = !isAdmin && r.userId === Number(user?.id);

    return {
      id: r.id,
      game: r.game,
      number: r.number,
      status: r.displayStatus,
      expiresAt: r.expiresAt ?? undefined,
      displayName: r.displayName,
      canPay: isMine && isActiveHold,
      canCancel: isMine && isActiveHold,
    };
  });

  const activeReservedCount = useMemo(
    () =>
      items.filter((r) => r.status === "RESERVED" && r.expiresAt !== null)
        .length,
    [items],
  );
  const underReviewCount = useMemo(
    () =>
      items.filter((r) => r.status === "RESERVED" && r.expiresAt === null)
        .length,
    [items],
  );
  const confirmedCount = useMemo(
    () => items.filter((r) => r.status === "CONFIRMED").length,
    [items],
  );

  return (
    <Screen
      title={isAdmin ? "Reservation management" : "Reservations"}
      subtitle={
        isAdmin
          ? "Monitor active holds, frozen payment-review holds, and confirmed tickets."
          : "View your active holds, tickets under review, and confirmed numbers."
      }
    >
      {error && (
        <View className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/40 p-4">
          <Text className="text-sm text-red-700 dark:text-red-300">{error}</Text>
        </View>
      )}

      {/* Admin Top Stats */}
      {isAdmin ? (
        <View className="mb-4 flex-row flex-wrap gap-3">
          <StatCard
            label="Active Holds"
            value={activeReservedCount}
            icon={<Ionicons name="time-outline" size={18} color="#D97706" />}
          />
          <StatCard
            label="Under Review"
            value={underReviewCount}
            icon={
              <Ionicons
                name="shield-checkmark-outline"
                size={18}
                color="#2563EB"
              />
            }
          />
          <StatCard
            label="Confirmed"
            value={confirmedCount}
            icon={
              <Ionicons
                name="checkmark-circle-sharp"
                size={18}
                color="#16A34A"
              />
            }
          />
        </View>
      ) : (
        <View className="mb-4 flex-row gap-2">
          <View className="flex-1">
            <AppButton
              title="My reservations"
              variant={view === "MINE" ? "primary" : "secondary"}
              onPress={() => setView("MINE")}
            />
          </View>
          <View className="flex-1">
            <AppButton
              title="All reservations"
              variant={view === "ALL" ? "primary" : "secondary"}
              onPress={() => setView("ALL")}
            />
          </View>
        </View>
      )}

      {/* Game Filter */}
      <View className="mb-4">
        <View className="flex-row items-center gap-2 mb-1">
          <Text className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">
            Filter by Game
          </Text>
          <AppButton
            title="All Games"
            variant={selectedGameId === null ? "primary" : "secondary"}
            onPress={() => setSelectedGameId(null)}
          />
        </View>
        <View className="flex-row flex-wrap gap-2">
          {gameOptions.map((g) => (
            <Pressable
              key={g.value}
              onPress={() => setSelectedGameId(g.value)}
              className={`rounded-full px-3 py-1.5 ${
                selectedGameId === g.value
                  ? "bg-blue-600"
                  : "bg-white dark:bg-slate-900"
              }`}>
              <Text
                className={`text-xs font-semibold ${
                  selectedGameId === g.value
                    ? "text-white"
                    : "text-slate-700 dark:text-slate-300"
                }`}>
                {g.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Admin Search */}
      {isAdmin ? (
        <Search
          value={query}
          onChangeText={setQuery}
          placeholder="Search reservations by game, player, number, or status…"
          resultCount={filtered.length}
          className="mb-4"
        />
      ) : null}

      {/* View Mode Toggle */}
      <View className="mb-4 flex-row gap-2">
        <View className="flex-1">
          <AppButton
            title="Card"
            variant={viewMode === "card" ? "primary" : "secondary"}
            onPress={() => setViewMode("card")}
          />
        </View>
        <View className="flex-1">
          <AppButton
            title="Table"
            variant={viewMode === "table" ? "primary" : "secondary"}
            onPress={() => setViewMode("table")}
          />
        </View>
      </View>

      {/* Admin Refresh */}
      {isAdmin && (
        <View className="mb-4">
          <AppButton
            title="Refresh"
            onPress={() => void loadReservations()}
          />
        </View>
      )}

      {/* Status Filter Pills */}
      <View className="mb-4 flex-row flex-wrap gap-2">
        {STATUS_FILTERS.map((s) => (
          <Pressable
            key={s}
            onPress={() => setFilter(s)}
            className={`rounded-full px-3 py-2 ${
              filter === s ? "bg-blue-600" : "bg-white dark:bg-slate-900"
            }`}>
            <Text
              className={`text-xs font-semibold ${
                filter === s
                  ? "text-white"
                  : "text-slate-700 dark:text-slate-300"
              }`}>
              {s === "ALL" ? "All" : s === "UNDER_REVIEW" ? "Under Review" : s}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Reservations List */}
      {loading ? (
        <View className="items-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 dark:border-slate-700 dark:bg-slate-900">
          <Text className="text-slate-500 dark:text-slate-400">
            Loading reservations…
          </Text>
        </View>
      ) : filtered.length ? (
        viewMode === "card" ? (
          <ReservationCard
            items={tableRows}
            showPlayer={isAdmin || view === "ALL"}
            onPay={
              !isAdmin
                ? (r) => {
                    const fullItem = filtered.find(
                      (item) => item.id === Number(r.id),
                    );
                    router.push({
                      pathname: "/(player)/payments",
                      params: {
                        reservationId: String(r.id),
                        reservationIds: String(r.id),
                        numberIds: String(fullItem?.numberId ?? r.id),
                        gameId: fullItem ? String(fullItem.gameId) : "",
                        gameTitle: r.game,
                        numbers: String(r.number),
                        amount: fullItem?.numberPrice
                          ? String(fullItem.numberPrice)
                          : "",
                      },
                    });
                  }
                : undefined
            }
            onCancel={!isAdmin ? (r) => void cancel(Number(r.id)) : undefined}
          />
        ) : (
          <View className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {tableRows.map((item, idx) => (
              <Pressable
                key={item.id}
                className={`flex-row items-center justify-between px-3.5 py-3 active:bg-slate-50 dark:active:bg-slate-800/60 ${
                  idx < tableRows.length - 1
                    ? "border-b border-slate-100 dark:border-slate-800"
                    : ""
                }`}>
                <View className="flex-row items-center gap-2.5 flex-1 pr-2">
                  <View className="h-8 w-8 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60">
                    <Text className="text-xs font-extrabold text-blue-600 dark:text-blue-400">
                      #{item.number}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text numberOfLines={1} className="text-sm font-bold text-slate-900 dark:text-white">
                      {item.game}
                    </Text>
                    <Text numberOfLines={1} className="text-xs text-slate-500 dark:text-slate-400">
                      Res #{item.id}
                    </Text>
                  </View>
                </View>
                <View className="w-24 items-center">
                  <StatusPill status={item.status} />
                </View>
                <View className="w-24 items-end flex-row gap-1">
                  {!isAdmin && item.canPay && (
                    <AppButton
                      title="Pay"
                      variant="primary"
                      onPress={() => {
                        const fullItem = filtered.find(
                          (i) => i.id === Number(item.id),
                        );
                        router.push({
                          pathname: "/(player)/payments",
                          params: {
                            reservationId: String(item.id),
                            reservationIds: String(item.id),
                            numberIds: String(fullItem?.numberId ?? item.id),
                            gameId: fullItem ? String(fullItem.gameId) : "",
                            gameTitle: item.game,
                            numbers: String(item.number),
                            amount: fullItem?.numberPrice
                              ? String(fullItem.numberPrice)
                              : "",
                          },
                        });
                      }}
                    />
                  )}
                  {!isAdmin && item.canCancel && (
                    <AppButton
                      title="Cancel"
                      variant="danger"
                      onPress={() => void cancel(Number(item.id))}
                    />
                  )}
                </View>
              </Pressable>
            ))}
          </View>
        )
      ) : (
        <View className="items-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 dark:border-slate-700 dark:bg-slate-900">
          <Text className="font-semibold text-slate-700 dark:text-slate-200">
            No reservations match this filter.
          </Text>
        </View>
      )}

      {isAdmin ? (
        <View className="mt-4">
          <FeatureNotice
            title="Hold freeze & expiry protection"
            body="Reservations with status UNDER_REVIEW have their expiry timer frozen while payment proof is reviewed. Rejecting a payment proof in Payments releases those numbers back to AVAILABLE."
          />
        </View>
      ) : null}
    </Screen>
  );
}
