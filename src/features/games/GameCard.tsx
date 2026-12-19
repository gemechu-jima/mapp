import { GameStatus, type Game } from "@/types/game";
import { CalendarClock, Clock3, Hash, Ticket } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { TranslatedText as Text } from "@/components/common/TranslatedText";
import { ImageSlider } from "@/components/common/ImageSlider";

type GameCardProps = {
  game: Game;
  onPress: (game: Game) => void;
};

export default function GameCard({ game, onPress }: GameCardProps) {
  const isSalesClosed = Boolean(game.salesClosedAt);
  const isActive = game.status === GameStatus.ACTIVE;
  const isCompleted = game.status === GameStatus.COMPLETED;
  const canOpen = isActive || isCompleted;

  const statusLabel = isActive
    ? isSalesClosed
      ? "SALES CLOSED"
      : "OPEN"
    : game.status === GameStatus.PENDING
      ? "STARTING SOON"
      : game.status;

  const badgeBg = isActive
    ? isSalesClosed
      ? "bg-amber-100"
      : "bg-green-100"
    : game.status === GameStatus.PENDING
      ? "bg-amber-100"
      : game.status === GameStatus.DRAWING
        ? "bg-blue-100"
        : isCompleted
          ? "bg-slate-200"
          : "bg-red-100";

  const badgeText = isActive
    ? isSalesClosed
      ? "text-amber-700"
      : "text-green-700"
    : game.status === GameStatus.PENDING
      ? "text-amber-700"
      : game.status === GameStatus.DRAWING
        ? "text-blue-700"
        : isCompleted
          ? "text-slate-700"
          : "text-red-700";

  const formattedDrawAt = game.drawAt
    ? new Date(game.drawAt).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <View className="mb-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      {game.imageUrl ? (
        <ImageSlider imageUrl={game.imageUrl} className="mb-4" />
      ) : null}
      <View className="mb-4 flex-row items-start justify-between">
        <View className="mr-3 flex-1">
          <Text className="text-lg font-bold text-slate-900 dark:text-white">
            {game.title}
          </Text>

          <Text className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Game #{game.id} · Max {game.maxNumbersPerPlayer ?? 10} tickets/player
          </Text>
        </View>

        <View className={`rounded-3xl px-3 py-1 ${badgeBg}`}>
          <Text className={`text-xs font-semibold ${badgeText}`}>
            {statusLabel.replace("_", " ")}
          </Text>
        </View>
      </View>

      <View className="mb-3 flex-row gap-2.5">
        <View className="flex-1 rounded-xl bg-emerald-50 p-3 dark:bg-slate-800">
          <Ticket size={18} color="#059669" />
          <Text className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
            {game.numberPrice} ETB
          </Text>
          <Text className="text-xs text-slate-500 dark:text-slate-400">
            Per number
          </Text>
        </View>

        <View className="flex-1 rounded-xl bg-blue-50 p-3 dark:bg-slate-800">
          <Hash size={18} color="#2563eb" />
          <Text className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
            {game.totalNumbers}
          </Text>
          <Text className="text-xs text-slate-500 dark:text-slate-400">
            Total numbers
          </Text>
        </View>

        <View className="flex-1 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
          <Clock3 size={18} color="#64748b" />
          <Text className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
            {game.reservationMinutes} min
          </Text>
          <Text className="text-xs text-slate-500 dark:text-slate-400">
            Hold timer
          </Text>
        </View>
      </View>

      {formattedDrawAt ? (
        <View className="mb-4 flex-row items-center gap-2 rounded-xl bg-indigo-50 px-3 py-2 dark:bg-indigo-950/40">
          <CalendarClock size={15} color="#4f46e5" />
          <Text className="text-xs font-medium text-indigo-700 dark:text-indigo-300">
            Draw scheduled: {formattedDrawAt}
            {game.autoDraw ? " (Auto)" : ""}
          </Text>
        </View>
      ) : null}

      {game.status === GameStatus.PENDING ? (
        <View className="mb-4 items-center rounded-xl border border-dashed border-amber-300 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950">
          <Text className="text-2xl">🔒</Text>
          <Text className="mt-1 font-semibold text-amber-800 dark:text-amber-200">
            Coming soon
          </Text>
          <Text className="mt-1 text-center text-xs text-amber-700 dark:text-amber-300">
            This game will open when the admin starts it.
          </Text>
        </View>
      ) : null}

      <Pressable
        onPress={() => onPress(game)}
        disabled={!canOpen}
        className={`items-center rounded-xl p-3 ${
          isActive
            ? "bg-blue-600 active:bg-blue-700"
            : isCompleted
              ? "bg-slate-800 active:bg-slate-900 dark:bg-slate-700"
              : "bg-slate-300 dark:bg-slate-700"
        }`}
      >
        <Text
          className={`font-semibold ${
            canOpen ? "text-white" : "text-slate-600 dark:text-slate-300"
          }`}
        >
          {isActive
            ? isSalesClosed
              ? "View Numbers (Sales Closed)"
              : "Pick Lucky Numbers"
            : isCompleted
              ? "View Draw Results"
              : game.status === GameStatus.PENDING
                ? "Waiting to Start"
                : game.status === GameStatus.DRAWING
                  ? "Draw in Progress"
                  : "Game Cancelled"}
        </Text>
      </Pressable>
    </View>
  );
}