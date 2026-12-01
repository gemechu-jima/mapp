import { Pressable, StyleSheet, View } from "react-native";
import { TranslatedText as Text } from "@/components/common/TranslatedText";
import { Lock, Slash, X } from "lucide-react-native";
import type { NumberStatus } from "@/types/number";

export type NumberCell = {
  id: number;
  number: number;
  status: NumberStatus;
  reservedBy?: number | string | null;
  expiresAt?: string | null;
};

export default function NumberGrid({
  numbers,
  selected,
  currentUserId,
  disabled = false,
  onToggle,
}: {
  numbers: NumberCell[];
  selected: number[];
  currentUserId?: number | string;
  disabled?: boolean;
  onToggle: (id: number) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {numbers.map((n) => {
        const active = selected.includes(n.id);
        const isAvailable = n.status === "AVAILABLE";
        const isReserved = n.status === "RESERVED";
        const isConfirmed = n.status === "CONFIRMED";
        const isMine =
          !isAvailable &&
          currentUserId != null &&
          String(n.reservedBy) === String(currentUserId);

        // When payment proof is uploaded, backend sets expiresAt = null to freeze the hold
        const isHoldLockedUnderReview = isReserved && n.expiresAt === null;

        // Disable tapping if not available, OR if globally disabled and not already selected
        const cellDisabled = !isAvailable || (disabled && !active);

        return (
          <Pressable
            key={n.id}
            disabled={cellDisabled}
            onPress={() => onToggle(n.id)}
            className={`relative aspect-square w-[17%] min-w-[44px] max-w-[64px] items-center justify-center overflow-hidden rounded-full border p-2 ${
              active
                ? "border-blue-600 bg-blue-600 shadow-sm"
                : isAvailable
                  ? disabled
                    ? "border-emerald-300/60 bg-emerald-600/50"
                    : "border-emerald-400 bg-emerald-600 shadow-xs dark:border-emerald-700 dark:bg-emerald-600"
                  : isConfirmed
                    ? "border-red-300 bg-red-50 dark:border-red-900/60 dark:bg-red-950/40"
                    : "border-amber-300 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/40"
            }`}
          >
            <Text
              className={`text-xl font-bold ${
                active || isAvailable
                  ? "text-white"
                  : isConfirmed
                    ? "text-red-950/70 dark:text-red-300/70"
                    : "text-amber-950/70 dark:text-amber-300/70"
              }`}
            >
              {n.number}
            </Text>

            {/* CONFIRMED: Bold Red Cross */}
            {isConfirmed && !isMine && (
              <View
                pointerEvents="none"
                style={StyleSheet.absoluteFillObject}
                className="items-center justify-center"
              >
                <X size={34} strokeWidth={3} color="#dc2626" />
              </View>
            )}

            {/* RESERVED: Slash when active hold, Lock when payment proof is under review */}
            {isReserved && !isMine && (
              <View
                pointerEvents="none"
                style={StyleSheet.absoluteFillObject}
                className="items-center justify-center"
              >
                {isHoldLockedUnderReview ? (
                  <Lock size={22} strokeWidth={2.5} color="#d97706" />
                ) : (
                  <Slash size={34} strokeWidth={3} color="#16a34a" />
                )}
              </View>
            )}

            {/* Current user badge */}
            {isMine ? (
              <View
                pointerEvents="none"
                className="absolute bottom-0.5 rounded-full bg-black/70 px-1.5"
              >
                <Text className="text-[7px] font-black uppercase text-white">
                  {isHoldLockedUnderReview ? "REVIEW" : "YOU"}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}