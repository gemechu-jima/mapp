import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Platform, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Screen from "@/components/ui/Screen";
import AppButton from "@/components/ui/AppButton";
import StatCard from "@/components/ui/StatCard";
import FeatureNotice from "@/features/shared/FeatureNotice";
import Search, { useSearch } from "@/features/shared/Search";
import ReservationCard, {
  type ReservationRowItem,
} from "@/features/reservations/ReservationCard";
import { ReservationService } from "@/services/reservation.service";
import { useAuth } from "@/context/AuthContext";
import { TranslatedText as Text } from "@/components/common/TranslatedText";

type NormalizedReservation = {
  id: number;
  numberId: number;
  gameId: number;
  game: string;
  number: number;
  numberPrice: number;
  status: string; // 'RESERVED' | 'CONFIRMED' | 'AVAILABLE'
  displayStatus: string; // 'RESERVED' | 'UNDER_REVIEW' | 'CONFIRMED'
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

function normalizeReservation(r: any): NormalizedReservation {
  const fullName = r.user
    ? `${r.user.firstName ?? ""} ${r.user.lastName ?? ""}`.trim()
    : "";

  const rawStatus = String(r.status || "RESERVED").toUpperCase();
  const expiresAt = r.expiresAt ?? null;
  const isUnderReview = rawStatus === "RESERVED" && expiresAt === null;

  return {
    id: Number(r.id),
    numberId: Number(r.numberId ?? r.id),
    gameId: Number(r.gameId),
    game: r.gameTitle || r.game?.title || `Game #${r.gameId}`,
    number: Number(r.number?.number ?? r.number ?? r.numberId ?? r.id),
    numberPrice: Number(r.game?.numberPrice ?? r.numberPrice ?? 0),
    status: rawStatus,
    displayStatus: isUnderReview ? "UNDER_REVIEW" : rawStatus,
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
  const [view, setView] = useState<"MINE" | "ALL">(isAdmin ? "ALL" : "MINE");
  const [filter, setFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);

  const loadReservations = useCallback(async () => {
    setLoading(true);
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

      // Keep active RESERVED and CONFIRMED slots (ignore released AVAILABLE rows)
      const normalized = list
        .map(normalizeReservation)
        .filter((item: NormalizedReservation) => item.status !== "AVAILABLE");

      setItems(normalized);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, view, userId]);

  useEffect(() => {
    void loadReservations();
  }, [loadReservations]);

  const {
    query,
    setQuery,
    filteredItems: searchedItems,
  } = useSearch(items, (r) => [
    r.id,
    r.number,
    r.game,
    r.displayName,
    r.displayStatus,
  ]);

  const filtered = useMemo(() => {
    const base = isAdmin ? searchedItems : items;
    return base.filter((x) => {
      const ownerMatch =
        isAdmin || view === "ALL" || x.userId === Number(user?.id);
      const statusMatch =
        filter === "ALL" ||
        x.displayStatus === filter ||
        (filter === "RESERVED" && x.status === "RESERVED");
      return ownerMatch && statusMatch;
    });
  }, [isAdmin, searchedItems, items, view, user?.id, filter]);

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
      {isAdmin ? (
        <>
          {/* Admin Top Stats */}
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

          {/* Admin Search */}
          <Search
            value={query}
            onChangeText={setQuery}
            placeholder="Search reservations by game, player, number, or status…"
            resultCount={filtered.length}
            className="mb-4"
          />

          <View className="mb-4">
            <AppButton
              title="Refresh"
              onPress={() => void loadReservations()}
            />
          </View>
        </>
      ) : (
        /* Player View Toggle */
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

      {/* Status Filter Pills */}
      <View className="mb-4 flex-row flex-wrap gap-2">
        {STATUS_FILTERS.map((s) => (
          <Pressable
            key={s}
            onPress={() => setFilter(s)}
            className={`rounded-full px-3 py-2 ${
              filter === s ? "bg-blue-600" : "bg-white dark:bg-slate-900"
            }`}
          >
            <Text
              className={`text-xs font-semibold ${
                filter === s
                  ? "text-white"
                  : "text-slate-700 dark:text-slate-300"
              }`}
            >
              {s === "ALL" ? "All" : s === "UNDER_REVIEW" ? "Under Review" : s}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Shared Reservation Table & Detail Modal */}
      {loading ? (
        <View className="items-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 dark:border-slate-700 dark:bg-slate-900">
          <Text className="text-slate-500 dark:text-slate-400">
            Loading reservations…
          </Text>
        </View>
      ) : tableRows.length ? (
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
