import { useEffect, useState } from "react";
import { Alert, Modal, Platform, Pressable, View } from "react-native";
import Screen from "@/components/ui/Screen";
import FeatureNotice from "@/features/shared/FeatureNotice";
import GameAdminForm from "@/features/games/GameAdminForm";
import GameEditModal from "@/features/games/GameEditModal";
import AppButton from "@/components/ui/AppButton";
import StatusPill from "@/components/ui/StatusPill";
import Search, { useSearch } from "@/features/shared/Search";
import { TranslatedText as Text } from "@/components/common/TranslatedText";
import { GameService } from "@/services/game.service";
import { GameStatus, type Game } from "@/types/game";

const STATUS_OPTIONS: { value: GameStatus; label: string; desc: string }[] = [
  {
    value: GameStatus.PENDING,
    label: "Pending",
    desc: "Game configured, not yet open",
  },
  {
    value: GameStatus.ACTIVE,
    label: "Active",
    desc: "Open for players to reserve & pay",
  },
  {
    value: GameStatus.DRAWING,
    label: "Drawing",
    desc: "Locked and ready for official draw",
  },
  {
    value: GameStatus.COMPLETED,
    label: "Completed",
    desc: "Draw finished and winners published",
  },
  {
    value: GameStatus.CANCELLED,
    label: "Cancelled",
    desc: "Game closed without drawing",
  },
];

