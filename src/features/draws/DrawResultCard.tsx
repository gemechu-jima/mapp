import { TranslatedText as Text } from '@/components/common/TranslatedText';
import StatusPill from '@/components/ui/StatusPill';
import type { DrawResponse } from '@/types/draw';
import { Pressable, View } from 'react-native';

const placeLabels: Record<number, string> = {
  1: '🥇 1st Place',
  2: '🥈 2nd Place',
  3: '🥉 3rd Place',
  4: '🎖️ 4th Place',
};

function formatAmount(val: number | string | null | undefined): string {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num)) return '0';
  return Number.isInteger(num) ? String(num) : num.toFixed(2);
}

type Props = {
  result: DrawResponse;
  onVoid?: (draw: DrawResponse) => void;
};

export default function DrawResultCard({ result, onVoid }: Props) {
  const isVoid = result.status === 'VOID';
  const winners = Array.isArray(result.winners) ? result.winners : [];
  const hasFinancials =
    Number(result.prizePool ?? 0) > 0 || Number(result.totalSales ?? 0) > 0;

  return (
    <View
      className={`mb-3 rounded-2xl border p-4 ${
        isVoid
          ? 'border-rose-300 bg-rose-50/40 dark:border-rose-900 dark:bg-rose-950/20'
          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      <View className="mb-3 flex-row items-start justify-between gap-2">
        <View className="flex-1">
          <Text className="font-bold text-slate-900 dark:text-white">
            {result.gameTitle || `Game #${result.gameId}`}
          </Text>
          <Text className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Draw #{result.id} · {new Date(result.createdAt).toLocaleString()}
          </Text>
        </View>
        <StatusPill status={result.status} />
      </View>

      {isVoid && result.voidReason ? (
        <View className="mb-3 rounded-xl bg-rose-100 px-3 py-2 dark:bg-rose-950/60">
          <Text className="text-xs font-semibold text-rose-800 dark:text-rose-200">
            Void reason: {result.voidReason}
          </Text>
        </View>
      ) : null}

      {hasFinancials ? (
        <View className="mb-3 flex-row gap-2 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950">
          <View className="flex-1">
            <Text className="text-[10px] uppercase text-slate-400">Total Sales</Text>
            <Text className="text-xs font-bold text-slate-800 dark:text-slate-200">
              {formatAmount(result.totalSales)} ETB ({result.confirmedCount ?? 0})
            </Text>
          </View>
          <View className="flex-1">
            <Text className="text-[10px] uppercase text-slate-400">Commission</Text>
            <Text className="text-xs font-bold text-slate-800 dark:text-slate-200">
              {formatAmount(result.commissionAmount)} ETB
            </Text>
          </View>
          <View className="flex-1">
            <Text className="text-[10px] uppercase text-slate-400">Prize Pool</Text>
            <Text className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
              {formatAmount(result.prizePool)} ETB
            </Text>
          </View>
        </View>
      ) : null}

      {winners.map((w) => (
        <View
          key={`${w.place}-${w.number}`}
          className="mt-2 flex-row items-center rounded-xl bg-slate-50 p-3 dark:bg-slate-950"
        >
          <Text className="w-24 text-sm font-bold text-blue-600 dark:text-blue-400">
            {placeLabels[w.place] ?? `#${w.place}`}
          </Text>
          <View className="flex-1">
            <Text className="text-sm font-semibold text-slate-900 dark:text-white">
              Number #{w.number}
            </Text>
            <Text className="text-xs text-slate-500 dark:text-slate-400">
              {w.displayName} · {formatAmount(w.prizeAmount)} ETB ({w.pct}%)
            </Text>
          </View>
        </View>
      ))}

      {result.seedHash || result.seedRevealed ? (
        <View className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
          <Text className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
            Provably Fair Verification (SHA-256)
          </Text>
          {result.seedHash ? (
            <Text
              className="mt-1 font-mono text-[10px] text-slate-600 dark:text-slate-300"
              numberOfLines={1}
            >
              Hash: {result.seedHash}
            </Text>
          ) : null}
          {result.seedRevealed ? (
            <Text
              className="mt-0.5 font-mono text-[10px] text-emerald-700 dark:text-emerald-400"
              numberOfLines={1}
            >
              Seed: {result.seedRevealed}
            </Text>
          ) : null}
        </View>
      ) : null}

      {onVoid && result.status === 'COMPLETED' ? (
        <Pressable
          onPress={() => onVoid(result)}
          className="mt-3 items-center rounded-xl border border-rose-300 bg-rose-50 py-2 active:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/50"
        >
          <Text className="text-xs font-bold text-rose-700 dark:text-rose-300">
            Void This Draw
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}