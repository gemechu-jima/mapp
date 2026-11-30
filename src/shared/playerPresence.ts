const ONLINE_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

export function getPlayerPresence(player: {
  lastActiveAt?: string | null;
  lastLoginAt?: string | null;
  updatedAt?: string | null;
}) {
  const lastActiveRaw = player.lastActiveAt || player.updatedAt || null;
  const lastLoginRaw = player.lastLoginAt || null;

  const lastActiveMs = lastActiveRaw ? new Date(lastActiveRaw).getTime() : 0;
  const isOnline =
    lastActiveMs > 0 && Date.now() - lastActiveMs <= ONLINE_THRESHOLD_MS;

  const formatRelativeTime = (iso?: string | null): string => {
    if (!iso) return "Never";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "Never";

    const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diffSec < 60) return "Just now";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;

    return date.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return {
    isOnline,
    lastActivityText: formatRelativeTime(lastActiveRaw),
    lastLoginText: formatRelativeTime(lastLoginRaw),
  };
}
