import { useEffect, useState } from "react";
import { Switch, View } from "react-native";
import AppButton from "@/components/ui/AppButton";
import {
  TranslatedText as Text,
  TranslatedTextInput as TextInput,
} from "@/components/common/TranslatedText";
import { SettingService } from "@/services/setting.service";

export type GameDraft = {
  title: string;
  totalNumbers: number;
  numberPrice: number;
  maxNumbersPerPlayer: number;
  reservationMinutes: number;
  commissionPercent: number;
  prizeDistribution: {
    first: number;
    second: number;
    third: number;
    fourth?: number;
  };
  minConfirmedToDraw: number;
  drawAt: string | null;
  autoDraw: boolean;
  onePrizePerPlayer: boolean;
};

export default function GameAdminForm({
  onCancel,
  onSave,
}: {
  onCancel: () => void;
  onSave: (game: GameDraft) => void;
}) {
  const [title, setTitle] = useState("");
  const [total, setTotal] = useState("50");
  const [price, setPrice] = useState("100");
  const [maxPerPlayer, setMaxPerPlayer] = useState("10");
  const [minutes, setMinutes] = useState("10");
  const [minConfirmed, setMinConfirmed] = useState("30");
  const [drawAt, setDrawAt] = useState(""); // e.g. "2026-12-04 20:00"
  const [autoDraw, setAutoDraw] = useState(false);
  const [onePrizePerPlayer, setOnePrizePerPlayer] = useState(true);

  const [commission, setCommission] = useState("10");
  const [first, setFirst] = useState("50");
  const [second, setSecond] = useState("30");
  const [third, setThird] = useState("20");
  const [fourth, setFourth] = useState("0");

  const prizeTotal =
    Number(first) + Number(second) + Number(third) + Number(fourth);

  const parsedDrawAt = drawAt.trim()
    ? new Date(drawAt.trim().replace(" ", "T"))
    : null;
  const isDrawAtValid =
    !drawAt.trim() ||
    (parsedDrawAt !== null && !Number.isNaN(parsedDrawAt.getTime()));

  const totalNum = Number(total);
  const priceNum = Number(price);
  const maxPerPlayerNum = Number(maxPerPlayer);
  const minutesNum = Number(minutes);
  const minConfirmedNum = Number(minConfirmed);
  const commissionNum = Number(commission);

  useEffect(() => {
    let alive = true;
    SettingService.get()
      .then((data: any) => {
        if (!alive || !data) return;
        if (data.defaultReservationMinutes != null) {
          setMinutes(String(data.defaultReservationMinutes));
        }
      })
      .catch(() => {});

    return () => {
      alive = false;
    };
  }, []);

  const isInvalid =
    !title.trim() ||
    totalNum < 1 ||
    totalNum > 1000 ||
    priceNum < 0.01 ||
    maxPerPlayerNum < 1 ||
    maxPerPlayerNum > totalNum ||
    minutesNum < 1 ||
    minutesNum > 60 ||
    minConfirmedNum < 1 ||
    minConfirmedNum > totalNum ||
    commissionNum < 0 ||
    commissionNum > 50 ||
    !isDrawAtValid ||
    (autoDraw && !parsedDrawAt) ||
    Math.abs(prizeTotal - 100) > 0.001 ||
    [first, second, third, fourth].some((v) => Number(v) < 0);

  return (
    <View className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <Text className="mb-4 text-lg font-bold text-slate-900 dark:text-white">
        Create game
      </Text>

      {/* Title */}
      <Text className="mb-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
        Game title
      </Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="e.g Friday Lucky Draw"
        placeholderTextColor="#94a3b8"
        className="mb-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
      />

      {/* Total numbers & Number price */}
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Text className="mb-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
            Total numbers (1–1000)
          </Text>
          <TextInput
            value={total}
            onChangeText={setTotal}
            keyboardType="number-pad"
            className="mb-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </View>
        <View className="flex-1">
          <Text className="mb-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
            Price per number (ETB)
          </Text>
          <TextInput
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
            className="mb-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </View>
      </View>

      {/* Max numbers per player & Reservation minutes */}
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Text className="mb-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
            Max per player
          </Text>
          <TextInput
            value={maxPerPlayer}
            onChangeText={setMaxPerPlayer}
            keyboardType="number-pad"
            className="mb-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </View>
        <View className="flex-1">
          <Text className="mb-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
            Reservation (1–60 mins)
          </Text>
          <TextInput
            value={minutes}
            onChangeText={setMinutes}
            keyboardType="number-pad"
            className="mb-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </View>
      </View>

      {maxPerPlayerNum > totalNum && totalNum > 0 ? (
        <Text className="mb-2 text-xs text-red-600">
          Max per player cannot exceed total numbers ({totalNum}).
        </Text>
      ) : null}

      {/* Min confirmed to draw & Platform commission */}
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Text className="mb-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
            Min confirmed to draw
          </Text>
          <TextInput
            value={minConfirmed}
            onChangeText={setMinConfirmed}
            keyboardType="number-pad"
            className="mb-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </View>
        <View className="flex-1">
          <Text className="mb-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
            Commission (0–50%)
          </Text>
          <TextInput
            value={commission}
            onChangeText={setCommission}
            keyboardType="decimal-pad"
            className="mb-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </View>
      </View>

      {minConfirmedNum > totalNum && totalNum > 0 ? (
        <Text className="mb-2 text-xs text-red-600">
          Minimum confirmed numbers cannot exceed total numbers ({totalNum}).
        </Text>
      ) : null}

      {commissionNum < 0 || commissionNum > 50 ? (
        <Text className="mb-2 text-xs text-red-600">
          Commission must be between 0% and 50%.
        </Text>
      ) : null}

      {/* Scheduled Draw Date/Time */}
      <Text className="mb-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
        Draw date & time {autoDraw ? "(required for auto-draw)" : "(optional)"}
      </Text>
      <TextInput
        value={drawAt}
        onChangeText={setDrawAt}
        placeholder="YYYY-MM-DD HH:MM (e.g. 2026-12-04 20:00)"
        placeholderTextColor="#94a3b8"
        className="mb-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
      />
      {!isDrawAtValid ? (
        <Text className="mb-2 text-xs text-red-600">
          Enter a valid date/time format like 2026-12-04 20:00
        </Text>
      ) : autoDraw && !parsedDrawAt ? (
        <Text className="mb-2 text-xs text-red-600">
          Draw date & time is required when auto-draw is enabled.
        </Text>
      ) : (
        <Text className="mb-3 text-xs text-slate-400">
          Leave blank if draw time will be decided manually.
        </Text>
      )}

      {/* Draw Rules Toggles */}
      <View className="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
        <View className="mb-3 flex-row items-center justify-between">
          <View className="mr-3 flex-1">
            <Text className="text-sm font-semibold text-slate-800 dark:text-white">
              Auto-draw at scheduled time
            </Text>
            <Text className="text-xs text-slate-500">
              {autoDraw
                ? "Server draws automatically at drawAt"
                : "Admin starts the draw manually (safer)"}
            </Text>
          </View>
          <Switch value={autoDraw} onValueChange={setAutoDraw} />
        </View>

        <View className="flex-row items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
          <View className="mr-3 flex-1">
            <Text className="text-sm font-semibold text-slate-800 dark:text-white">
              One prize per player
            </Text>
            <Text className="text-xs text-slate-500">
              {onePrizePerPlayer
                ? "A player cannot win more than one place"
                : "Same player can win multiple places"}
            </Text>
          </View>
          <Switch
            value={onePrizePerPlayer}
            onValueChange={setOnePrizePerPlayer}
          />
        </View>
      </View>

      {/* Prize Pool Distribution (100% of net prize pool after commission) */}
      <Text className="mb-1 mt-1 text-base font-bold text-slate-900 dark:text-white">
        Prize pool distribution (%)
      </Text>
      <Text className="mb-2 text-xs text-slate-500">
        Split of the prize pool (after {commissionNum || 0}% commission). Must
        total 100%.
      </Text>

      {[
        { label: "1st place (%)", value: first, set: setFirst },
        { label: "2nd place (%)", value: second, set: setSecond },
        { label: "3rd place (%)", value: third, set: setThird },
        { label: "4th place (%)", value: fourth, set: setFourth },
      ].map((x) => (
        <View key={x.label}>
          <Text className="mb-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
            {x.label}
          </Text>
          <TextInput
            value={x.value}
            onChangeText={x.set}
            keyboardType="decimal-pad"
            className="mb-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </View>
      ))}

      <Text
        className={`mb-3 text-sm font-semibold ${
          Math.abs(prizeTotal - 100) <= 0.001
            ? "text-emerald-600"
            : "text-red-600"
        }`}
      >
        Prize pool total: {prizeTotal}%{" "}
        {Math.abs(prizeTotal - 100) <= 0.001 ? "✓" : "— must equal 100%"}
      </Text>

      {/* Actions */}
      <View className="mt-2 flex-row gap-2">
        <View className="flex-1">
          <AppButton title="Cancel" variant="secondary" onPress={onCancel} />
        </View>
        <View className="flex-1">
          <AppButton
            title="Save game"
            disabled={isInvalid}
            onPress={() => {
              const dist: GameDraft["prizeDistribution"] = {
                first: Number(first),
                second: Number(second),
                third: Number(third),
              };
              if (Number(fourth) > 0) {
                dist.fourth = Number(fourth);
              }

              onSave({
                title: title.trim(),
                totalNumbers: totalNum,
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
            }}
          />
        </View>
      </View>
    </View>
  );
}