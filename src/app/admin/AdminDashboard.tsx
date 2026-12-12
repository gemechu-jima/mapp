import { TranslatedText as Text } from "@/components/common/TranslatedText";
import StatCard from "@/components/ui/StatCard";
import { GameService } from "@/services/game.service";
import { NumberService } from "@/services/number.service";
import { PaymentService } from "@/services/payment.service";
import { UserService } from "@/services/user.service";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  ArrowRight,
  Bell,
  ChartNoAxesColumn,
  CreditCard,
  Dices,
  Gamepad2,
  Hash,
  Settings,
  Ticket,
  Users,
} from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";

const actions = [
  {
    title: "Manage games",
    desc: "Create games, set rules, and configure prizes",
    icon: Gamepad2,
    path: "/admin/AdminGames",
  },
  {
    title: "Number inventory",
    desc: "Check available, reserved, and confirmed numbers",
    icon: Hash,
    path: "/admin/numbers",
  },
  {
    title: "Reservations",
    desc: "Review reserved holds and confirmed tickets",
    icon: Ticket,
    path: "/admin/reservations",
  },
  {
    title: "Payment verification",
    desc: "Verify payment receipts and audit reports",
    icon: CreditCard,
    path: "/admin/AdminPayments",
  },
  {
    title: "Draw management",
    desc: "Trigger draws, void draws, and verify results",
    icon: Dices,
    path: "/admin/AdminDraw",
  },
  {
    title: "Players & permissions",
    desc: "Manage players and scoped access",
    icon: Users,
    path: "/admin/players",
  },
  {
    title: "Reports",
    desc: "Game sales, commissions, and prize summaries",
    icon: ChartNoAxesColumn,
    path: "/admin/reports",
  },
  {
    title: "Notifications",
    desc: "Announcement templates and alerts",
    icon: Bell,
    path: "/admin/notifications",
  },
  {
    title: "Settings",
    desc: "Configure platform defaults",
    icon: Settings,
    path: "/admin/settings",
  },
];

export default function AdminDashboard() {
  const [gameCount, setGameCount] = useState<string | number>("—");
  const [activeTicketsCount, setActiveTicketsCount] = useState<string | number>(
    "—",
  );
  const [pendingPayments, setPendingPayments] = useState<string | number>("—");
  const [usersCount, setUsersCount] = useState<string | number>("—");
  const [refreshing, setRefreshing] = useState(false);

  const loadStats = useCallback(async () => {
    await Promise.allSettled([
      GameService.getAll().then((list) => setGameCount(list.length)),
      NumberService.getAllActive().then((list) =>
        setActiveTicketsCount(list.length),
      ),
      UserService.list().then((list) => setUsersCount(list.length)),
      PaymentService.getAll().then((list) => {
        const underReview = list.filter(
          (p) => p.status === "UNDER_REVIEW",
        ).length;
        setPendingPayments(underReview);
      }),
    ]);
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadStats();
    setRefreshing(false);
  };

  return (
    <ScrollView
      className="flex-1 bg-slate-50 dark:bg-slate-950"
      contentContainerStyle={{ padding: 20, paddingTop: 20, paddingBottom: 40 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View className="mb-6">
        <Text className="text-sm text-slate-500 dark:text-slate-400">
          Management overview
        </Text>
        <Text className="mt-1 text-3xl font-bold text-slate-900 dark:text-white">
          Admin dashboard 👋
        </Text>
      </View>

      <View className="mb-6 flex-row flex-wrap gap-3">
        <StatCard
          label="Games"
          value={gameCount}
          icon={
            <Ionicons name="game-controller-sharp" size={18} color="#2563EB" />
          }
        />
        <StatCard
          label="Active tickets"
          value={activeTicketsCount}
          icon={<Ionicons name="hand-left-outline" size={18} color="#16a34a" />}
        />
        <StatCard
          label="Pending proofs"
          value={pendingPayments}
          icon={<Ionicons name="cash-outline" size={18} color="#b4187b" />}
        />
        <StatCard
          label="Users"
          value={usersCount}
          icon={
            <Ionicons name="person-add-outline" size={18} color="#059669" />
          }
        />
      </View>

      <Text className="mb-3 text-xl font-bold text-slate-900 dark:text-white">
        All features
      </Text>

      {actions.map((action) => {
        const Icon = action.icon;
        return (
          <Pressable
            key={action.path}
            onPress={() => router.push(action.path as never)}
            className="mb-3 flex-row items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 active:opacity-80 dark:border-slate-800 dark:bg-slate-900"
          >
            <View className="h-11 w-11 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950">
              <Icon size={22} color="#2563eb" />
            </View>
            <View className="flex-1">
              <Text className="font-bold text-slate-900 dark:text-white">
                {action.title}
              </Text>
              <Text className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {action.desc}
              </Text>
            </View>
            <ArrowRight size={19} color="#94a3b8" />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