export default function AdminGames() {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(false);

  const [statusGame, setStatusGame] = useState<Game | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [menuGameId, setMenuGameId] = useState<number | string | null>(null);
  const [editingGame, setEditingGame] = useState<Game | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const { query, setQuery, filteredItems } = useSearch(games, (g) => [
    g.title,
    g.id,
    g.status,
    g.numberPrice,
  ]);

  const notify = (title: string, msg: string) =>
    Platform.OS === "web"
      ? window.alert(`${title}\n${msg}`)
      : Alert.alert(title, msg);

  const loadGames = () => {
    setLoading(true);
    GameService.getAll()
      .then((list) => setGames(Array.isArray(list) ? list : []))
      .catch(() => setGames([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadGames();
  }, []);

  const save = async (payload: any) => {
    try {
      const created = await GameService.create(payload);
      setGames((prev) => [created, ...prev]);
      setForm(false);
      notify("Game created", `"${created.title}" is now ready.`);
    } catch (e: any) {
      notify(
        "Create failed",
        e?.response?.data?.message ?? e?.message ?? "Could not create game.",
      );
    }
  };

  const handleSelectStatus = async (newStatus: GameStatus) => {
    if (!statusGame || updatingStatus) return;
    if (statusGame.status === newStatus) {
      setStatusGame(null);
      return;
    }

    try {
      setUpdatingStatus(true);
      const updated = await GameService.updateStatus(statusGame.id, newStatus);
      setGames((prev) =>
        prev.map((g) =>
          g.id === statusGame.id
            ? { ...g, ...updated, status: updated?.status ?? newStatus }
            : g,
        ),
      );
      setStatusGame(null);
    } catch (e: any) {
      notify(
        "Status update failed",
        e?.response?.data?.message ??
          e?.message ??
          "Could not update game status.",
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleCloseSales = async (game: Game) => {
    setMenuGameId(null);
    try {
      const updated = await GameService.closeSales(game.id);
      setGames((prev) =>
        prev.map((g) => (g.id === game.id ? { ...g, ...updated } : g)),
      );
      notify(
        "Sales closed",
        `Ticket sales are now closed for "${game.title}".`,
      );
    } catch (e: any) {
      notify(
        "Action failed",
        e?.response?.data?.message ?? e?.message ?? "Could not close sales.",
      );
    }
  };

  const handleDeleteGame = async (game: Game) => {
    setMenuGameId(null);

    const performDelete = async () => {
      try {
        await GameService.deleteGame(game.id);
        setGames((prev) => prev.filter((g) => g.id !== game.id));
        notify("Deleted", `"${game.title}" has been deleted.`);
      } catch (e: any) {
        notify(
          "Delete failed",
          e?.response?.data?.message ?? e?.message ?? "Could not delete game.",
        );
      }
    };

    if (Platform.OS === "web") {
      if (window.confirm(`Delete "${game.title}"? This cannot be undone.`)) {
        await performDelete();
      }
    } else {
      Alert.alert(
        "Delete game",
        `Delete "${game.title}"? This cannot be undone.`,
        [
          { text: "Cancel", style: "cancel" },
          { text: "Delete", style: "destructive", onPress: performDelete },
        ],
      );
    }
  };

  return (
    <Screen
      title="Manage games"
      subtitle="Tap a game to change its status, or tap ⋮ to edit or delete."
    >
      <Search
        value={query}
        onChangeText={setQuery}
        placeholder="Search games by title, ID, or status…"
        resultCount={filteredItems.length}
      />

      <View className="mb-4 w-36">
        <AppButton
          title={form ? "Close form" : "Create game"}
          onPress={() => setForm((v) => !v)}
        />
      </View>

      {form ? (
        <View className="mb-4">
          <GameAdminForm onCancel={() => setForm(false)} onSave={save} />
        </View>
      ) : null}

      {loading ? (
        <FeatureNotice
          title="Loading games…"
          body="Fetching games from the backend."
        />
      ) : games.length === 0 ? (
        <FeatureNotice
          title="No games yet"
          body="Tap Create game above to launch your first game."
        />
      ) : filteredItems.length === 0 ? (
        <FeatureNotice
          title="No matching games"
          body={`No games matched "${query}".`}
        />
      ) : (
        <View className="gap-3">
          {filteredItems.map((g) => {
            const isMenuOpen = menuGameId === g.id;
            const isSalesClosed = Boolean(g.salesClosedAt);

            return (
              <View
                key={g.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <View className="flex-row items-start justify-between gap-3">
                  <Pressable
                    onPress={() => {
                      setMenuGameId(null);
                      setStatusGame(g);
                    }}
                    className="flex-1 active:opacity-75"
                  >
                    <View className="flex-row flex-wrap items-center gap-2">
                      <Text className="text-base font-bold text-slate-900 dark:text-white">
                        {g.title}
                      </Text>
                      <StatusPill status={g.status} />
                      {isSalesClosed && g.status === GameStatus.ACTIVE ? (
                        <View className="rounded-full bg-amber-100 px-2 py-0.5">
                          <Text className="text-[10px] font-bold text-amber-800">
                            SALES CLOSED
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <Text className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      #{g.id} · {g.totalNumbers} nums · {g.numberPrice} ETB ·{" "}
                      {g.reservationMinutes}m hold
                    </Text>

                    <Text className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
                      Fee {g.commissionPercent}% · Min {g.minConfirmedToDraw} to
                      draw · Max {g.maxNumbersPerPlayer}/player
                      {g.drawAt
                        ? ` · Draw ${new Date(g.drawAt).toLocaleDateString()}`
                        : ""}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setMenuGameId(isMenuOpen ? null : g.id)}
                    hitSlop={10}
                    className="h-8 w-8 items-center justify-center rounded-lg bg-slate-100 active:bg-slate-200 dark:bg-slate-800 dark:active:bg-slate-700"
                  >
                    <Text className="text-base font-black text-slate-700 dark:text-slate-200">
                      ⋮
                    </Text>
                  </Pressable>
                </View>

                {isMenuOpen ? (
                  <View className="mt-3 flex-row flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <Pressable
                      onPress={() => {
                        setMenuGameId(null);
                        setEditingGame(g);
                      }}
                      className="flex-1 items-center rounded-xl bg-blue-50 py-2 active:bg-blue-100 dark:bg-blue-950/60"
                    >
                      <Text className="text-xs font-bold text-blue-700 dark:text-blue-300">
                        ✏️ Edit
                      </Text>
                    </Pressable>

                    {g.status === GameStatus.ACTIVE && !isSalesClosed ? (
                      <Pressable
                        onPress={() => handleCloseSales(g)}
                        className="flex-1 items-center rounded-xl bg-amber-50 py-2 active:bg-amber-100 dark:bg-amber-950/60"
                      >
                        <Text className="text-xs font-bold text-amber-700 dark:text-amber-300">
                          🔒 Close sales
                        </Text>
                      </Pressable>
                    ) : null}

                    <Pressable
                      onPress={() => handleDeleteGame(g)}
                      className="flex-1 items-center rounded-xl bg-rose-50 py-2 active:bg-rose-100 dark:bg-rose-950/60"
                    >
                      <Text className="text-xs font-bold text-rose-700 dark:text-rose-300">
                        🗑️ Delete
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}

      {/* Status Selection Modal */}
      <Modal
        visible={Boolean(statusGame)}
        transparent
        animationType="fade"
        onRequestClose={() => !updatingStatus && setStatusGame(null)}
      >
        <Pressable
          onPress={() => !updatingStatus && setStatusGame(null)}
          className="flex-1 items-center justify-center bg-black/60 px-4"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <Text className="mb-1 text-lg font-bold text-slate-900 dark:text-white">
              Change game status
            </Text>
            <Text className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              {statusGame?.title} · Current: {statusGame?.status}
            </Text>

            <View className="mb-4 gap-2">
              {STATUS_OPTIONS.map((opt) => {
                const isCurrent = statusGame?.status === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    disabled={updatingStatus}
                    onPress={() => handleSelectStatus(opt.value)}
                    className={`flex-row items-center justify-between rounded-xl border px-3.5 py-3 ${
                      isCurrent
                        ? "border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40"
                        : "border-slate-200 bg-slate-50 active:bg-slate-100 dark:border-slate-800 dark:bg-slate-950"
                    }`}
                  >
                    <View className="flex-1 pr-2">
                      <Text className="text-sm font-bold text-slate-900 dark:text-white">
                        {opt.label}
                      </Text>
                      <Text className="text-xs text-slate-500 dark:text-slate-400">
                        {opt.desc}
                      </Text>
                    </View>
                    <StatusPill status={opt.value} />
                  </Pressable>
                );
              })}
            </View>

            <AppButton
              title={updatingStatus ? "Updating…" : "Close"}
              variant="secondary"
              onPress={() => setStatusGame(null)}
              disabled={updatingStatus}
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Full Edit Game Modal */}
      <GameEditModal
        game={editingGame}
        saving={savingEdit}
        onClose={() => setEditingGame(null)}
        onSave={async (gameId, payload) => {
          try {
            setSavingEdit(true);
            const updated = await GameService.update(gameId, payload);
            setGames((prev) =>
              prev.map((g) => (g.id === gameId ? { ...g, ...updated } : g)),
            );
            setEditingGame(null);
            notify("Updated", "Game updated successfully.");
          } catch (e: any) {
            notify(
              "Update failed",
              e?.response?.data?.message ??
                e?.message ??
                "Could not update game.",
            );
          } finally {
            setSavingEdit(false);
          }
        }}
      />
    </Screen>
  );
}
