import { type ReactNode } from "react";
import { View } from "react-native";
import { Lock, Slash, X } from "lucide-react-native";
import { TranslatedText as Text } from "@/components/common/TranslatedText";
import NumberGrid, { type NumberCell } from "@/features/numbers/NumberGrid";
import type { NumberStatus } from "@/types/number";

export function normalizeNumberCells(
  rawList: any,
  fallbackTotalNumbers = 0,
): NumberCell[] {
  const list = Array.isArray(rawList)
    ? rawList
    : Array.isArray(rawList?.data)
      ? rawList.data
      : [];

  if (list.length > 0) {
    return list.map((n: any) => {
      // Only treat RESERVED as expired if expiresAt is non-null AND in the past.
      // When expiresAt is null on a RESERVED row, payment proof is under review (frozen).
      const hasExpiry = n.expiresAt !== null && n.expiresAt !== undefined && n.expiresAt !== "";
      const isExpired =
        n.status === "RESERVED" &&
        hasExpiry &&
        new Date(n.expiresAt).getTime() <= Date.now();

      const resolvedStatus: NumberStatus = isExpired
        ? "AVAILABLE"
        : n.status === "CONFIRMED"
          ? "CONFIRMED"
          : n.status === "RESERVED"
            ? "RESERVED"
            : "AVAILABLE";

      return {
        id: Number(n.id),
        number: Number(n.number),
        status: resolvedStatus,
        reservedBy: n.userId ?? n.reservedBy ?? null,
        expiresAt: isExpired ? null : (n.expiresAt ?? null),
      };
    });
  }

  if (fallbackTotalNumbers > 0) {
    return Array.from({ length: fallbackTotalNumbers }, (_, i) => ({
      id: i + 1,
      number: i + 1,
      status: "AVAILABLE" as const,
      reservedBy: null,
      expiresAt: null,
    }));
  }

  return [];
}

export function getNumberStats(numbers: NumberCell[]) {
  return {
    available: numbers.filter((n) => n.status === "AVAILABLE").length,
    reserved: numbers.filter((n) => n.status === "RESERVED").length,
    confirmed: numbers.filter((n) => n.status === "CONFIRMED").length,
  };
}

export function NumberLegend() {
  return (
    <View className="mb-4 flex-row flex-wrap gap-2">
      <View className="flex-row items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 dark:border-emerald-800 dark:bg-emerald-950/40">
        <View className="h-3.5 w-3.5 rounded-full bg-emerald-500" />
        <Text className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
          Available
        </Text>
      </View>

      <View className="flex-row items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 dark:border-amber-800 dark:bg-amber-950/40">
        <View className="h-4 w-4 items-center justify-center rounded-full bg-amber-100">
          <Slash size={12} strokeWidth={4} color="#16a34a" />
        </View>
        <Text className="text-xs font-bold text-amber-800 dark:text-amber-300">
          Reserved
        </Text>
      </View>

      <View className="flex-row items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 dark:border-amber-800 dark:bg-amber-950/40">
        <View className="h-4 w-4 items-center justify-center rounded-full bg-amber-100">
          <Lock size={11} strokeWidth={3} color="#d97706" />
        </View>
        <Text className="text-xs font-bold text-amber-800 dark:text-amber-300">
          Under Review
        </Text>
      </View>

      <View className="flex-row items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 dark:border-red-800 dark:bg-red-950/40">
        <View className="h-4 w-4 items-center justify-center rounded-full bg-red-100">
          <X size={12} strokeWidth={4} color="#dc2626" />
        </View>
        <Text className="text-xs font-bold text-red-800 dark:text-red-300">
          Confirmed
        </Text>
      </View>
    </View>
  );
}

type NumberBoardProps = {
  numbers: NumberCell[];
  selected: number[];
  onToggle: (id: number) => void;
  currentUserId?: string | number | null;
  disabled?: boolean;
  loading?: boolean;
  loadingText?: string;
  showLegend?: boolean;
  header?: ReactNode;
  footer?: ReactNode;
};

export default function NumberBoard({
  numbers,
  selected,
  onToggle,
  currentUserId,
  disabled = false,
  loading = false,
  loadingText = "Loading numbers…",
  showLegend = true,
  header,
  footer,
}: NumberBoardProps) {
  return (
    <View>
      {showLegend ? <NumberLegend /> : null}
      {header}
      {loading ? (
        <Text className="text-slate-500 dark:text-slate-400">
          {loadingText}
        </Text>
      ) : (
        <NumberGrid
          numbers={numbers}
          selected={selected}
          currentUserId={currentUserId ?? undefined}
          disabled={disabled}
          onToggle={onToggle}
        />
      )}
      {footer}
    </View>
  );
}