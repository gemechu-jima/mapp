import { useCallback, useEffect, useState } from "react";
import { Alert, Platform, Pressable, View } from "react-native";
import {
  Car,
  CheckCircle2,
  Home,
  Laptop,
  Smartphone,
  ThumbsUp,
} from "lucide-react-native";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/services/api";
import { TranslatedText as Text } from "./TranslatedText";

const POLL_OPTIONS = [
  { key: "phone", label: "Phone", Icon: Smartphone },
  { key: "house", label: "House", Icon: Home },
  { key: "car", label: "Car", Icon: Car },
  { key: "laptop", label: "Laptop", Icon: Laptop },
] as const;

interface PollArchiveSummary {
  winnerOption: string;
  totalVotes: number;
  counts?: Record<string, number>;
}

interface NextGamePollProps {
  onRequireAuth: () => void;
}

export function NextGamePoll({ onRequireAuth }: NextGamePollProps) {
  const { user } = useAuth();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [myVote, setMyVote] = useState<string | null>(null);
  const [voting, setVoting] = useState(false);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastArchive, setLastArchive] = useState<PollArchiveSummary | null>(
    null,
  );

  const isAdmin = user?.role?.toUpperCase() === "ADMIN";

  const notify = (title: string, msg: string) => {
    if (Platform.OS === "web") {
      window.alert(`${title}\n${msg}`);
    } else {
      Alert.alert(title, msg);
    }
  };

  const loadPoll = useCallback(async () => {
    try {
      const res = await api.get("/poll");
      const data = res?.data ?? res;
      setCounts(data?.counts ?? {});
      setMyVote(data?.myVote ?? null);
      setLastArchive(data?.lastArchive ?? null);
    } catch {
      // Keep previous state silently if the poll fetch fails
    }
  }, []);

  useEffect(() => {
    void loadPoll();
  }, [loadPoll, user?.id]);

  const handleVote = async (optionKey: string) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (voting) return;

    setError(null);
    setVoting(true);
    try {
      await api.post("/poll/vote", { optionKey });
      setMyVote(optionKey);
      await loadPoll();
    } catch {
      setError("Could not save your vote. Please try again.");
    } finally {
      setVoting(false);
    }
  };

  const performClosePoll = async () => {
    try {
      setClosing(true);
      const res = await api.post("/poll/close");
      const winner = res.data?.archive?.winnerOption || "—";
      notify("Poll archived", `Winner: ${winner}`);
      await loadPoll();
    } catch (err: any) {
      notify(
        "Failed to close poll",
        err?.response?.data?.message || "Could not close poll.",
      );
    } finally {
      setClosing(false);
    }
  };

  const handleClosePoll = () => {
    if (Platform.OS === "web") {
      if (
        window.confirm(
          "Close this poll, archive the winner, and reset votes?",
        )
      ) {
        void performClosePoll();
      }
      return;
    }

    Alert.alert(
      "Close & Reset Poll",
      "Close this poll, archive the winner, and reset votes?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Close Poll",
          style: "destructive",
          onPress: () => void performClosePoll(),
        },
      ],
    );
  };

  const totalVotes = Object.values(counts).reduce(
    (sum, n) => sum + (Number(n) || 0),
    0,
  );

  return (
    <View className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <View className="mb-3 flex-row items-start justify-between gap-2">
        <View className="flex-1">
          <Text className="text-base font-bold text-slate-900 dark:text-white">
            Vote for the Next Game Prize
          </Text>
          <Text className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Total votes: {totalVotes}
          </Text>
        </View>
        {isAdmin ? (
          <Pressable
            onPress={handleClosePoll}
            disabled={closing}
            className="rounded-xl bg-amber-600 px-3 py-1.5"
          >
            <Text className="text-xs font-semibold text-white">
              {closing ? "Closing..." : "Close & Reset"}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {lastArchive ? (
        <View className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 dark:border-amber-800 dark:bg-amber-950/40">
          <Text className="text-xs font-semibold text-amber-800 dark:text-amber-300">
            Last Poll Winner: {lastArchive.winnerOption.toUpperCase()} (
            {lastArchive.totalVotes} votes)
          </Text>
        </View>
      ) : null}

      {error ? (
        <View className="mb-3 rounded-xl bg-red-50 px-3 py-2 dark:bg-red-950/40">
          <Text className="text-xs text-red-700 dark:text-red-300">
            {error}
          </Text>
        </View>
      ) : null}

      <View className="flex-row flex-wrap gap-2.5">
        {POLL_OPTIONS.map(({ key, label, Icon }) => {
          const voteCount = Number(counts[key] || 0);
          const pct =
            totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
          const isSelected = myVote === key;

          return (
            <Pressable
              key={key}
              onPress={() => void handleVote(key)}
              disabled={voting}
              className={`w-[48%] rounded-xl border p-3 ${
                isSelected
                  ? "border-blue-500 bg-blue-50 dark:border-blue-400 dark:bg-blue-950/40"
                  : "border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60"
              }`}
            >
              <View className="mb-2 flex-row items-center justify-between">
                <View className="flex-row items-center gap-1.5">
                  <Icon
                    size={16}
                    color={isSelected ? "#2563eb" : "#64748b"}
                  />
                  <Text className="text-sm font-bold text-slate-900 dark:text-white">
                    {label}
                  </Text>
                </View>
                {isSelected ? (
                  <CheckCircle2 size={16} color="#2563eb" />
                ) : (
                  <ThumbsUp size={14} color="#94a3b8" />
                )}
              </View>

              <View className="mb-1.5 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <View
                  style={{ width: `${pct}%` }}
                  className="h-full rounded-full bg-blue-600"
                />
              </View>

              <Text className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {voteCount} votes ({pct}%)
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default NextGamePoll;
