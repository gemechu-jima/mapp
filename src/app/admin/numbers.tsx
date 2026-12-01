import { TranslatedText as Text } from "@/components/common/TranslatedText";
import AppButton from "@/components/ui/AppButton";
import Screen from "@/components/ui/Screen";
import SectionTitle from "@/components/ui/SectionTitle";
import NumberBoard, {
  getNumberStats,
  normalizeNumberCells,
} from "@/features/numbers/NumberBoard";
import { type NumberCell } from "@/features/numbers/NumberGrid";
import FeatureNotice from "@/features/shared/FeatureNotice";
import { GameService } from "@/services/game.service";
import { NumberService } from "@/services/number.service";
import type { Game } from "@/types/game";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";

export default function AdminNumbers() {
  const [games, setGames] = useState<Game[]>([]);
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [numbers, setNumbers] = useState<NumberCell[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingNumbers, setLoadingNumbers] = useState(false);

  useEffect(() => {
    GameService.getAll()
      .then((list) => {
        setGames(list);
        if (list.length > 0) setSelectedGame(list[0]);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const loadNumbers = useCallback(async (game: Game) => {
    setSelected([]);
    setLoadingNumbers(true);
    try {
      const list = await NumberService.getForGame(game.id);
      setNumbers(normalizeNumberCells(list, game.totalNumbers));
    } catch {
      setNumbers([]);
    } finally {
      setLoadingNumbers(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedGame) return;
    loadNumbers(selectedGame);
  }, [selectedGame, loadNumbers]);

  const { available, reserved, confirmed } = getNumberStats(numbers);
  const underReviewCount = numbers.filter(
    (n) => n.status === "RESERVED" && n.expiresAt === null,
  ).length;

  return (
    <Screen
      title="Number management"
      subtitle="Inspect number states and review number availability per game."
    >
      {loading ? (
        <Text className="mb-4 text-slate-500 dark:text-slate-400">
          Loading games…
        </Text>
      ) : games.length === 0 ? (
        <FeatureNotice
          title="No games found"
          body="Create a game first to view its number inventory."
        />
      ) : (
        <>
          <View className="mb-4 flex-row flex-wrap gap-2">
            {games.map((g) => (
              <AppButton
                key={g.id}
                title={g.title}
                variant={selectedGame?.id === g.id ? "primary" : "secondary"}
                onPress={() => setSelectedGame(g)}
              />
            ))}
          </View>

          <FeatureNotice
            title="Status & Hold Rules"
            body="Confirmed numbers are locked. Reserved numbers with submitted payment proofs have frozen expiry until verified or rejected."
          />

          <NumberBoard
            numbers={numbers}
            selected={selected}
            loading={loadingNumbers}
            onToggle={(id) =>
              setSelected((s) =>
                s.includes(id) ? s.filter((n) => n !== id) : [...s, id],
              )
            }
            header={
              selectedGame ? (
                <SectionTitle
                  title={selectedGame.title}
                  caption={`${available} available · ${reserved} reserved (${underReviewCount} under review) · ${confirmed}/${selectedGame.minConfirmedToDraw} min to draw`}
                />
              ) : null
            }
            footer={
              <View className="mt-5 gap-2">
                <View className="flex-row gap-2">
                  <View className="flex-1">
                    <AppButton
                      title="Refresh board"
                      variant="secondary"
                      onPress={() => selectedGame && loadNumbers(selectedGame)}
                    />
                  </View>
                  <View className="flex-1">
                    <AppButton
                      title="Clear selection"
                      variant="secondary"
                      disabled={!selected.length}
                      onPress={() => setSelected([])}
                    />
                  </View>
                </View>
                <Text className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                  Selected: {selected.length} available number(s). Max per player:{" "}
                  {selectedGame?.maxNumbersPerPlayer ?? 10}.
                </Text>
              </View>
            }
          />
        </>
      )}
    </Screen>
  );
}