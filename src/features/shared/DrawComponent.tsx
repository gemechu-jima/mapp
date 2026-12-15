import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import Screen from "@/components/ui/Screen";
import AppButton from "@/components/ui/AppButton";
import StatCard from "@/components/ui/StatCard";
import FeatureNotice from "@/features/shared/FeatureNotice";
import StatusPill from "@/components/ui/StatusPill";
import DrawResultCard from "@/features/draws/DrawResultCard";
import { DrawService } from "@/services/draw.service";
import { GameService } from "@/services/game.service";
import { NumberService } from "@/services/number.service";
import type { DrawResponse, DrawWinner } from "@/types/draw";
import { GameStatus, type Game } from "@/types/game";
import { TranslatedText as Text } from "@/components/common/TranslatedText";

interface ConfirmedEntry {
  id: string | number;
  number: number | string;
}

interface PrizeTier {
  place: number;
  label: string;
  pct: number;
  icon: string;
  color: string;
}

interface DrawComponentProps {
  isAdmin?: boolean;
  onDrawComplete?: (winners: DrawWinner[]) => void;
}

const WHEEL_SIZE = 260;
const WHEEL_RADIUS = WHEEL_SIZE / 2;
const BADGE_OFFSET = WHEEL_RADIUS - 28;

function getGamePrizeTiers(game: Game | null): PrizeTier[] {
  if (!game) return [];
  const rawDist = game.prizeDistribution;
  const dist = (typeof rawDist === "string"
    ? JSON.parse(rawDist)
    : rawDist) || {
    first: 50,
    second: 30,
    third: 20,
    fourth: 0,
  };

  const tiers: PrizeTier[] = [];
  if (Number(dist.first) > 0) {
    tiers.push({
      place: 1,
      label: "1st Place",
      pct: Number(dist.first),
      icon: "🥇",
      color: "#eab308",
    });
  }
  if (Number(dist.second) > 0) {
    tiers.push({
      place: 2,
      label: "2nd Place",
      pct: Number(dist.second),
      icon: "🥈",
      color: "#94a3b8",
    });
  }
  if (Number(dist.third) > 0) {
    tiers.push({
      place: 3,
      label: "3rd Place",
      pct: Number(dist.third),
      icon: "🥉",
      color: "#d97706",
    });
  }
  if (Number(dist.fourth) > 0) {
    tiers.push({
      place: 4,
      label: "4th Place",
      pct: Number(dist.fourth),
      icon: "🎖️",
      color: "#a855f7",
    });
  }

  if (tiers.length === 0) {
    return [
      { place: 1, label: "1st Place", pct: 50, icon: "🥇", color: "#eab308" },
      { place: 2, label: "2nd Place", pct: 30, icon: "🥈", color: "#94a3b8" },
      { place: 3, label: "3rd Place", pct: 20, icon: "🥉", color: "#d97706" },
    ];
  }
  return tiers;
}

function getInitialWheelNumbers(all: ConfirmedEntry[]): ConfirmedEntry[] {
  if (all.length <= 12) return all;
  const step = all.length / 12;
  const sampled: ConfirmedEntry[] = [];
  for (let i = 0; i < 12; i++) {
    const idx = Math.min(Math.floor(i * step), all.length - 1);
    sampled.push(all[idx]);
  }
  return sampled;
}

