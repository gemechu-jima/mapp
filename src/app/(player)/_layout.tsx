import { Redirect, Stack, usePathname } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import DashboardShell from "@/components/common/DashboardShell";
import { useAuth } from "@/context/AuthContext";

const PROTECTED_SEGMENTS = [
  "/reservations",
  "/payments",
  "/notifications",
  "/profile",
  "/settings",
];

export default function PlayerLayout() {
  const { user, isLoading } = useAuth();
  const pathname = usePathname();

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-50 dark:bg-slate-950">
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  const isProtected = PROTECTED_SEGMENTS.some((seg) => pathname.includes(seg));
  if (!user && isProtected) {
    return <Redirect href="/auth/login" />;
  }

  return (
    <DashboardShell role="player">
      <Stack screenOptions={{ headerShown: false, animation: "fade" }}>
        <Stack.Screen name="dashboard" />
        <Stack.Screen name="home" />
        <Stack.Screen name="games" />
        <Stack.Screen name="game-details" />
        <Stack.Screen name="draw" />
        <Stack.Screen name="history" />
        <Stack.Screen name="reservations" />
        <Stack.Screen name="ticket" />
        <Stack.Screen name="payments" />
        <Stack.Screen name="results" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="settings" />
      </Stack>
    </DashboardShell>
  );
}
