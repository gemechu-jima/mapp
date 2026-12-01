import { useEffect, useState } from "react";
import { Modal, ScrollView, Switch, View } from "react-native";
import AppButton from "@/components/ui/AppButton";
import {
  TranslatedText as Text,
  TranslatedTextInput as TextInput,
} from "@/components/common/TranslatedText";

import type { EditableGame } from "@/types/game";

interface GameEditModalProps {
  game: EditableGame | null;
  saving?: boolean;
  onClose: () => void;
  onSave: (gameId: number, payload: Record<string, any>) => Promise<void> | void;
}

function formatDateTimeForInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function GameEditModal({
  game,
  saving = false,
  onClose,
  onSave,
}: GameEditModalProps) {
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("100");
  const [maxPerPlayer, setMaxPerPlayer] = useState("10");
  const [minutes, setMinutes] = useState("10");
  const [minConfirmed, setMinConfirmed] = useState("30");
  const [drawAt, setDrawAt] = useState("");
  const [autoDraw, setAutoDraw] = useState(false);
  const [onePrizePerPlayer, setOnePrizePerPlayer] = useState(true);

  const [commission, setCommission] = useState("10");
  const [first, setFirst] = useState("50");
  const [second, setSecond] = useState("30");
  const [third, setThird] = useState("20");
  const [fourth, setFourth] = useState("0");

  useEffect(() => {
    if (!game) return;
    setTitle(game.title || "");
    setPrice(String(game.numberPrice ?? 100));
    setMaxPerPlayer(String(game.maxNumbersPerPlayer ?? 10));
    setMinutes(String(game.reservationMinutes ?? 10));
    setMinConfirmed(String(game.minConfirmedToDraw ?? 30));
    setDrawAt(formatDateTimeForInput(game.drawAt));
    setAutoDraw(Boolean(game.autoDraw));
    setOnePrizePerPlayer(
      game.onePrizePerPlayer !== undefined ? Boolean(game.onePrizePerPlayer) : true,
    );

    const dist = game.prizeDistribution || {};
    const comm = game.commissionPercent ?? 10;
    setCommission(String(comm));
    setFirst(String(dist.first ?? 50));
    setSecond(String(dist.second ?? 30));
    setThird(String(dist.third ?? 20));
    setFourth(String(dist.fourth ?? 0));
  }, [game]);

  if (!game) return null;

  const totalNumbers = Number(game.totalNumbers) || 9999;
  const priceNum = Number(price);
  const maxPerPlayerNum = Number(maxPerPlayer);
  const minutesNum = Number(minutes);
  const minConfirmedNum = Number(minConfirmed);
  const commissionNum = Number(commission);

  const prizeTotal =
    Number(first) + Number(second) + Number(third) + Number(fourth);

  const parsedDrawAt = drawAt.trim()
    ? new Date(drawAt.trim().replace(" ", "T"))
    : null;
  const isDrawAtValid =
    !drawAt.trim() ||
    (parsedDrawAt !== null && !Number.isNaN(parsedDrawAt.getTime()));

  const isInvalid =
    saving ||
    !title.trim() ||
    priceNum < 0.01 ||
    maxPerPlayerNum < 1 ||
    maxPerPlayerNum > totalNumbers ||
    minutesNum < 1 ||
    minutesNum > 60 ||
    minConfirmedNum < 1 ||
    minConfirmedNum > totalNumbers ||
    commissionNum < 0 ||
    commissionNum > 50 ||
    !isDrawAtValid ||
    (autoDraw && !parsedDrawAt) ||
    Math.abs(prizeTotal - 100) > 0.001 ||
    [first, second, third, fourth].some((v) => Number(v) < 0);

  const handleSubmit = () => {
    const dist: Record<string, number> = {
      first: Number(first),
      second: Number(second),
      third: Number(third),
    };
    if (Number(fourth) > 0) {
      dist.fourth = Number(fourth);
    }

    onSave(game.id, {
      title: title.trim(),
      numberPrice: priceNum,
      maxNumbersPerPlayer: maxPerPlayerNum,
      reservationMinutes: minutesNum,
      commissionPercent: commissionNum,
      prizeDistribution: dist,
      minConfirmedToDraw: minConfirmedNum,
      drawAt: parsedDrawAt ? parsedDrawAt.toISOString() : null,
      autoDraw,
      onePrizePerPlayer,
    });
  };

  return (
    <Modal
      visible={Boolean(game)}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-center bg-black/60 px-4 py-6">
        <View className="max-h-[90%] w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <ScrollView className="p-5" showsVerticalScrollIndicator={false}>
            <Text className="mb-1 text-lg font-bold text-slate-900 dark:text-white">
              Edit game
            </Text>
            <Text className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Update game rules, schedule, limits, and prize pool distribution.
            </Text>

            {/* Title */}
            <Text className="mb-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
              Game title
            </Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              className="mb-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />

            {/* Ticket price & Expiry */}
            <View className="mb-3 flex-row gap-3">
              <View className="flex-1">
                <Text className="mb-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Ticket price (ETB)
                </Text>
                <TextInput
                  value={price}
                  onChangeText={setPrice}
                  keyboardType="decimal-pad"
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </View>

              <View className="flex-1">
                <Text className="mb-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Expiry (1–60 mins)
                </Text>
                <TextInput
                  value={minutes}
                  onChangeText={setMinutes}
                  keyboardType="number-pad"
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </View>
            </View>

            {/* Max per player & Min confirmed to draw */}
            <View className="mb-3 flex-row gap-3">
              <View className="flex-1">
                <Text className="mb-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Max per player
                </Text>
                <TextInput
                  value={maxPerPlayer}
                  onChangeText={setMaxPerPlayer}
                  keyboardType="number-pad"
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </View>

              <View className="flex-1">
                <Text className="mb-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Min confirmed to draw
                </Text>
                <TextInput
                  value={minConfirmed}
                  onChangeText={setMinConfirmed}
                  keyboardType="number-pad"
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </View>
            </View>

            {game.totalNumbers &&
            (maxPerPlayerNum > totalNumbers || minConfirmedNum > totalNumbers) ? (
              <Text className="mb-2 text-xs text-red-600">
                Limits cannot exceed total numbers ({game.totalNumbers}).
              </Text>
            ) : null}

            {/* Draw date & time */}
            <Text className="mb-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
              Draw date & time {autoDraw ? "(required)" : "(optional)"}
            </Text>
            <TextInput
              value={drawAt}
              onChangeText={setDrawAt}
              placeholder="YYYY-MM-DD HH:MM"
              placeholderTextColor="#94a3b8"
              className="mb-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            {!isDrawAtValid ? (
              <Text className="mb-3 text-xs text-red-600">
                Use format YYYY-MM-DD HH:MM (e.g. 2026-12-04 20:00)
              </Text>
            ) : autoDraw && !parsedDrawAt ? (
              <Text className="mb-3 text-xs text-red-600">
                Draw date & time is required when auto-draw is enabled.
              </Text>
            ) : (
              <Text className="mb-3 text-[11px] text-slate-400">
                Clear text to remove scheduled time.
              </Text>
            )}

            {/* Switches */}
            <View className="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <View className="mb-2.5 flex-row items-center justify-between">
                <View className="mr-3 flex-1">
                  <Text className="text-xs font-semibold text-slate-800 dark:text-white">
                    Auto-draw at scheduled time
                  </Text>
                  <Text className="text-[11px] text-slate-500">
                    {autoDraw ? "Automatic at drawAt" : "Admin starts manually"}
                  </Text>
                </View>
                <Switch value={autoDraw} onValueChange={setAutoDraw} />
              </View>

              <View className="flex-row items-center justify-between border-t border-slate-200 pt-2.5 dark:border-slate-800">
                <View className="mr-3 flex-1">
                  <Text className="text-xs font-semibold text-slate-800 dark:text-white">
                    One prize per player
                  </Text>
                  <Text className="text-[11px] text-slate-500">
                    {onePrizePerPlayer
                      ? "Max 1 winning place per player"
                      : "Player can win multiple places"}
                  </Text>
                </View>
                <Switch
                  value={onePrizePerPlayer}
                  onValueChange={setOnePrizePerPlayer}
                />
              </View>
            </View>

            {/* Platform Commission */}
            <Text className="mb-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
              Platform commission (0–50%)
            </Text>
            <TextInput
              value={commission}
              onChangeText={setCommission}
              keyboardType="decimal-pad"
              className="mb-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            {commissionNum < 0 || commissionNum > 50 ? (
              <Text className="mb-2 text-xs text-red-600">
                Commission must be between 0% and 50%.
              </Text>
            ) : (
              <Text className="mb-3 text-[11px] text-slate-400">
                Deducted from total sales before splitting the prize pool.
              </Text>
            )}

            {/* Prize Pool Shares (must total 100%) */}
            <Text className="mb-2 text-xs font-bold uppercase text-slate-500">
              Prize Pool Shares (must total 100%)
            </Text>
            <View className="mb-2 flex-row gap-2">
              <View className="flex-1">
                <Text className="mb-1 text-[11px] text-slate-500">1st Place</Text>
                <TextInput
                  value={first}
                  onChangeText={setFirst}
                  keyboardType="decimal-pad"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </View>
              <View className="flex-1">
                <Text className="mb-1 text-[11px] text-slate-500">2nd Place</Text>
                <TextInput
                  value={second}
                  onChangeText={setSecond}
                  keyboardType="decimal-pad"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </View>
              <View className="flex-1">
                <Text className="mb-1 text-[11px] text-slate-500">3rd Place</Text>
                <TextInput
                  value={third}
                  onChangeText={setThird}
                  keyboardType="decimal-pad"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </View>
              <View className="flex-1">
                <Text className="mb-1 text-[11px] text-slate-500">4th Place</Text>
                <TextInput
                  value={fourth}
                  onChangeText={setFourth}
                  keyboardType="decimal-pad"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </View>
            </View>

            <Text
              className={`mb-3 text-xs font-semibold ${
                Math.abs(prizeTotal - 100) <= 0.001
                  ? "text-emerald-600"
                  : "text-red-600"
              }`}
            >
              Prize pool total: {prizeTotal}%{" "}
              {Math.abs(prizeTotal - 100) <= 0.001 ? "✓" : "— must equal 100%"}
            </Text>

            <Text className="mb-3 text-xs text-slate-500 dark:text-slate-400">
              To change game status, close this modal and tap the game card.
            </Text>

            {/* Footer buttons */}
            <View className="mb-2 flex-row gap-2">
              <View className="flex-1">
                <AppButton
                  title="Cancel"
                  variant="secondary"
                  onPress={onClose}
                  disabled={saving}
                />
              </View>
              <View className="flex-1">
                <AppButton
                  title={saving ? "Saving…" : "Save changes"}
                  onPress={handleSubmit}
                  disabled={isInvalid}
                />
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}