function pickRandomNumbers(
  pool: ConfirmedEntry[],
  count: number,
  excludeNumber?: number,
): ConfirmedEntry[] {
  if (pool.length === 0) return [];
  const filtered =
    excludeNumber !== undefined
      ? pool.filter((x) => Number(x.number) !== excludeNumber)
      : [...pool];

  const source = filtered.length > 0 ? filtered : pool;
  const shuffled = [...source].sort(() => 0.5 - Math.random());
  if (shuffled.length >= count) return shuffled.slice(0, count);

  const res: ConfirmedEntry[] = [];
  for (let i = 0; i < count; i++) {
    res.push(shuffled[i % shuffled.length]);
  }
  return res;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function DrawComponent({
  isAdmin = false,
  onDrawComplete,
}: DrawComponentProps) {
  const [games, setGames] = useState<Game[]>([]);
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [confirmedNumbers, setConfirmedNumbers] = useState<ConfirmedEntry[]>(
    [],
  );
  const [displayedWheelNumbers, setDisplayedWheelNumbers] = useState<
    ConfirmedEntry[]
  >([]);
  const [totalCount, setTotalCount] = useState(0);
  const [drawing, setDrawing] = useState(false);
  const [results, setResults] = useState<DrawResponse[]>([]);
  const [loadingGames, setLoadingGames] = useState(true);

  const [currentSpinningTier, setCurrentSpinningTier] =
    useState<PrizeTier | null>(null);
  const [revealedWinners, setRevealedWinners] = useState<DrawWinner[]>([]);
  const [lastWinnerAnnounced, setLastWinnerAnnounced] =
    useState<DrawWinner | null>(null);

  const spinValue = useRef(new Animated.Value(0)).current;
  const currentRotation = useRef(0);
  const cyclingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );

  const clearCycling = () => {
    if (cyclingIntervalRef.current) {
      clearInterval(cyclingIntervalRef.current);
      cyclingIntervalRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearCycling();
  }, []);

  const notify = (title: string, msg: string) =>
    Platform.OS === "web"
      ? window.alert(`${title}\n${msg}`)
      : Alert.alert(title, msg);

  useEffect(() => {
    GameService.getAll()
      .then((list) => {
        const eligible = list.filter(
          (g) =>
            g.status === GameStatus.ACTIVE ||
            g.status === GameStatus.DRAWING ||
            g.status === GameStatus.COMPLETED,
        );
        setGames(eligible);
        if (eligible.length > 0) setSelectedGame(eligible[0]);
      })
      .catch(() => {})
      .finally(() => setLoadingGames(false));
  }, []);

  useEffect(() => {
    if (!selectedGame) return;
    clearCycling();
    setConfirmedNumbers([]);
    setResults([]);
    setRevealedWinners([]);
    setLastWinnerAnnounced(null);
    setCurrentSpinningTier(null);
    currentRotation.current = 0;
    spinValue.setValue(0);

    NumberService.getConfirmedByGame(selectedGame.id)
      .then((res) => {
        const mapped = (Array.isArray(res) ? res : []).map((n: any) => ({
          id: n.id,
          number: n.number,
        }));
        setConfirmedNumbers(mapped);
        setDisplayedWheelNumbers(getInitialWheelNumbers(mapped));
        setTotalCount(selectedGame.totalNumbers);
      })
      .catch(() => {});

    DrawService.getOfficialResults(selectedGame.id)
      .then((res) => {
        setResults(res);
        const completed = res.find((r) => r.status === "COMPLETED");
        if (completed?.winners) {
          setRevealedWinners(completed.winners);
        }
      })
      .catch(() => {});
  }, [selectedGame, spinValue]);

  const confirmedCount = confirmedNumbers.length;
  const minRequired = Number(selectedGame?.minConfirmedToDraw) || 1;
  const meetsMinConfirmed = confirmedCount >= minRequired;
  const pct =
    totalCount > 0 ? Math.round((confirmedCount / totalCount) * 100) : 0;

  const configuredTiers = getGamePrizeTiers(selectedGame);
  const totalDrawSlots = Math.min(
    confirmedCount > 0 ? confirmedCount : configuredTiers.length,
    configuredTiers.length,
  );

  const completedResult = results.find((r) => r.status === "COMPLETED") ?? null;
  const hasCompletedResult = Boolean(completedResult);
  const displayWinners = completedResult
    ? completedResult.winners
    : revealedWinners;
  const isComplete =
    hasCompletedResult ||
    (displayWinners.length >= totalDrawSlots && totalDrawSlots > 0);

  const drawnNumbers = displayWinners.map((w) => Number(w.number));

  const handleStartDraw = async () => {
    if (!selectedGame || drawing || isComplete || !isAdmin) return;

    if (!meetsMinConfirmed) {
      notify(
        "Minimum tickets not met",
        `Need at least ${minRequired} confirmed ticket(s) to draw (currently ${confirmedCount}).`,
      );
      return;
    }

    const tierSummary = configuredTiers
      .slice(0, totalDrawSlots)
      .map((t) => `${t.label} (${t.pct}%)`)
      .join(", ");

    const confirmed = await new Promise<boolean>((resolve) => {
      const promptMsg = `Start official draw for "${selectedGame.title}"?\n\nThis will spin and draw ${totalDrawSlots} winner(s) from ${confirmedCount} confirmed tickets:\n${tierSummary}`;
      if (Platform.OS === "web") {
        resolve(window.confirm(promptMsg));
      } else {
        Alert.alert("Confirm Draw", promptMsg, [
          { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
          {
            text: "Yes, Start Draw",
            style: "destructive",
            onPress: () => resolve(true),
          },
        ]);
      }
    });

    if (!confirmed) return;

    setDrawing(true);
    setRevealedWinners([]);
    setLastWinnerAnnounced(null);

    try {
      const officialResult = await DrawService.drawNow(selectedGame.id);
      const allWinners = officialResult.winners || [];
      const accumulated: DrawWinner[] = [];

      for (let i = 0; i < allWinners.length; i++) {
        const winner = allWinners[i];
        const tier = configuredTiers[i] || {
          place: i + 1,
          label: `${i + 1}th Place`,
          pct: 0,
          icon: "🏆",
          color: "#3b82f6",
        };

        setCurrentSpinningTier(tier);

        clearCycling();
        cyclingIntervalRef.current = setInterval(() => {
          setDisplayedWheelNumbers(pickRandomNumbers(confirmedNumbers, 12));
        }, 80);

        const targetSlot = Math.floor(Math.random() * 12);
        const landingAngle = (360 - targetSlot * 30) % 360;
        const baseRotations = 1800 + Math.floor(Math.random() * 2) * 360;
        const currentNormalized = currentRotation.current % 360;
        const deltaToAlign = (landingAngle - currentNormalized + 360) % 360;
        const targetRotation =
          currentRotation.current + baseRotations + deltaToAlign;

        const lockTimer = setTimeout(() => {
          clearCycling();
          const other11 = pickRandomNumbers(
            confirmedNumbers,
            11,
            Number(winner.number),
          );
          const finalSlots: ConfirmedEntry[] = [];
          let otherIdx = 0;
          for (let s = 0; s < 12; s++) {
            if (s === targetSlot) {
              finalSlots.push({
                id: winner.numberId || winner.number,
                number: winner.number,
              });
            } else {
              finalSlots.push(other11[otherIdx++] || { id: s, number: s + 1 });
            }
          }
          setDisplayedWheelNumbers(finalSlots);
        }, 1200);

        await new Promise<void>((resolve) => {
          Animated.timing(spinValue, {
            toValue: targetRotation,
            duration: 2700,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }).start(() => {
            currentRotation.current = targetRotation;
            clearTimeout(lockTimer);
            clearCycling();
            resolve();
          });
        });

        accumulated.push(winner);
        setRevealedWinners([...accumulated]);
        setLastWinnerAnnounced(winner);

        if (i < allWinners.length - 1) {
          await sleep(1500);
        }
      }

      setResults((prev) => [officialResult, ...prev]);
      setCurrentSpinningTier(null);
      onDrawComplete?.(allWinners);
      notify(
        "Draw complete",
        `All ${allWinners.length} winners have been successfully drawn!`,
      );
    } catch (e: any) {
      clearCycling();
      notify(
        "Draw failed",
        e?.message ??
          e?.response?.data?.message ??
          "Could not complete the draw.",
      );
    } finally {
      clearCycling();
      setDrawing(false);
      setCurrentSpinningTier(null);
    }
  };

  const handleVoidDraw = async (draw: DrawResponse) => {
    if (!isAdmin) return;

    const reason =
      Platform.OS === "web"
        ? window.prompt(
            "Enter reason for voiding this draw:",
            "Voided by administrator",
          )
        : "Voided by administrator";

    if (Platform.OS === "web" && reason === null) return;

    const ok =
      Platform.OS === "web"
        ? true
        : await new Promise<boolean>((r) =>
            Alert.alert(
              "Void Draw",
              "Void this draw and reopen the game with a fresh seed?",
              [
                { text: "Cancel", style: "cancel", onPress: () => r(false) },
                {
                  text: "Void Draw",
                  style: "destructive",
                  onPress: () => r(true),
                },
              ],
            ),
          );

    if (!ok) return;

    try {
      const voided = await DrawService.voidDraw(draw.id, {
        reason: reason || "Voided by administrator",
      });
      setResults((prev) =>
        prev.map((r) =>
          r.id === draw.id ? { ...r, ...voided, status: "VOID" } : r,
        ),
      );
      setRevealedWinners([]);
      setLastWinnerAnnounced(null);
      setDisplayedWheelNumbers(getInitialWheelNumbers(confirmedNumbers));
      currentRotation.current = 0;
      spinValue.setValue(0);
      notify(
        "Draw voided",
        "Draw marked VOID and game reopened for a fresh draw.",
      );
    } catch (e: any) {
      notify("Void failed", e?.message ?? "Could not void draw.");
    }
  };

  const handleReset = async () => {
    if (!selectedGame || !isAdmin) return;
    const ok =
      Platform.OS === "web"
        ? window.confirm(
            `Reset draw for "${selectedGame.title}"? This clears the results so you can spin again.`,
          )
        : await new Promise((r) =>
            Alert.alert(
              "Reset Draw",
              `Reset draw for "${selectedGame.title}"?`,
              [
                { text: "Cancel", style: "cancel", onPress: () => r(false) },
                { text: "Reset", style: "destructive", onPress: () => r(true) },
              ],
            ),
          );

    if (!ok) return;

    try {
      await DrawService.resetGame(selectedGame.id);
      clearCycling();
      setResults([]);
      setRevealedWinners([]);
      setLastWinnerAnnounced(null);
      setDisplayedWheelNumbers(getInitialWheelNumbers(confirmedNumbers));
      currentRotation.current = 0;
      spinValue.setValue(0);
      notify("Draw reset", "Game is now open for a new draw.");
    } catch (e: any) {
      notify("Reset failed", e?.message ?? "Could not reset draw.");
    }
  };

  const spinInterpolate = spinValue.interpolate({
    inputRange: [0, 360],
    outputRange: ["0deg", "360deg"],
  });

  const activeWheelNumbers =
    displayedWheelNumbers.length > 0
      ? displayedWheelNumbers
      : confirmedNumbers.slice(0, 12);

  return (
    <Screen
      title={isAdmin ? "Draw management" : "Live Draw"}
      subtitle={
        isAdmin
          ? "Spin the circle to draw winners dynamically according to the game's prize distribution."
          : "Watch the live draw and see the winners."
      }
    >
      {loadingGames ? (
        <Text className="mb-4 text-slate-500 dark:text-slate-400">
          Loading eligible games…
        </Text>
      ) : games.length === 0 ? (
        <FeatureNotice
          title="No eligible games"
          body="Only games with status ACTIVE, DRAWING, or COMPLETED are available for draws."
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

          {selectedGame ? (
            <>
              <View className="mb-4 flex-row gap-3">
                <StatCard label="Total numbers" value={totalCount} icon="🎱" />
                <StatCard
                  label={`Confirmed (Min ${minRequired})`}
                  value={`${confirmedCount} (${pct}%)`}
                  icon="✅"
                />
              </View>

              <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <Text className="mb-2 text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                  Prize Pool Split ({configuredTiers.length} Winners ·{" "}
                  {selectedGame.commissionPercent}% Fee)
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {configuredTiers.map((tier) => (
                    <View
                      key={tier.place}
                      className="flex-row items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 dark:bg-slate-800"
                    >
                      <Text className="text-sm">{tier.icon}</Text>
                      <Text className="text-xs font-bold text-slate-900 dark:text-white">
                        {tier.label}:
                      </Text>
                      <Text className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                        {tier.pct}%
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              <View className="items-center rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <Text className="text-lg font-bold text-slate-900 dark:text-white">
                  {selectedGame.title} · #{selectedGame.id}
                </Text>

                <View className="my-2 min-h-[28px] items-center justify-center">
                  {drawing && currentSpinningTier ? (
                    <Text className="text-sm font-bold text-amber-500">
                      Spinning for {currentSpinningTier.icon}{" "}
                      {currentSpinningTier.label} ({currentSpinningTier.pct}
                      %)...
                    </Text>
                  ) : lastWinnerAnnounced && !isComplete ? (
                    <Text className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                      🎉 Winner: Number #{lastWinnerAnnounced.number} (
                      {lastWinnerAnnounced.displayName})!
                    </Text>
                  ) : isComplete ? (
                    <Text className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                      🏆 All {displayWinners.length} winners drawn!
                    </Text>
                  ) : !meetsMinConfirmed ? (
                    <Text className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                      Waiting for {minRequired - confirmedCount} more confirmed
                      ticket(s) before drawing
                    </Text>
                  ) : (
                    <Text className="text-sm text-slate-500 dark:text-slate-400">
                      {isAdmin
                        ? `Press SPIN to start drawing ${totalDrawSlots} winner(s)`
                        : "Draw in progress..."}
                    </Text>
                  )}
                </View>

                <View style={localStyles.wheelStage}>
                  <View style={localStyles.pointer} />

                  {displayWinners.map((winner, idx) => {
                    const cornerStyle =
                      idx === 0
                        ? localStyles.cornerTopLeft
                        : idx === 1
                          ? localStyles.cornerTopRight
                          : idx === 2
                            ? localStyles.cornerBottomLeft
                            : localStyles.cornerBottomRight;

                    const tier = configuredTiers[idx];

                    return (
                      <View
                        key={`${winner.number}-${idx}`}
                        style={[localStyles.cornerBadge, cornerStyle]}
                      >
                        <Text className="text-[10px] font-bold text-amber-400">
                          {tier?.icon ?? "🏆"} #{winner.place}
                        </Text>
                        <Text className="text-base font-extrabold text-white">
                          #{winner.number}
                        </Text>
                        <Text
                          className="max-w-[70px] text-[9px] text-slate-300"
                          numberOfLines={1}
                        >
                          {winner.displayName}
                        </Text>
                      </View>
                    );
                  })}

                  <View style={localStyles.wheelBase}>
                    <Animated.View
                      style={[
                        localStyles.wheel,
                        { transform: [{ rotate: spinInterpolate }] },
                      ]}
                    >
                      <View
                        style={[
                          localStyles.quadrant,
                          { backgroundColor: "#dc2626", top: 0, left: 0 },
                        ]}
                      />
                      <View
                        style={[
                          localStyles.quadrant,
                          { backgroundColor: "#2563eb", top: 0, right: 0 },
                        ]}
                      />
                      <View
                        style={[
                          localStyles.quadrant,
                          { backgroundColor: "#16a34a", bottom: 0, right: 0 },
                        ]}
                      />
                      <View
                        style={[
                          localStyles.quadrant,
                          { backgroundColor: "#d97706", bottom: 0, left: 0 },
                        ]}
                      />

                      {activeWheelNumbers.map((entry, index) => {
                        const totalSlots = activeWheelNumbers.length || 12;
                        const angle =
                          (index / totalSlots) * 2 * Math.PI - Math.PI / 2;
                        const x =
                          WHEEL_RADIUS - 16 + BADGE_OFFSET * Math.cos(angle);
                        const y =
                          WHEEL_RADIUS - 16 + BADGE_OFFSET * Math.sin(angle);
                        const isWinnerThisTier =
                          lastWinnerAnnounced &&
                          Number(entry.number) ===
                            Number(lastWinnerAnnounced.number);
                        const isDrawn = drawnNumbers.includes(
                          Number(entry.number),
                        );

                        return (
                          <View
                            key={`${entry.id}-${index}`}
                            style={[
                              localStyles.numberNode,
                              { left: x, top: y },
                              isDrawn && localStyles.numberNodeDrawn,
                              isWinnerThisTier &&
                                localStyles.numberNodeWinnerHighlight,
                            ]}
                          >
                            <Text
                              className={`text-xs font-black ${
                                isWinnerThisTier
                                  ? "font-extrabold text-amber-950"
                                  : isDrawn
                                    ? "text-amber-900"
                                    : "text-slate-900"
                              }`}
                            >
                              {entry.number}
                            </Text>
                          </View>
                        );
                      })}
                    </Animated.View>

                    {isAdmin ? (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={handleStartDraw}
                        disabled={drawing || isComplete || !meetsMinConfirmed}
                        style={[
                          localStyles.wheelCenter,
                          (drawing || isComplete || !meetsMinConfirmed) &&
                            localStyles.wheelCenterDisabled,
                        ]}
                      >
                        <Text className="text-center text-[11px] font-black leading-tight text-white">
                          {drawing
                            ? `${currentSpinningTier?.icon ?? "..."}\nSPIN`
                            : isComplete
                              ? "DONE"
                              : "START\nSPIN"}
                        </Text>
                      </TouchableOpacity>
                    ) : (
                      <View style={[localStyles.wheelCenter, localStyles.wheelCenterDisabled]}>
                        <Text className="text-center text-[11px] font-black leading-tight text-white">
                          {isComplete ? "DONE" : "WATCHING"}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>

                <View className="mt-2 flex-row items-center gap-3">
                  <StatusPill
                    status={
                      isComplete
                        ? "COMPLETED"
                        : meetsMinConfirmed
                          ? "DRAW_AVAILABLE"
                          : "WAITING_MIN_TICKETS"
                    }
                  />
                  {isAdmin && isComplete && (
                    <TouchableOpacity
                      onPress={handleReset}
                      className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 dark:border-rose-800 dark:bg-rose-950/50"
                    >
                      <Text className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                        Reset Draw
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {results.length > 0 ? (
                <View className="mt-4">
                  <Text className="mb-3 text-xl font-bold text-slate-900 dark:text-white">
                    Official Draw Results ({results.length})
                  </Text>
                  {results.map((r, index) => (
                    <DrawResultCard
                      key={r.id ?? index}
                      result={r}
                      onVoid={
                        isAdmin && r.status === "COMPLETED" ? handleVoidDraw : undefined
                      }
                    />
                  ))}
                </View>
              ) : displayWinners.length > 0 ? (
                <View className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <Text className="mb-3 text-lg font-bold text-slate-900 dark:text-white">
                    Drawn Winners ({displayWinners.length}/{totalDrawSlots})
                  </Text>
                  {displayWinners.map((w, index) => {
                    const tier = configuredTiers[index];
                    return (
                      <View
                        key={w.place ?? index}
                        className="mb-2 flex-row items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-800"
                      >
                        <View className="flex-row items-center gap-3">
                          <Text className="text-xl">{tier?.icon ?? "🏆"}</Text>
                          <View>
                            <Text className="text-sm font-bold text-slate-900 dark:text-white">
                              {tier?.label ?? `#${w.place}`} · Number #
                              {w.number}
                            </Text>
                            <Text className="text-xs text-slate-500 dark:text-slate-400">
                              {w.displayName}
                            </Text>
                          </View>
                        </View>
                        <Text className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                          {w.prizeAmount} ETB ({tier?.pct ?? ""}% pool)
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const localStyles = StyleSheet.create({
  wheelStage: {
    width: "100%",
    height: 310,
    marginVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  pointer: {
    width: 0,
    height: 0,
    borderLeftWidth: 12,
    borderRightWidth: 12,
    borderTopWidth: 20,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: "#f59e0b",
    marginBottom: -6,
    zIndex: 25,
  },
  wheelBase: {
    width: WHEEL_SIZE + 18,
    height: WHEEL_SIZE + 18,
    borderRadius: (WHEEL_SIZE + 18) / 2,
    borderWidth: 8,
    borderColor: "#f59e0b",
    backgroundColor: "#1e293b",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
  },
  wheel: {
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
    borderRadius: WHEEL_RADIUS,
    position: "relative",
    overflow: "hidden",
  },
  quadrant: {
    position: "absolute",
    width: WHEEL_RADIUS,
    height: WHEEL_RADIUS,
  },
  numberNode: {
    position: "absolute",
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#ffffff",
    borderWidth: 2,
    borderColor: "#0f172a",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 3,
  },
  numberNodeDrawn: {
    backgroundColor: "#fde047",
    borderColor: "#b45309",
    transform: [{ scale: 1.15 }],
  },
  numberNodeWinnerHighlight: {
    backgroundColor: "#f59e0b",
    borderColor: "#ffffff",
    borderWidth: 3,
    transform: [{ scale: 1.25 }],
    shadowColor: "#f59e0b",
    shadowOpacity: 0.8,
    shadowRadius: 6,
    elevation: 6,
  },
  wheelCenter: {
    position: "absolute",
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#0f172a",
    borderWidth: 3,
    borderColor: "#f59e0b",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 5,
  },
  wheelCenterDisabled: {
    opacity: 0.7,
  },
  cornerBadge: {
    position: "absolute",
    minWidth: 70,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: "#0f172a",
    borderWidth: 2,
    borderColor: "#f59e0b",
    alignItems: "center",
    zIndex: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 4,
  },
  cornerTopLeft: {
    top: 6,
    left: 6,
  },
  cornerTopRight: {
    top: 6,
    right: 6,
  },
  cornerBottomLeft: {
    bottom: 6,
    left: 6,
  },
  cornerBottomRight: {
    bottom: 6,
    right: 6,
  },
});