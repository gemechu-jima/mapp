import { Image, Pressable, View } from "react-native";
import AppButton from "@/components/ui/AppButton";
import StatusPill from "@/components/ui/StatusPill";
import { TranslatedText as Text } from "@/components/common/TranslatedText";
import type { PaymentStatus } from "@/types/payment";

type PaymentProofCardProps = {
  player: string;
  game: string;
  amount: string | number;
  status: PaymentStatus | string;
  provider?: string;
  transactionReference?: string | null;
  ticketsLabel?: string;
  proofUrl?: string | null;
  reviewNote?: string | null;
  onPreviewImage?: (url: string) => void;
  onVerify?: () => void;
  onReject?: () => void;
  onReport?: () => void;
};

export default function PaymentProofCard({
  player,
  game,
  amount,
  status,
  provider,
  transactionReference,
  ticketsLabel,
  proofUrl,
  reviewNote,
  onPreviewImage,
  onVerify,
  onReject,
  onReport,
}: PaymentProofCardProps) {
  return (
    <View className="mb-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-1">
          <Text className="font-bold text-slate-900 dark:text-white">
            {player}
          </Text>
          <Text className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {game}
            {ticketsLabel ? ` · Tickets: ${ticketsLabel}` : ""}
          </Text>
          {provider || transactionReference ? (
            <Text className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
              {provider ? `${provider} · ` : ""}
              {transactionReference ? `Ref: ${transactionReference}` : ""}
            </Text>
          ) : null}
        </View>
        <StatusPill status={status} />
      </View>

      <Text className="my-3 text-lg font-bold text-slate-900 dark:text-white">
        {amount} ETB
      </Text>

      {status === "REJECTED" && reviewNote ? (
        <View className="mb-3 rounded-xl bg-rose-50 px-3 py-2 dark:bg-rose-950/50">
          <Text className="text-xs text-rose-700 dark:text-rose-300">
            Rejected: {reviewNote}
          </Text>
        </View>
      ) : null}

      {proofUrl ? (
        <Pressable
          onPress={() => onPreviewImage?.(proofUrl)}
          className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700"
        >
          <Image
            source={{ uri: proofUrl }}
            style={{ width: "100%", height: 180 }}
            resizeMode="cover"
          />
        </Pressable>
      ) : (
        <View className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
          <Text className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Payment proof
          </Text>
          <Text className="mt-1 text-sm text-slate-500">
            No receipt image attached.
          </Text>
        </View>
      )}

      <View className="mt-3 gap-2">
        {status === "UNDER_REVIEW" && onVerify ? (
          <AppButton title="Verify payment and confirm" onPress={onVerify} />
        ) : null}
        {status === "UNDER_REVIEW" && onReject ? (
          <AppButton
            title="Reject payment proof"
            variant="danger"
            onPress={onReject}
          />
        ) : null}
        {status === "VERIFIED" && onReport ? (
          <AppButton
            title="Report a mistake"
            variant="secondary"
            onPress={onReport}
          />
        ) : null}
      </View>
    </View>
  );
}
